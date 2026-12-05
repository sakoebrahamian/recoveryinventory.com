import { hasActiveMembership, jsonError, requireAccount } from "@/lib/auth";
import { subscriptionManagementPath } from "@/lib/renewal-notice-copy";
import { appOrigin, stripeRequest } from "@/lib/stripe";

type PortalSession = { url: string };

export async function POST(request: Request) {
  try {
    const account = await requireAccount(request);
    if (!account.stripeCustomerId) {
      return Response.json({ error: "No billing profile is connected to this account." }, { status: 400 });
    }
    const body = await request.json().catch(() => null) as { action?: unknown } | null;
    const origin = appOrigin(request);
    const cancellation = body?.action === "cancel" && hasActiveMembership(account) && account.stripeSubscriptionId;
    const session = await stripeRequest<PortalSession>("/billing_portal/sessions", {
      customer: account.stripeCustomerId,
      return_url: `${origin}${body?.action === "cancel" ? subscriptionManagementPath : "/app"}`,
      ...(cancellation ? {
        "flow_data[type]": "subscription_cancel",
        "flow_data[subscription_cancel][subscription]": cancellation,
      } : {}),
    });
    return Response.json({ url: session.url });
  } catch (error) {
    return jsonError(error);
  }
}
