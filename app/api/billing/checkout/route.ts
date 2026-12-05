import { supportedLanguage } from "@/lib/languages";
import { env } from "cloudflare:workers";
import { hasActiveMembership, jsonError, requireAccount, type Account } from "@/lib/auth";
import { appOrigin, stripePriceId, stripeRequest } from "@/lib/stripe";
import { isBillingPlan, pendingDeletionBilling, renewalConsentRequired, renewalConsentVersion, subscriptionPricing, type BillingPlan } from "@/lib/subscription-plans";

type CheckoutSession = { id: string; url: string | null };
type StripeReference = string | { id: string } | null;
type PromotionCode = {
  id: string;
  active: boolean;
  code: string;
  customer?: StripeReference;
  promotion?: { type: string; coupon?: string };
  coupon?: string | StripeCoupon;
};
type StripeCoupon = {
  id: string;
  duration: string;
  percent_off: number | null;
  valid: boolean;
};
type StripeList<T> = { data: T[] };
type StripeCustomer = { id: string };
type StripeSubscription = {
  id: string;
  customer: StripeReference;
  status: string;
  current_period_end?: number;
  items?: { data?: Array<{ current_period_end?: number }> };
};

function referenceId(value: StripeReference | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function subscriptionPeriodEnd(subscription: StripeSubscription): number | null {
  return subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null;
}

async function promotionDetails(code: string): Promise<{ promotion: PromotionCode; coupon: StripeCoupon }> {
  const query = new URLSearchParams({ active: "true", code, limit: "10" });
  const list = await stripeRequest<StripeList<PromotionCode>>(`/promotion_codes?${query.toString()}`);
  const promotion = list.data.find((item) => item.code.toLowerCase() === code.toLowerCase());
  if (!promotion) {
    throw Response.json({ error: "That promotion code is not active or could not be found." }, { status: 400 });
  }

  const inlineCoupon = typeof promotion.coupon === "object" ? promotion.coupon : null;
  const couponId = promotion.promotion?.coupon
    ?? (typeof promotion.coupon === "string" ? promotion.coupon : inlineCoupon?.id);
  if (!couponId) {
    throw Response.json({ error: "That promotion code cannot be used for this membership." }, { status: 400 });
  }
  const coupon = inlineCoupon ?? await stripeRequest<StripeCoupon>(`/coupons/${encodeURIComponent(couponId)}`);
  if (!coupon.valid) {
    throw Response.json({ error: "That promotion code is no longer valid." }, { status: 400 });
  }
  return { promotion, coupon };
}

async function customerForAccount(account: Account): Promise<string> {
  if (account.stripeCustomerId) return account.stripeCustomerId;
  const values: Record<string, string> = {
    "metadata[user_id]": account.id,
    description: `Recovery Inventory member ${account.id}`,
  };
  if (account.email) values.email = account.email;
  const customer = await stripeRequest<StripeCustomer>("/customers", values, {
    idempotencyKey: `ri-customer-${account.id}`,
  });
  await env.DB.prepare("UPDATE users SET stripe_customer_id = ?, updated_at = ? WHERE id = ?")
    .bind(customer.id, Math.floor(Date.now() / 1000), account.id).run();
  return customer.id;
}

async function activateFreePromotion(account: Account, promotion: PromotionCode, priceId: string, plan: BillingPlan): Promise<Response> {
  const restrictedCustomer = referenceId(promotion.customer);
  if (restrictedCustomer && restrictedCustomer !== account.stripeCustomerId) {
    throw Response.json({ error: "That promotion code is not available for this account." }, { status: 400 });
  }

  const customerId = await customerForAccount(account);
  let subscription: StripeSubscription;
  try {
    subscription = await stripeRequest<StripeSubscription>("/subscriptions", {
      customer: customerId,
      "items[0][price]": priceId,
      "discounts[0][promotion_code]": promotion.id,
      payment_behavior: "error_if_incomplete",
      "metadata[user_id]": account.id,
      "metadata[billing_plan]": plan,
      "metadata[no_charge_membership]": "1",
    }, {
      idempotencyKey: `ri-free-${account.id}-${promotion.id}-${plan}-${account.subscriptionStatus}-${account.currentPeriodEnd ?? 0}`,
    });
  } catch (error) {
    console.error("Free promotion activation failed", error instanceof Error ? error.message : "Unknown error");
    throw Response.json({ error: "That promotion code could not be applied to this membership." }, { status: 400 });
  }

  if (subscription.status !== "active" && subscription.status !== "trialing") {
    throw Response.json({ error: "That promotion code did not fully cover this membership." }, { status: 400 });
  }
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `UPDATE users SET stripe_customer_id = ?, stripe_subscription_id = ?, subscription_status = ?,
     current_period_end = ?, updated_at = ? WHERE id = ?`,
  ).bind(customerId, subscription.id, subscription.status, subscriptionPeriodEnd(subscription), now, account.id).run();
  return Response.json({ activated: true });
}

