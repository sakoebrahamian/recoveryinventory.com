import { FullPageLink } from "@/components/recovery/full-page-link";
import { languages, languageNames } from "@/lib/languages";

import { isRtlLanguage } from "@/lib/languages";

import { expandLocalizedRecord } from "@/lib/localization";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Check,
  Compass,
  ExternalLink,
  KeyRound,
  MoonStar,
  NotebookPen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { step10PracticeGuidance, step4WorkbookGuidance } from "@/lib/recovery-guidance";
import { translateForLanguage } from "@/lib/localization";
import type { Language } from "@/lib/inventory";
import {
  learningBasePath,
  learningHubCopy,
  learningLanguageRoutes,
  learningTopicPath,
  publicLearningTopics,
  type PublicLearningTopic,
} from "@/lib/public-learning";
import { AnalyticsFeatureGuide } from "./analytics-feature-guide";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { Step10InventoryTemplate } from "./step10-inventory-template";
import { ComparisonLinks } from "./product-comparison-pages";
import { comparisonUi } from "@/lib/product-comparisons";
import { step10AppCopy, step10AppRoutes } from "@/lib/step10-app-content";
import { reflectionLabels, reflectionText, type ReflectionMessage } from "@/lib/reflection-copy";
import { reflectionFields, reflectionRelatedPrinciples } from "@/lib/reflection-journals";
import { principleName } from "@/lib/inventory";
import { learningPracticeCopy, weeklyReviewArticleHref } from "@/lib/learning-practice";
import { LearningPracticeSection } from "./learning-practice-section";

const articleUi: Record<Language, {
  back: string;
  pathway: string;
  continue: string;
  privateTools: string;
  privateToolsText: string;
  demo: string;
  join: string;
  safety: string;
}> = expandLocalizedRecord({
  en: {
    back: "Learning center",
    pathway: "A practical pathway",
    continue: "Continue learning",
    privateTools: "Put the ideas into practice",
    privateToolsText: "Preview the private Step 10, Step 4, analytics, and member learning tools. Step 10 includes a weekly writing view; members can export a compact Sponsor summary or a Full journal to review with a sponsor.",
    demo: "Try the demo",
    join: "View website subscription",
    safety: "Independent educational material · Not professional or crisis care",
  },
  es: {
    back: "Centro de aprendizaje",
    pathway: "Un camino práctico",
    continue: "Continuar aprendiendo",
    privateTools: "Pon las ideas en práctica",
    privateToolsText: "Prueba las herramientas privadas del Paso 10, Paso 4, análisis y aprendizaje. El Paso 10 incluye una vista semanal de textos; los miembros pueden exportar un resumen breve para su padrino o madrina o el diario completo para revisarlo juntos.",
    demo: "Probar la demostración",
    join: "Ver suscripción del sitio",
    safety: "Material educativo independiente · No es atención profesional ni apoyo para crisis",
  },
  fa: {
    back: "مرکز آموزش",
    pathway: "یک مسیر عملی",
    continue: "ادامه یادگیری",
    privateTools: "مفاهیم را تمرین کنید",
    privateToolsText: "ابزارهای خصوصی قدم ۱۰، قدم ۴، تحلیل و آموزش اعضا را امتحان کنید. قدم ۱۰ نمای هفتگی نوشته‌ها را دارد؛ اعضا می‌توانند «خلاصه برای راهنما» کوتاه یا «دفتر کامل» را برای مرور با راهنما صادر کنند.",
    demo: "مشاهده نسخه نمایشی",
    join: "مشاهده اشتراک وب‌سایت",
    safety: "محتوای آموزشی مستقل · نه مراقبت حرفه‌ای یا پشتیبانی بحران",
  },
});

function DirectionalArrow({ language }: { language: Language }) {
  return isRtlLanguage(language) ? <ArrowLeft size={17} /> : <ArrowRight size={17} />;
}

function TopicIcon({ topic }: { topic: PublicLearningTopic }) {
  if (topic.id === "step10") return <MoonStar size={25} />;
  if (topic.id === "step4") return <NotebookPen size={25} />;
  return <Compass size={25} />;
}

