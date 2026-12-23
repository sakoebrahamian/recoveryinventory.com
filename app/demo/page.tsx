"use client";

import { FullPageLink } from "@/components/recovery/full-page-link";
import { isRtlLanguage } from "@/lib/languages";

import { ArrowRight, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/recovery/site-header";
import { SiteFooter } from "@/components/recovery/site-footer";
import { DemoWorkspace } from "@/components/recovery/demo-workspace";
import { useLanguage } from "@/components/recovery/language-provider";

export default function DemoPage() {
  const { language, t } = useLanguage();
  return (
    <main className="inner-page demo-page">
      <SiteHeader />
      <section className="page-hero compact">
        <h1>{t("Interactive preview","پیش‌نمایش تعاملی")}</h1>
      </section>
      <div className="demo-banner">
        <div><ShieldCheck size={18} /><span>{t("Demo mode: your changes stay on this page and disappear when it closes.", "حالت نمایشی: تغییرات فقط در همین صفحه می‌مانند و پس از بستن آن حذف می‌شوند.")}</span></div>
        <FullPageLink className="text-link" href="/join">{t("Create an anonymous username or email account", "ایجاد حساب ناشناس با نام کاربری یا حساب ایمیلی")}<ArrowRight className={isRtlLanguage(language) ? "rotate-180" : ""} size={16} /></FullPageLink>
      </div>
      <DemoWorkspace />
      {/* Flip Side is an English-only game, so only English visitors are pointed to it. */}
      {language === "en" && <div className="demo-banner">
        <div><span>New: Flip Side. Practice and learn while you play.</span></div>
        <FullPageLink className="text-link" href="/flip-side">Try three sample cards<ArrowRight size={16} /></FullPageLink>
      </div>}
      <SiteFooter hideGuidance />
    </main>
  );
}