export async function POST(request: Request) {
  try {
    const account = await requireAccount(request);
    if (hasActiveMembership(account)) {
      return Response.json({ error: "This account already has an active membership." }, { status: 409 });
    }
    const body = await request.json().catch(() => ({})) as { promotionCode?: unknown; plan?: unknown; language?: unknown; acceptedRenewalVersion?: unknown } | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Invalid billing request." }, { status: 400 });
    }
    if (body.plan !== undefined && !isBillingPlan(body.plan)) {
      return Response.json({ error: "Choose a monthly or yearly billing plan." }, { status: 400 });
    }
    const plan = body.plan ?? "yearly";
    const language = supportedLanguage(body.language) ?? supportedLanguage(account.preferredLanguage) ?? "en";
    const promotionCode = typeof body.promotionCode === "string" ? body.promotionCode.trim() : "";
    if (promotionCode.length > 100) {
      return Response.json({ error: "That promotion code is too long." }, { status: 400 });
    }
    if (await env.DB.prepare("SELECT id FROM account_deletion_requests WHERE user_id = ?").bind(account.id).first()) {
      return Response.json({ error: pendingDeletionBilling }, { status: 409 });
    }
    const discount = promotionCode ? await promotionDetails(promotionCode) : null;
    if (discount?.coupon.percent_off === 100 && discount.coupon.duration === "forever") {
      return await activateFreePromotion(account, discount.promotion, await stripePriceId(plan), plan);
    }
    if (body.acceptedRenewalVersion !== renewalConsentVersion) {
      return Response.json({ error: renewalConsentRequired }, { status: 400 });
    }

    const priceId = await stripePriceId(plan);
    const acceptedAt = Math.floor(Date.now() / 1000);
    const consentId = crypto.randomUUID();
    const consent = await env.DB.prepare(
      `INSERT INTO subscription_renewal_consents (id, user_id, version, plan, usd_cents, language, accepted_at)
       SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = ?)`,
    ).bind(consentId, account.id, renewalConsentVersion, plan, subscriptionPricing[plan], language, acceptedAt, account.id).run();
    if (consent.meta.changes !== 1) return Response.json({ error: pendingDeletionBilling }, { status: 409 });

    const origin = appOrigin(request);
    const values: Record<string, string> = {
      mode: "subscription",
      payment_method_collection: "if_required",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      client_reference_id: account.id,
      "metadata[user_id]": account.id,
      "metadata[billing_plan]": plan,
      "metadata[renewal_consent_id]": consentId,
      "subscription_data[metadata][user_id]": account.id,
      "subscription_data[metadata][billing_plan]": plan,
      "subscription_data[metadata][renewal_consent_id]": consentId,
      locale: ["en", "es", "fr", "pt-BR", "de", "it", "el"].includes(language) ? language : "auto",
      integration_identifier: `ri-subscription-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => String.fromCharCode(97 + n % 26)).join("")}`,
      expires_at: String(acceptedAt + 32 * 60),
      success_url: `${origin}/app?checkout=success`,
      cancel_url: `${origin}/app?checkout=cancelled&plan=${plan}`,
    };
    if (discount) values["discounts[0][promotion_code]"] = discount.promotion.id;
    else values.allow_promotion_codes = "true";
    if (account.stripeCustomerId) values.customer = account.stripeCustomerId;
    else if (account.email) values.customer_email = account.email;
    const session = await stripeRequest<CheckoutSession>("/checkout/sessions", values);
    if (!session.id || !session.url) throw new Error("Stripe did not return a checkout session.");
    await env.DB.prepare("UPDATE subscription_renewal_consents SET checkout_session_id = ? WHERE id = ?")
      .bind(session.id, consentId).run();
    return Response.json({ url: session.url });
  } catch (error) {
    return jsonError(error);
  }
}
