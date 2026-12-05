import { env } from "cloudflare:workers";
import { jsonError } from "@/lib/auth";
import { stripeRequest, verifyStripeSignature } from "@/lib/stripe";

type StripeReference = string | { id: string } | null;
type StripeSubscription = {
  id: string;
  customer: StripeReference;
  status: string;
  current_period_end?: number;
  collection_method?: string;
  cancel_at?: number | null;
  cancel_at_period_end?: boolean;
  pause_collection?: object | null;
  metadata?: { user_id?: string; no_charge_membership?: string };
  items?: { has_more?: boolean; data?: Array<{
    current_period_end?: number;
    quantity?: number;
    price?: { currency: string; unit_amount: number | null; recurring?: { interval: string; interval_count: number } | null };
  }> };
};
type CheckoutSession = {
  id: string;
  client_reference_id?: string | null;
  customer?: StripeReference;
  subscription?: StripeReference;
  metadata?: { user_id?: string };
  payment_status?: string;
};
type StripeInvoice = {
  id: string;
  subscription?: StripeReference;
  parent?: { type: string; subscription_details?: { subscription?: StripeReference } };
};
type StripeRiskObject = {
  id: string;
  charge?: StripeReference;
  payment_intent?: StripeReference;
  invoice?: StripeReference;
};
type StripeEvent = {
  id: string;
  type: string;
  data: { object: CheckoutSession | StripeSubscription | StripeInvoice | StripeRiskObject };
};

