"use client";

import { Menu } from "lucide-react";
import { localizedPath } from "@/lib/languages";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import * as React from "react";
import type { Language } from "@/lib/inventory";
import { ThemePicker } from "./theme-picker";
import { BrandMark } from "./brand-mark";
import { aboutLanguageRoutes } from "@/lib/about-content";
import { contactRoutes } from "@/lib/contact";
import {
  LanguageToggle,
  type LanguageRouteMap,
  translateForLanguage,
  useLanguage,
} from "./language-provider";

export function SiteHeader({
  transparent = false,
  language: languageOverride,
  languageRoutes,
}: {
  transparent?: boolean;
  language?: Language;
  languageRoutes?: LanguageRouteMap;
}) {
  const { language: contextLanguage, setLanguage, t: contextTranslate } = useLanguage();
  const language = languageOverride ?? contextLanguage;
  const t = languageOverride
    ? (english: string, farsi: string) => translateForLanguage(language, english, farsi)
    : contextTranslate;
  const learnHref = localizedPath(language, "/learn");

  React.useEffect(() => {
    if (languageOverride && contextLanguage !== languageOverride) void setLanguage(languageOverride).catch(() => {});
  }, [contextLanguage, languageOverride, setLanguage]);

  return (
    <header data-page-language={languageOverride} className={`site-header${transparent ? " is-transparent" : ""}`}>
      <div className="site-header-inner">
        <BrandMark />
        <nav className="desktop-nav" aria-label={t("Primary navigation", "ناوبری اصلی")}>
          <a href="/demo">{t("Demo", "نسخه آزمایشی")}</a>
          <a href={learnHref}>{t("Learn", "یادگیری")}</a>
          <a href={"/pricing?lang=" + language}>{t("Pricing", "قیمت‌ها")}</a>
          <a href={aboutLanguageRoutes[language]}>{t("About", "درباره ما")}</a>
          <a href={contactRoutes[language]}>{t("Contact Us", "تماس با ما")}</a>
        </nav>
        <div className="header-actions">
          <LanguageToggle languageOverride={languageOverride} languageRoutes={languageRoutes} />
          <div className="desktop-theme"><ThemePicker language={language} /></div>
          <details className="public-menu">
            <summary aria-label={t("Menu","منو")}><Menu size={20} /></summary>
            <div>
        <nav className="compact-nav" aria-label={t("Primary navigation", "ناوبری اصلی")}>
          <a href="/demo">{t("Demo", "نسخه آزمایشی")}</a>
          <a href={learnHref}>{t("Learn", "یادگیری")}</a>
          <a href={"/pricing?lang=" + language}>{t("Pricing", "قیمت‌ها")}</a>
          <a href={aboutLanguageRoutes[language]}>{t("About", "درباره ما")}</a>
          <a href={contactRoutes[language]}>{t("Contact Us", "تماس با ما")}</a>
        </nav>
              <ThemePicker language={language} />
              <a className="text-link" href="#ai-guide" onClick={e=>e.currentTarget.closest("details")?.removeAttribute("open")}>{t("Chat With Serenity","گفت‌وگو با سرنیتی")}</a>
            </div>
          </details>
          <a href="/recover" className="button button-small button-outline header-login">
            {t("Log in", "ورود")}
          </a>
        </div>
      </div>
    </header>
  );
}
