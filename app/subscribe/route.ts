import { getAccount } from "@/lib/auth";
import { isBillingPlan } from "@/lib/subscription-plans";
import { supportedLanguage } from "@/lib/languages";

// A link can select a plan, never start a charge. The account flow collects
// explicit renewal consent before the existing checkout request.
export async function GET(request: Request) {
  const source = new URL(request.url);
  const plan = source.searchParams.get("plan");
  const url = new URL(await getAccount(request) ? "/app" : "/join", source);
  url.searchParams.set("lang", supportedLanguage(source.searchParams.get("lang")) ?? "en");
  url.searchParams.set("plan", isBillingPlan(plan) ? plan : "yearly");
  return new Response(null, { status: 303, headers: { location: url.toString(), "cache-control": "private, no-store" } });
}
