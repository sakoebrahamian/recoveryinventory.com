import { isAnalyticsOwner, jsonError, requireAccount } from "@/lib/auth";
import { analyticsDatabase } from "@/lib/site-analytics-server";
import { stripeReport } from "@/lib/site-analytics-stripe";
import { reportWindow } from "@/lib/site-analytics-window";

export async function GET(request: Request) {
  const headers = { "cache-control": "private, no-store" };
  try {
    const account = await requireAccount(request);
    if (!isAnalyticsOwner(account)) return Response.json({ error: "Owner access is required." }, { status: 403, headers });
    const { from, through } = reportWindow(new URL(request.url), new Date());
    return Response.json(await stripeReport(analyticsDatabase(), from, through), { headers });
  } catch (error) {
    const response = jsonError(error);
    response.headers.set("cache-control", headers["cache-control"]);
    return response;
  }
}
