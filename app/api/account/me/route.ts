import { sha256 } from "@/lib/server-crypto";
import { env } from "cloudflare:workers";
import { accountCalendar, getAccount, hasActiveMembership, isAnalyticsOwner, jsonError } from "@/lib/auth";
import { isIsoCalendarDate, FREE_STEP10_ENTRIES } from "@/lib/free-account";
import { getAnnualRenewalNotice } from "@/lib/renewal-reminders";
import { managesPrograms } from "@/lib/organizations";

export async function GET(request: Request) {
  try {
    const account = await getAccount(request);
    if (!account) return Response.json({ error: "Not signed in." }, { status: 401 });
    const through = new URL(request.url).searchParams.get("today");
    const freeWeek = await accountCalendar(account);
    const today = hasActiveMembership(account) && isIsoCalendarDate(through) ? through : freeWeek.today;
    const recent = await env.DB.prepare("SELECT entry_date FROM inventories WHERE user_id = ? AND type = 'step10' AND entry_date <= ? ORDER BY entry_date DESC LIMIT 30")
      .bind(account.id, today).all<{entry_date: string}>();
    const dates = recent.results.map(row => row.entry_date);
    const renewalNotice = account.subscriptionStatus === "active" ? await getAnnualRenewalNotice(env.DB, account.id) : null;
    return Response.json({
      alias: account.alias,
      draftScope: await sha256("draft:" + account.id),
      email: account.email,
      hasEmailLogin: Boolean(account.email && account.emailVerifiedAt),
      username: account.username,
      hasPasswordLogin: Boolean(account.username),
      subscriptionStatus: account.subscriptionStatus,
      currentPeriodEnd: account.currentPeriodEnd,
      renewalNotice,
      membershipActive: hasActiveMembership(account),
      organizationName: account.organizationName ?? null,
      organizationAccessEndsAt: account.organizationAccessEndsAt ?? null,
      step10CanSave: hasActiveMembership(account) || freeWeek.active,
      freeWeekActive: !hasActiveMembership(account) && freeWeek.active,
      freeWeekEndsAt: freeWeek.endsAt,
      freeEntriesLimit: FREE_STEP10_ENTRIES,
      freeEntriesUsed: dates.filter(date => freeWeek.start && date >= freeWeek.start && date <= freeWeek.today).length,
      trialStart: freeWeek.start,
      trialLast: freeWeek.last,
      trialToday: freeWeek.today,
      trialZone: freeWeek.zone,
      recentFirst: dates.at(-1) ?? null,
      recentLast: dates[0] ?? null,
      inventoryGuideAvailable: hasActiveMembership(account) && Boolean(env.OPENAI_API_KEY?.trim()),
      hasBillingProfile: Boolean(account.stripeCustomerId),
      analyticsOwner: isAnalyticsOwner(account),
      managesPrograms: isAnalyticsOwner(account) || await managesPrograms(account.id),
    }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
