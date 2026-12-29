"use client";

import { House, Menu } from "lucide-react";
import { localizedPath } from "@/lib/languages";
import { organizationsLinkCopy, organizationsRoutes } from "@/lib/organizations-page";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import * as React from "react";
import type { Language } from "@/lib/inventory";
import { ThemePicker } from "./theme-picker";
import { HeaderMenu } from "./header-menu";
import { SerenityMenuButton } from "./serenity";
import { BrandMark } from "./brand-mark";
import { usePublicNavigation } from "./use-public-navigation";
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
  const homeHref: `/${string}` = language === "en" ? "/" : `/?lang=${language}`;
  const { signedIn, loginHref } = usePublicNavigation(language);

  React.useEffect(() => {
    if (languageOverride && contextLanguage !== languageOverride) void setLanguage(languageOverride).catch(() => {});
  }, [contextLanguage, languageOverride, setLanguage]);

  return (
    <header data-page-language={languageOverride} className={`site-header${transparent ? " is-transparent" : ""}`}>
      <div className="site-header-inner">
        <BrandMark />
        <nav className="desktop-nav" aria-label={t("Primary navigation", "ناوبری اصلی")}>
          <a href={homeHref} className="nav-home">{t("Home", "خانه")}</a>
          <a href="/demo">{t("Demo", "نسخه نمایشی")}</a>
          <a href={learnHref}>{t("Learn", "یادگیری")}</a>
          <a href={"/pricing?lang=" + language}>{t("Pricing", "قیمت‌ها")}</a>
          <a href={organizationsRoutes[language]}>{organizationsLinkCopy[language].menu}</a>
          <a href={localizedPath(language, "/about")}>{t("About", "درباره ما")}</a>
          <a href={localizedPath(language, "/contact")}>{t("Contact Us", "تماس با ما")}</a>
        </nav>
        <div className="header-actions">
          {/* The same Home button as member pages, for screens where the navigation links are in the menu. */}
          <a href={homeHref} className="button button-small button-outline header-home"><House size={16} aria-hidden="true" />{t("Home", "خانه")}</a>
          <LanguageToggle languageOverride={languageOverride} languageRoutes={languageRoutes} />
          <div className="desktop-theme"><ThemePicker language={language} /></div>
          <HeaderMenu className="public-menu">
            <summary aria-label={t("Menu","منو")}><Menu size={20} /></summary>
            <div>
        <nav className="compact-nav" aria-label={t("Primary navigation", "ناوبری اصلی")}>
          <a href="/demo">{t("Demo", "نسخه نمایشی")}</a>
          <a href={learnHref}>{t("Learn", "یادگیری")}</a>
          <a href={"/pricing?lang=" + language}>{t("Pricing", "قیمت‌ها")}</a>
          <a href={organizationsRoutes[language]}>{organizationsLinkCopy[language].nav}</a>
          <a href={localizedPath(language, "/about")}>{t("About", "درباره ما")}</a>
          <a href={localizedPath(language, "/contact")}>{t("Contact Us", "تماس با ما")}</a>
        </nav>
              <ThemePicker language={language} />
              <SerenityMenuButton>{t("Chat With Serenity", "گفت‌وگو با سرنیتی")}</SerenityMenuButton>
            </div>
          </HeaderMenu>
          <a href={loginHref} className="button button-small button-outline header-login">
            {signedIn === undefined ? t("Account", "حساب") : signedIn ? t("My workspace", "فضای کاری من") : t("Log in", "ورود")}
          </a>
        </div>
      </div>
    </header>
  );
}