function referenceId(value: StripeReference | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function periodEnd(subscription: StripeSubscription): number | null {
  return subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null;
}

function annualRenewalAmount(subscription: StripeSubscription, renewalAt: number | null): number | null {
  if (subscription.status !== "active" || subscription.collection_method !== "charge_automatically"
    || renewalAt === null || subscription.cancel_at_period_end || subscription.pause_collection
    || (subscription.cancel_at != null && subscription.cancel_at <= renewalAt)
    || subscription.metadata?.no_charge_membership === "1"
    || subscription.items?.has_more || subscription.items?.data?.length !== 1) return null;
  const item = subscription.items.data[0];
  const price = item.price;
  if (price?.currency !== "usd" || price.recurring?.interval !== "year" || price.recurring.interval_count !== 1
    || price.unit_amount === null || price.unit_amount <= 0) return null;
  return price.unit_amount * (item.quantity ?? 1);
}

function invoiceSubscriptionId(invoice: StripeInvoice): string | null {
  return referenceId(invoice.parent?.type === "subscription_details"
    ? invoice.parent.subscription_details?.subscription : invoice.subscription);
}

async function refreshSubscription(id: string, fallbackUserId?: string | null) {
  const observedAt = Date.now();
  const subscription = await stripeRequest<StripeSubscription>(`/subscriptions/${encodeURIComponent(id)}`);
  await applySubscription(subscription, observedAt, fallbackUserId);
}

// Risk notifications are reconciled and recorded for owner review. They do not
// cancel a customer's subscription or issue a refund automatically.
async function reconcileRiskEvent(event: StripeEvent) {
  const object = event.data.object as StripeRiskObject;
  let paymentIntentId = referenceId(object.payment_intent);
  let legacyInvoiceId = referenceId(object.invoice);
  if (!paymentIntentId && referenceId(object.charge)) {
    const charge = await stripeRequest<StripeRiskObject>(`/charges/${encodeURIComponent(referenceId(object.charge)!)}`);
    paymentIntentId = referenceId(charge.payment_intent);
    legacyInvoiceId = referenceId(charge.invoice);
  }
  const invoiceIds = new Set<string>(legacyInvoiceId ? [legacyInvoiceId] : []);
  if (paymentIntentId) {
    let startingAfter: string | undefined;
    for (;;) {
      const query = new URLSearchParams({
        "payment[type]": "payment_intent", "payment[payment_intent]": paymentIntentId, status: "paid", limit: "100",
      });
      if (startingAfter) query.set("starting_after", startingAfter);
      const page = await stripeRequest<{ data: Array<{ id: string; invoice: StripeReference }>; has_more: boolean }>(`/invoice_payments?${query}`);
      for (const payment of page.data) {
        const invoiceId = referenceId(payment.invoice);
        if (invoiceId) invoiceIds.add(invoiceId);
      }
      if (!page.has_more || !page.data.length) break;
      startingAfter = page.data[page.data.length - 1].id;
    }
  }
  const subscriptionIds = new Set<string>();
  for (const id of invoiceIds) {
    const invoice = await stripeRequest<StripeInvoice>(`/invoices/${encodeURIComponent(id)}`);
    const subscriptionId = invoiceSubscriptionId(invoice);
    if (subscriptionId) subscriptionIds.add(subscriptionId);
  }
  for (const id of subscriptionIds) await refreshSubscription(id);
  console.warn("Subscription billing event requires review", { eventId: event.id, type: event.type, subscriptionIds: [...subscriptionIds] });
}

async function applySubscription(subscription: StripeSubscription, observedAt: number, fallbackUserId?: string | null) {
  const customerId = referenceId(subscription.customer);
  const userId = subscription.metadata?.user_id || fallbackUserId || null;
  const accountKey = userId || customerId;
  if (!accountKey) return;
  const accountColumn = userId ? "id" : "stripe_customer_id";
  const now = Math.floor(Date.now() / 1000);
  const renewalAt = periodEnd(subscription);
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE users SET stripe_customer_id = COALESCE(?, stripe_customer_id),
       stripe_subscription_id = ?, subscription_status = ?, current_period_end = ?, updated_at = ?
       WHERE ${accountColumn} = ? AND NOT EXISTS (
         SELECT 1 FROM subscription_renewal_state WHERE subscription_id = ? AND observed_at > ?
       )`,
    ).bind(customerId, subscription.id, subscription.status, renewalAt, now, accountKey, subscription.id, observedAt),
    env.DB.prepare(
      `INSERT INTO subscription_renewal_state (subscription_id, user_id, renewal_at, annual_usd_cents, confirmed, observed_at)
       SELECT ?, id, ?, ?, 1, ? FROM users WHERE ${accountColumn} = ? AND stripe_subscription_id = ?
       ON CONFLICT(subscription_id) DO UPDATE SET user_id = excluded.user_id, renewal_at = excluded.renewal_at,
         annual_usd_cents = excluded.annual_usd_cents, confirmed = excluded.confirmed, observed_at = excluded.observed_at
       WHERE subscription_renewal_state.observed_at <= excluded.observed_at`,
    ).bind(subscription.id, renewalAt, annualRenewalAmount(subscription, renewalAt), observedAt, accountKey, subscription.id),
  ]);
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const valid = await verifyStripeSignature(rawBody, request.headers.get("stripe-signature"));
    if (!valid) return Response.json({ error: "Invalid Stripe signature." }, { status: 400 });
    const event = JSON.parse(rawBody) as StripeEvent;
    const alreadyProcessed = await env.DB.prepare("SELECT id FROM billing_events WHERE id = ? LIMIT 1")
      .bind(event.id).first<{ id: string }>();
    if (alreadyProcessed) return Response.json({ received: true, duplicate: true });

    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
      const session = event.data.object as CheckoutSession;
      if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
        return Response.json({ received: true, awaitingPayment: true });
      }
      const subscriptionId = referenceId(session.subscription);
      const userId = session.client_reference_id || session.metadata?.user_id || null;
      const customerId = referenceId(session.customer);
      if (userId && customerId) {
        await env.DB.prepare("UPDATE users SET stripe_customer_id = ?, updated_at = ? WHERE id = ?")
          .bind(customerId, Math.floor(Date.now() / 1000), userId).run();
      }
      if (subscriptionId) {
        await refreshSubscription(subscriptionId, userId);
      }
    }

    if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
      await refreshSubscription((event.data.object as StripeSubscription).id);
    }
    if (["invoice.paid", "invoice.payment_failed"].includes(event.type)) {
      const subscriptionId = invoiceSubscriptionId(event.data.object as StripeInvoice);
      if (subscriptionId) await refreshSubscription(subscriptionId);
    }
    if (["charge.refunded", "charge.dispute.created", "radar.early_fraud_warning.created"].includes(event.type)) {
      await reconcileRiskEvent(event);
    }
    await env.DB.prepare(
      "INSERT OR IGNORE INTO billing_events (id, event_type, created_at) VALUES (?, ?, ?)",
    ).bind(event.id, event.type, Math.floor(Date.now() / 1000)).run();
    return Response.json({ received: true });
  } catch (error) {
    return jsonError(error);
  }
}