function LanguageLinks({ language, slug }: { language: Language; slug?: string }) {
  const routes = learningLanguageRoutes(slug);
  const label = learningHubCopy[language].languageLabel;
  return (
    <nav className="public-learning-languages" aria-label={label}>
      <span>{label}</span>
      <div>
        {languages.map((value) => <a key={value} href={routes[value]} lang={value} hrefLang={value} aria-current={language === value ? "page" : undefined}>{languageNames[value]}</a>)}
      </div>
    </nav>
  );
}

export function PublicLearningHub({ language }: { language: Language }) {
  const copy = learningHubCopy[language];
  const languageRoutes = learningLanguageRoutes();
  const dir = isRtlLanguage(language) ? "rtl" : "ltr";

  return (
    <main className="inner-page public-learning-page" lang={language} dir={dir}>
      <SiteHeader language={language} languageRoutes={languageRoutes} />
      <section className="public-learning-hero">
        <div className="public-learning-hero-mark" aria-hidden="true"><BookOpenText size={30} /></div>
        <div className="public-learning-hero-copy">
          <span className="public-learning-eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
          <LanguageLinks language={language} />
        </div>
      </section>

      <section className="public-learning-library" aria-labelledby="learning-library-title">
        <header>
          <span><Sparkles size={16} /> {copy.libraryLabel}</span>
          <h2 id="learning-library-title">{copy.sectionTitle}</h2>
          <p>{copy.sectionIntro}</p>
          <p className="public-learning-sidebar-safety"><ShieldCheck size={15} aria-hidden="true" />{articleUi[language].safety}</p>
        </header>
        <div className="public-learning-card-grid">
          {publicLearningTopics.map((topic, index) => {
            const topicCopy = topic.copy[language];
            return (
              <article className={`public-learning-card public-learning-card-${topic.id}`} key={topic.id}>
                <div className="public-learning-card-topline">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div aria-hidden="true"><TopicIcon topic={topic} /></div>
                </div>
                <small>{topicCopy.eyebrow}</small>
                <h3>{topicCopy.title}</h3>
                <p>{topicCopy.summary}</p>
                <a href={learningTopicPath(language, topic.slug)}>
                  {copy.readGuide}<DirectionalArrow language={language} />
                </a>
              </article>
            );
          })}
        </div>
      </section>

      <section className="public-learning-cta">
        <div><ShieldCheck size={25} /></div>
        <section>
          <h2>{copy.ctaTitle}</h2>
          <p>{copy.ctaText}</p>
        </section>
        <nav aria-label={copy.ctaTitle}>
          <FullPageLink className="button button-outline" href="/demo">{copy.demoLabel}</FullPageLink>
          <FullPageLink className="button button-primary" href="/join">{copy.joinLabel}</FullPageLink>
        </nav>
      </section>

      <p className="public-learning-safety"><ShieldCheck size={16} /> {copy.safetyNote}</p>
      <section className="comparison-learning-links"><h2><a href={step10AppRoutes[language]}>{step10AppCopy[language].title}</a></h2><p>{step10AppCopy[language].description}</p></section>
      <section className="comparison-learning-links"><h2>{comparisonUi.title[language]}</h2><p>{comparisonUi.intro[language]}</p><ComparisonLinks language={language} /></section>
      <AnalyticsFeatureGuide language={language} compact />
      <SiteFooter language={language} />
    </main>
  );
}

