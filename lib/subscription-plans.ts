export type BillingPlan = "yearly" | "monthly";
export const renewalConsentVersion = "renewal-2026-12-04.1";
export const renewalConsentRequired = "Confirm the automatic renewal terms before opening checkout.";
export const pendingDeletionBilling = "Withdraw your account deletion request before starting a subscription.";

export const subscriptionPricing = {
  yearly: 2500,
  monthly: 499,
  monthlyLookupKey: "standard_monthly",
} as const;

export const yearlySavings = subscriptionPricing.monthly * 12 - subscriptionPricing.yearly;
export const yearlySavingsPercent = Math.round(yearlySavings / (subscriptionPricing.monthly * 12) * 100);

export function isBillingPlan(value: unknown): value is BillingPlan {
  return value === "yearly" || value === "monthly";
}
