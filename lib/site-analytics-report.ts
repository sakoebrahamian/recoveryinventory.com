export const SITE_ANALYTICS_HOUR_SECONDS = 3_600;
export const SITE_ANALYTICS_RECENT_HOURS = 24;
export const SITE_ANALYTICS_DAY_RANGES = [7, 30, 90, 395] as const;
/** The 13-month view has no earlier period inside the retention window to compare with. */
export const SITE_ANALYTICS_LONGEST_RANGE = 395;
export const SITE_ANALYTICS_FREE_DAYS = 30;

export type SiteAnalyticsTotals = {
  pageViews: number;
  entries: number;
  demoVisits: number;
  joinVisits: number;
  accounts: number;
  checkouts: number;
  activations: number;
};

/** Exact counts from account and Stripe records, alongside the anonymous visit counts for the same period. */
export type SiteAnalyticsPeriod = SiteAnalyticsTotals & {
  newAccounts: number;
  newSubscriptions: number;
};

export const SITE_ANALYTICS_BILLING_KEYS = [
  "newSubscriptions",
  "payments",
  "failedPayments",
  "cancellations",
  "refunds",
  "disputes",
] as const;
export type SiteAnalyticsBillingKey = (typeof SITE_ANALYTICS_BILLING_KEYS)[number];
export type SiteAnalyticsBilling = Record<SiteAnalyticsBillingKey, number>;

/** Stripe webhook events already logged by the billing webhook, grouped into plain categories. */
export const SITE_ANALYTICS_BILLING_EVENTS: Record<string, SiteAnalyticsBillingKey> = {
  "checkout.session.completed": "newSubscriptions",
  "checkout.session.async_payment_succeeded": "newSubscriptions",
  "invoice.paid": "payments",
  "invoice.payment_failed": "failedPayments",
  "customer.subscription.deleted": "cancellations",
  "charge.refunded": "refunds",
  "charge.dispute.created": "disputes",
};

type Counts = Record<string, number>;

export const SITE_ANALYTICS_FREE_PERIOD_BUCKETS = ["days1to7", "days8to14", "days15to21", "days22to30"] as const;
export const SITE_ANALYTICS_ACCOUNT_AGE_BUCKETS = ["days30", "months1to3", "months3to12", "overYear"] as const;

export type SiteAnalyticsBusiness = {
  accountsTotal: number;
  newAccounts: number;
  activeSubscribers: number;
  freePeriod: number;
  accountTypes: Counts;
  subscriptionStatuses: Counts;
  memberLanguages: Counts;
  billing: SiteAnalyticsBilling;
  /** Accounts opened during the period, by sign-in type and language. */
  newAccountTypes: Counts;
  newAccountLanguages: Counts;
  /** Of the accounts opened during the period, how many have started a subscription since. */
  newAccountsSubscribed: number;
  /** Free accounts in their first 30 days, by how far into that period they are. */
  freePeriodAges: Counts;
  /** All open accounts by how long ago they were opened. */
  accountAges: Counts;
  /** Accounts that have started a subscription at some point, paid or free. */
  everSubscribed: number;
  /** Deletion requests still waiting; null where the deletion table is not set up. */
  pendingDeletion: number | null;
};

/** Breakdowns of the visits that led to an action. */
export type SiteAnalyticsActionDetail = {
  pages: Counts;
  devices: Counts;
  countries: Counts;
  campaigns: Counts;
};

export type SiteAnalyticsComparison = {
  /** Null when the earlier period falls outside the visits that were collected. */
  totals: SiteAnalyticsTotals | null;
  newAccounts: number;
  billing: SiteAnalyticsBilling;
  from: string;
  through: string;
};

export type SiteAnalyticsReportData = {
  totals: SiteAnalyticsTotals;
  pages: Counts;
  languages: Counts;
  sources: Counts;
  actions: Counts;
  entryPages: Counts;
  devices: Counts;
  countries: Counts;
  campaigns: Counts;
  blogPosts: Counts;
  blogEntries: Counts;
  pageLanguages: Record<string, Counts>;
  /** For each landing page, the sources of the visits that began there. */
  landingSources: Record<string, Counts>;
  actionSources: Record<string, Counts>;
  actionDetails: Record<string, SiteAnalyticsActionDetail>;
  business: SiteAnalyticsBusiness;
  previous: SiteAnalyticsComparison | null;
} & (
  | {
    range: { days: number; from: string; through: string };
    daily: Array<SiteAnalyticsPeriod & { day: string }>;
  }
  | {
    range: { hours: number; from: string; through: string; collectedFrom: string };
    hourly: Array<SiteAnalyticsPeriod & { from: string; through: string }>;
  }
);

export function emptyBilling(): SiteAnalyticsBilling {
  return { newSubscriptions: 0, payments: 0, failedPayments: 0, cancellations: 0, refunds: 0, disputes: 0 };
}

/** Exact subscription details read from Stripe when the owner opens a billing popup. Amounts are in cents. */
export type SiteAnalyticsStripeReport =
  | {
    available: true;
    /** True when the account has more records than one report reads; the oldest were left out. */
    partial: boolean;
    currency: string;
    newSubscriptions: {
      total: number;
      kinds: Counts;
      plans: Counts;
      promotionCodes: Counts;
      timeToSubscribe: Counts;
      statuses: Counts;
      languages: Counts;
      accountTypes: Counts;
      yearlyValue: number;
    };
    checkouts: { total: number; outcomes: Counts; plans: Counts };
    cancellations: { total: number; plans: Counts; tenure: Counts; reasons: Counts };
    active: { total: number; plans: Counts; kinds: Counts; statuses: Counts; setToCancel: number; monthlyValue: number };
  }
  | { available: false; reason: "not_configured" | "failed" };
