import { blogCopy } from "@/lib/blog-copy";
import type { ReactNode } from "react";
import type { Language } from "@/lib/inventory";
import { isRtlLanguage, languageNames, languages, localizedPath } from "@/lib/languages";
import { translateForLanguage } from "@/lib/localization";
import { comparisonPath, comparisonUi, productComparisons } from "@/lib/product-comparisons";
import { learningBasePath, learningHubCopy, learningTopicPath, publicLearningTopics } from "@/lib/public-learning";
import { organizationsLinkCopy, organizationsRoutes } from "@/lib/organizations-page";
import { siteMapCopy, siteMapRoutes } from "@/lib/site-map";
import { step10AppCopy, step10AppRoutes } from "@/lib/step10-app-content";
import { ComparisonTitle } from "./product-comparison-pages";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

type SiteMapLink = { href: string; label: ReactNode };

/**
 * Lists public pages only. Member pages and the signed-in seat manager stay off this
 * page, the same as they stay out of sitemap.xml.
 */
export function SiteMapPage({ language }: { language: Language }) {
  const copy = siteMapCopy[language];
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  const sections: { heading: string; links: SiteMapLink[] }[] = [
    {
      heading: copy.main,
      links: [
        { href: language === "en" ? "/" : `/?lang=${language}`, label: t("Home", "خانه") },
        { href: `/demo?lang=${language}`, label: t("Demo", "نسخه نمایشی") },
        { href: `/pricing?lang=${language}`, label: t("Pricing", "قیمت‌ها") },
        { href: organizationsRoutes[language], label: organizationsLinkCopy[language].nav },
        { href: step10AppRoutes[language], label: step10AppCopy[language].title },
        // Flip Side is an English-only game.
        ...(language === "en" ? [{ href: "/flip-side", label: "Flip Side" }] : []),
        { href: localizedPath(language, "/blog"), label: blogCopy[language].title },
      ],
    },
    {
      heading: t("Learn", "یادگیری"),
      links: [
        { href: learningBasePath(language), label: learningHubCopy[language].eyebrow },
        ...publicLearningTopics.map((topic) => ({ href: learningTopicPath(language, topic.slug), label: topic.copy[language].title })),
      ],
    },
    {
      heading: t("Compare options", "مقایسه گزینه‌ها"),
      links: [
        { href: comparisonPath(language), label: comparisonUi.title[language] },
        ...productComparisons.map((item) => ({ href: comparisonPath(language, item.slug), label: <ComparisonTitle text={item.title[language]} /> })),
      ],
    },
    {
      heading: copy.about,
      links: [
        { href: localizedPath(language, "/about"), label: t("About", "درباره ما") },
        { href: localizedPath(language, "/contact"), label: t("Contact Us", "تماس با ما") },
      ],
    },
    {
      heading: copy.account,
      links: [
        { href: `/join?lang=${language}`, label: t("Create account", "ایجاد حساب") },
        { href: `/recover?lang=${language}`, label: t("Log in", "ورود") },
      ],
    },
    {
      heading: copy.legal,
      links: [
        { href: "/privacy", label: t("Privacy", "حریم خصوصی") },
        { href: `/terms?lang=${language}`, label: t("Terms", "شرایط استفاده") },
      ],
    },
  ];

  return (
    <main className="inner-page comparison-page site-map-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={siteMapRoutes} />
      <article className="comparison-shell">
        <header className="comparison-header">
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
          <nav className="about-story-languages" aria-label={t("Choose language", "انتخاب زبان")}>
            {languages.map((value) => (
              <a key={value} href={siteMapRoutes[value]} lang={value} hrefLang={value} aria-current={language === value ? "page" : undefined}>
                {languageNames[value]}
              </a>
            ))}
          </nav>
        </header>
        <div className="site-map-grid">
          {sections.map((section, index) => (
            <section key={section.heading} aria-labelledby={`site-map-section-${index}`}>
              <h2 id={`site-map-section-${index}`}>{section.heading}</h2>
              <ul>
                {section.links.map((link) => (
                  <li key={link.href}><a href={link.href}>{link.label}</a></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </article>
      <SiteFooter language={language} />
    </main>
  );
}
