import { headers } from "next/headers";
import { SubscriptionManagement } from "@/components/recovery/subscription-management";
import { getAccount } from "@/lib/auth";
import { subscriptionManagementPath } from "@/lib/renewal-notice-copy";
import { createPrivatePageMetadata } from "@/lib/site-metadata";

export const dynamic = "force-dynamic";

export const metadata = createPrivatePageMetadata({
  title: "Manage or cancel your subscription",
  description: "Manage your Recovery Inventory subscription.",
  path: subscriptionManagementPath,
});

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const account = await getAccount(new Request("https://recoveryinventory.com/app/subscription", { headers: await headers() }));
  const { code } = await searchParams;
  const programCode = typeof code === "string" ? code.slice(0, 20) : "";
  return <SubscriptionManagement signedIn={Boolean(account)} hasBillingProfile={Boolean(account?.stripeCustomerId)} programCode={programCode} />;
}
