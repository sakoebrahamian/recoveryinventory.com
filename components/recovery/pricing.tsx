"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { isRtlLanguage } from "@/lib/languages";
import { organizationsLinkCopy, organizationsRoutes } from "@/lib/organizations-page";
import { reflectionText } from "@/lib/reflection-copy";
import { subscriptionGuidance } from "@/lib/recovery-guidance";
import { trialRule } from "@/lib/trial-copy";
import type { BillingPlan } from "@/lib/subscription-plans";
import { MemberTestimonial } from "./member-testimonials";
import { SubscriptionPlanPicker } from "./subscription-plans";
import { FullPageLink } from "./full-page-link";
import { useLanguage } from "./language-provider";
import { usePublicNavigation } from "./use-public-navigation";

export function PlanComparison() {
  const { language, t } = useLanguage();
  const sample = t("Sample","نمونه");
  const included = <Check size={19} aria-label={t("Included", "شامل می‌شود")} />;
  const rows = [
    [t("Step 10 Daily Inventory","ترازنامه روزانه قدم ۱۰"), t("30 days","۳۰ روز"), t("Unlimited","نامحدود")],
    [t("Step 4 Personal Inventory","ترازنامه شخصی قدم ۴"), <a key="demo" href={"/demo?step=4&lang="+language}>{t("Demo","نسخه نمایشی")}</a>, t("Saved workbooks","دفترهای ذخیره‌شده")],
    [t("Journals for Steps 1–3, 5, 6–7, 8–9, 11, and 12","دفترهای قدم‌های ۱ تا ۳، ۵، ۶ و ۷، ۸ و ۹، ۱۱ و ۱۲"),sample,included],
    [t("Serenity AI guide","راهنمای هوش مصنوعی سرنیتی"),sample,t("Live chat","گفت‌وگوی زنده")],
    [t("Step 10 analytics","تحلیل قدم ۱۰"),included,included],
    [t("Share and export","اشتراک و خروجی"),included,included],
    // Flip Side is an English-only game, so only the English table lists it.
    ...(language === "en" ? [["Flip Side practice game", <FullPageLink key="flip-side" href="/flip-side">Sample</FullPageLink>, included]] : []),
  ];
  return <div className="plan-comparison">
    <table>
      <thead><tr><th scope="col">{t("Compare options","مقایسه گزینه‌ها")}</th><th scope="col">{t("Free account","حساب رایگان")}</th><th scope="col">{t("Subscription","اشتراک")}</th></tr></thead>
      <tbody>{rows.map(([tool, free, paid])=><tr key={String(tool)}><th scope="row">{tool}</th><td>{free}</td><td>{paid}</td></tr>)}</tbody>
    </table>
    <p>{trialRule(t)}</p>
    <p>{reflectionText(language,"trial")}</p>
  </div>;
}

export function Pricing({standalone = false}: {standalone?: boolean}) {
  const { language, t } = useLanguage();
  const { signedIn, showSubscribe, signupHref } = usePublicNavigation(language);
  const [plan,setPlan] = useState<BillingPlan>("yearly");
  const Title = standalone ? "h1" : "h2";
  return <section className="ri-section ri-membership" id="membership">
    <div className="ri-membership-copy">
      <Title>{t("Pricing","قیمت‌ها")}</Title>
      <p>{reflectionText(language,"membership")}</p>
      <PlanComparison />
      <p className="organizations-teaser">{organizationsLinkCopy[language].teaser} <a href={organizationsRoutes[language]}>{organizationsLinkCopy[language].link}</a></p>
    </div>
    <div className="plan-offer">
      <div className="ri-price-card">
        <h3>{t("One website subscription, two ways to pay","یک اشتراک وب‌سایت، دو روش پرداخت")}</h3>
        <p>{t("Step 10 analytics","تحلیل قدم ۱۰")} · {t("Serenity AI guide","راهنمای هوش مصنوعی سرنیتی")}</p>
        <SubscriptionPlanPicker value={plan} onChange={setPlan} />
        <a className="button button-primary button-large button-full" href={signupHref}>
          {signedIn ? t("Open your workspace", "فضای کاری خود را باز کنید") : t("Start my free month","شروع ماه رایگان من")}
        </a>
        {showSubscribe !== false && <a className="button button-outline button-large button-full" href={"/subscribe?lang="+language+"&plan="+plan}>{t("Subscribe","اشتراک بگیرید")} <ArrowRight className={isRtlLanguage(language) ? "rotate-180" : ""} size={17}/></a>}
        <div className="ri-purchase-notes">
          <p>{t("Paid plans renew monthly or yearly, according to your choice. Cancel anytime.","طرح‌های پولی بنا به انتخاب شما ماهانه یا سالانه تمدید می‌شوند. هر زمان بخواهید لغو کنید.")}</p>
          <p>{t("Payments are non-refundable except where required by law.","پرداخت‌ها جز در موارد الزامی قانون قابل استرداد نیستند.")} <a href={"/terms?lang=" + language}>{t("Terms","شرایط")}</a></p>
          <p>{subscriptionGuidance(t)}</p>
        </div>
      </div>
      <MemberTestimonial memberId="lucy" />
    </div>
  </section>;
}