export function PublicLearningArticlePage({
  language,
  topic,
}: {
  language: Language;
  topic: PublicLearningTopic;
}) {
  if ("compact" in topic) return <ReflectionLearningPage language={language} topic={topic} />;
  const copy = topic.copy[language];
  const ui = articleUi[language];
  const languageRoutes = learningLanguageRoutes(topic.slug);
  const dir = isRtlLanguage(language) ? "rtl" : "ltr";
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  const relatedTopics = publicLearningTopics.filter((candidate) => candidate.id !== topic.id);
  const practice = learningPracticeCopy[language];

  return (
    <main className="inner-page public-learning-page" lang={language} dir={dir}>
      <SiteHeader language={language} languageRoutes={languageRoutes} />

      <article className="public-learning-article">
        <header className={`public-learning-article-hero public-learning-article-${topic.id}`}>
          <a className="public-learning-back" href={learningBasePath(language)}>
            {isRtlLanguage(language) ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}{ui.back}
          </a>
          <span className="public-learning-eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p>{copy.lead}</p>
          <LanguageLinks language={language} slug={topic.slug} />
        </header>

        <div className="public-learning-article-layout">
          <div className="public-learning-article-body">
            {topic.id === "step4" && (
              <LearningPracticeSection id="what-is-a-moral-inventory" copy={practice.moralInventory} language={language} />
            )}
            {copy.inventoryTemplate && (
              <Step10InventoryTemplate template={copy.inventoryTemplate} language={language} />
            )}

            <section className="public-learning-context">
              <h2>{copy.contextTitle}</h2>
              {copy.contextParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {topic.id === "step10" && <p>{step10PracticeGuidance(t)}</p>}
              {topic.id === "step4" && <p>{step4WorkbookGuidance(t)}</p>}
            </section>

            <section className="public-learning-pathway" aria-labelledby="learning-pathway-title">
              <span><Compass size={17} /> {ui.pathway}</span>
              <h2 id="learning-pathway-title">{copy.stagesTitle}</h2>
              <p>{copy.stagesIntro}</p>
              <div className="public-learning-stage-list">
                {copy.stages.map((stage) => (
                  <article key={stage.title}>
                    <div className="public-learning-stage-number">{stage.label}</div>
                    <div>
                      <h3>{stage.title}</h3>
                      <p>{stage.description}</p>
                      <ul>{stage.points.map((point) => <li key={point}><Check size={16} />{point}</li>)}</ul>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {topic.id === "step4" && (
              <>
                <LearningPracticeSection id="step-4-personal-inventory-worksheet" copy={practice.personalWorksheet} language={language} />
                <LearningPracticeSection id="step-4-resentment-inventory" copy={practice.resentment} language={language} />
              </>
            )}
            {topic.id === "step10" && (
              <LearningPracticeSection id="step-10-weekly-review" copy={practice.weeklyReview} language={language}>
                <p><a href={weeklyReviewArticleHref}>{practice.weeklyArticleLink}</a></p>
              </LearningPracticeSection>
            )}
            <section className="public-learning-practice">
              <h2>{copy.practiceTitle}</h2>
              <ul>{copy.practices.map((practice) => <li key={practice}><Check size={17} />{practice}</li>)}</ul>
            </section>

            <aside className="public-learning-reflection">
              <Sparkles size={24} />
              <div><h2>{copy.reflectionTitle}</h2><p>{copy.reflection}</p></div>
            </aside>

            <section className="public-learning-closing">
              <h2>{copy.closingTitle}</h2>
              <p>{copy.closing}</p>
            </section>
          </div>

          <aside className="public-learning-article-sidebar">
            <section className="public-learning-tool-card">
              <div><KeyRound size={22} /></div>
              <h2>{ui.privateTools}</h2>
              <p>{ui.privateToolsText}</p>
              <FullPageLink className="button button-primary" href="/demo">{ui.demo}</FullPageLink>
              <FullPageLink className="button button-outline" href="/join">{ui.join}</FullPageLink>
            </section>
            <section className="public-learning-related">
              <span>{ui.continue}</span>
              {relatedTopics.map((related) => (
                <a href={learningTopicPath(language, related.slug)} key={related.id}>
                  <TopicIcon topic={related} />
                  <span><small>{related.copy[language].eyebrow}</small><strong>{related.copy[language].title}</strong></span>
                  <DirectionalArrow language={language} />
                </a>
              ))}
            </section>
            <p className="public-learning-sidebar-safety"><ShieldCheck size={15} />{ui.safety}</p>
          </aside>
        </div>
      </article>

      <AnalyticsFeatureGuide language={language} compact />
      <SiteFooter language={language} />
    </main>
  );
}

const fellowshipLinks = [
  { name: "alcoholFellowship", meetings: "https://www.aa.org/find-aa", literature: "https://www.aa.org/resources/literature" },
  { name: "drugFellowship", meetings: "https://na.org/meetingsearch/", literature: "https://na.org/literature/" },
  { name: "familyFellowship", meetings: "https://al-anon.org/al-anon-meetings/", literature: "https://al-anon.org/for-members/members-resources/literature/" },
] as const;

function ReflectionLearningPage({ language, topic }: { language: Language; topic: Extract<PublicLearningTopic, { compact: true }> }) {
  const copy = topic.copy[language];
  const kind = topic.id === "resources" ? null : topic.id;
  const labels = kind ? reflectionLabels[kind] : null;
  const routes = learningLanguageRoutes(topic.slug);
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  return (
    <main className="inner-page public-learning-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={routes} />
      <article className="public-learning-article">
        <header className="public-learning-article-hero">
          <a className="public-learning-back" href={learningBasePath(language)}>{articleUi[language].back}</a>
          <span className="public-learning-eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p>{copy.lead}</p>
          {!labels && <p>{reflectionText(language, "resourcesIndependence")}</p>}
          <LanguageLinks language={language} slug={topic.slug} />
          <p className="public-learning-sidebar-safety"><ShieldCheck size={15} aria-hidden="true" />{articleUi[language].safety}</p>
        </header>
        {labels && kind ? (
          <div className="ri-learning-journal-body">
            <section className="public-learning-context">
              <h2>{reflectionText(language, "relatedPrinciples")}</h2>
              <p>{(reflectionRelatedPrinciples[kind] as readonly string[]).map((id) => principleName(id, language)).join(" · ")}</p>
            </section>
            <LearningPracticeSection id="journal-questions" language={language} copy={{
              title: reflectionText(language, "questionsTitle"),
              intro: [reflectionText(language, "sponsorFormat")],
              prompts: (reflectionFields[kind] as readonly string[])
                .filter((field) => field !== "initials" && field !== "practice")
                .map((field) => reflectionText(language, field as ReflectionMessage)),
            }} />
            {topic.id === "step89" && (
              <LearningPracticeSection id="amends-list" copy={learningPracticeCopy[language].amends} language={language} />
            )}
            {topic.id === "step11" && (
              <LearningPracticeSection id="morning-one-minute" copy={learningPracticeCopy[language].morning} language={language} />
            )}
            <section className="public-learning-reflection"><Sparkles size={24} aria-hidden="true" />
              <div><h2>{t("Reflection prompt", "پرسش برای تأمل")}</h2><p>{reflectionText(language, labels.prompt)}</p></div>
            </section>
            <section className="public-learning-context">
              <h2>{reflectionText(language, "fictionalExample")}</h2>
              <p>{reflectionText(language, labels.example)}</p>
              <a className="button button-primary" href={"/app?tool=" + topic.id + "&lang=" + language}>{reflectionText(language, "openJournal")}</a>
              <p>{reflectionText(language, "paidJournals")}</p>
            </section>
          </div>
        ) : (
          <div className="public-learning-card-grid ri-fellowship-grid">
            {fellowshipLinks.map((fellowship) => (
              <section className="public-learning-card" key={fellowship.name}>
                <h2 dir="auto">{reflectionText(language, fellowship.name)}</h2>
                <p>{fellowship.name === "alcoholFellowship" ? t("Find peer support for stopping drinking.", "برای قطع مصرف الکل از حمایت همتایان بهره ببرید.") :
                  fellowship.name === "familyFellowship" ? t("Meet others affected by someone else’s drinking.", "با افرادی آشنا شوید که از مصرف الکل دیگران تأثیر گرفته‌اند.") :
                  t("Connect with people in recovery from drug use.", "با افرادی که در مسیر بهبودی از مصرف مواد هستند ارتباط بگیرید.")}</p>
                <a href={fellowship.meetings} referrerPolicy="no-referrer">{reflectionText(language, "findMeetings")}<ExternalLink size={16} aria-hidden="true" /></a>
                <a href={fellowship.literature} referrerPolicy="no-referrer">{reflectionText(language, "officialLiterature")}<ExternalLink size={16} aria-hidden="true" /></a>
              </section>
            ))}
          </div>
        )}
      </article>
      <SiteFooter language={language} />
    </main>
  );
}
