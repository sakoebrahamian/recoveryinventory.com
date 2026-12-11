import { translateForLanguage } from "@/lib/localization";
import { languages, languageNames } from "@/lib/languages";

import { isRtlLanguage } from "@/lib/languages";
import { ShieldCheck } from "lucide-react";
import { aboutCopy, aboutLanguageRoutes } from "@/lib/about-content";
import type { Language } from "@/lib/inventory";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { ExternalMentions } from "./external-mentions";

export function AboutPage({ language }: { language: Language }) {
  const copy = aboutCopy[language];

  return (
    <main className="about-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={aboutLanguageRoutes} />
      <article className="about-story">
        <header className="about-story-header">
          <span className="eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p className="about-story-description">{copy.description}</p>
          <p className="about-story-byline">{copy.byline}</p>
          <p className="about-story-anonymity"><ShieldCheck size={19} aria-hidden="true" />{copy.anonymity}</p>
          <nav className="about-story-languages" aria-label={copy.languageLabel}>
            {languages.map((value) => <a key={value} href={aboutLanguageRoutes[value]} lang={value} hrefLang={value} aria-current={language === value ? "page" : undefined}>{languageNames[value]}</a>)}
          </nav>
        </header>
        <div className="about-story-body">
          {copy.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
        <ExternalMentions language={language} />
        <footer className="about-story-contact">
          <h2>{copy.contactHeading}</h2>
          <p>{copy.contactText}</p>
          <div className="about-story-actions">
            <a href="mailto:support@recoveryinventory.com" className="button button-outline">{copy.contactLabel}</a>
            <a href={`/demo?lang=${language}`} className="button button-outline">{copy.demoLabel}</a>
            <a className="button button-primary" href={"/join?lang="+language}>{translateForLanguage(language,"Try it free","رایگان امتحان کنید")}</a>
          </div>
        </footer>
      </article>
      <SiteFooter language={language} />
    </main>
  );
}
