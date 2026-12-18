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

export type SiteAnalyticsBusiness = {
  accountsTotal: number;
  newAccounts: number;
  activeSubscribers: number;
  freePeriod: number;
  accountTypes: Counts;
  subscriptionStatuses: Counts;
  memberLanguages: Counts;
  billing: SiteAnalyticsBilling;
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
  pageLanguages: Record<string, Counts>;
  actionSources: Record<string, Counts>;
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
