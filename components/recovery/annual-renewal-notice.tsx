import { annualRenewalText, subscriptionManagementPath, type AnnualRenewalNotice } from "@/lib/renewal-notice-copy";
import { useLanguage } from "./language-provider";

export function AnnualRenewalNoticeCard({ notice }: { notice: AnnualRenewalNotice }) {
  const { language } = useLanguage();
  const copy = annualRenewalText(language, notice);
  return (
    <section className="dashboard-card" aria-label={copy.title}>
      <h2>{copy.title}</h2>
      <p>{copy.detail} {copy.price}</p>
      <a className="button button-small button-outline" href={`${subscriptionManagementPath}?lang=${language}`}>{copy.manage}</a>
    </section>
  );
}
