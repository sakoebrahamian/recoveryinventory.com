import { Pricing } from "@/components/recovery/pricing";
import { SiteHeader } from "@/components/recovery/site-header";
import { SiteFooter } from "@/components/recovery/site-footer";
import { createPublicPageMetadata } from "@/lib/site-metadata";

export const metadata = createPublicPageMetadata({
  title: "Pricing and free Step 10 trial",
  description: "Compare 30 free days of Step 10 with a $4.99 monthly or $25 yearly plan, including Step 4 workbooks, more journals and the optional Serenity AI guide.",
  path: "/pricing",
});

export default function PricingPage() {
  return <main className="landing-page landing-v2 pricing-page">
    <SiteHeader />
    <Pricing standalone />
    <SiteFooter />
  </main>;
}
