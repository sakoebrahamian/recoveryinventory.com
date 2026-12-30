"use client";

import { FullPageLink } from "@/components/recovery/full-page-link";
import { localizedPath } from "@/lib/languages";
import { blogCopy } from "@/lib/blog-copy";
import { organizationsLinkCopy, organizationsRoutes } from "@/lib/organizations-page";
import { siteMapCopy, siteMapRoutes } from "@/lib/site-map";

import type { Language } from "@/lib/inventory";
import { BrandMark } from "./brand-mark";
import { translateForLanguage, useLanguage } from "./language-provider";
import { independenceDisclosure, sponsorGuidance, originalFrameworkGuidance } from "@/lib/recovery-guidance";
import { resourceSlug } from "@/lib/reflection-journals";

export function SiteFooter({ language: languageOverride, hideGuidance }: { hideGuidance?: boolean; language?: Language }) {
  const { language: contextLanguage, t: contextTranslate } = useLanguage();
  const language = languageOverride ?? contextLanguage;
  const t = languageOverride
    ? (english: string, farsi: string) => translateForLanguage(language, english, farsi)
    : contextTranslate;
  const learnHref = localizedPath(language, "/learn");
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <BrandMark />
          <p className="footer-note">
            {t(
              "A private reflection tool for people practicing recovery principles.",
              "ابزاری خصوصی برای تأمل افرادی که اصول بهبودی را تمرین می‌کنند."
            )}
          </p>
        </div>
        <div className="footer-links">
          <FullPageLink href="/demo">{t("Demo", "نسخه نمایشی")}</FullPageLink>
          {/* Flip Side is an English-only game. */}
          {language === "en" && <FullPageLink href="/flip-side">Flip Side</FullPageLink>}
          <a href={learnHref}>{t("Learn", "یادگیری")}</a>
          <a href={localizedPath(language, "/blog")}>{blogCopy[language].title}</a>
          <a href={"/demo?step=analytics&lang=" + language}>{t("Analytics demo", "نسخه نمایشی تحلیل")}</a>
          <a href={localizedPath(language, "/learn/" + resourceSlug)}>{t("Fellowship resources", "منابع انجمن‌ها")}</a>
          <a href={localizedPath(language, "/about")}>{t("About", "درباره ما")}</a>
          <a href={localizedPath(language, "/contact")}>{t("Contact Us", "تماس با ما")}</a>
          <a href={localizedPath(language, "/vs")}>{t("Compare options", "مقایسه گزینه‌ها")}</a>
          <a href={"/pricing?lang=" + language}>{t("Pricing", "قیمت‌ها")}</a>
          <a href={organizationsRoutes[language]}>{organizationsLinkCopy[language].nav}</a>
          <FullPageLink href="/privacy">{t("Privacy", "حریم خصوصی")}</FullPageLink>
          <FullPageLink href="/privacy#analytics-choices">{t("Analytics choices", "انتخاب‌های آمارگیری")}</FullPageLink>
          <a href={"/terms?lang=" + language}>{t("Terms", "شرایط استفاده")}</a>
          <a href={siteMapRoutes[language]}>{siteMapCopy[language].title}</a>
        </div>
      </div>
      {!hideGuidance && <aside className="footer-guidance">
        <strong>{t("Review this with your sponsor", "این را با راهنمای خود مرور کنید")}</strong>
        <p>{sponsorGuidance(t)}</p>
        <p>{originalFrameworkGuidance(t)}</p>
      </aside>}
      <div className="footer-legal">
        <p>{independenceDisclosure(t)}</p>
        <span>© {new Date().getFullYear()} RecoveryInventory.com</span>
      </div>
    </footer>
  );
}
