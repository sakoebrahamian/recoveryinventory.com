"use client";

import { navigateTabs } from "./tab-keys";
import { FullPageLink } from "@/components/recovery/full-page-link";
import { flipSideMotto, flipSideTagline } from "@/lib/flip-side-brand";
import { isRtlLanguage, languageLocale, localizedPath } from "@/lib/languages";

import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpenText,
  CalendarDays,
  Check,
  ChevronDown,
  LockKeyhole,
  NotebookPen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/recovery/site-header";
import { usePublicNavigation } from "./use-public-navigation";
import { MarketingAnalyticsNotice } from "./marketing-analytics-choices";
import { Pricing } from "./pricing";
import { SiteFooter } from "@/components/recovery/site-footer";
import { useLanguage } from "@/components/recovery/language-provider";
import { questionWithPrinciple } from "@/lib/inventory";
import { aboutCopy, aboutLanguageRoutes } from "@/lib/about-content";
import { RECOVERY_APP_STRUCTURED_DATA } from "@/lib/site-metadata";
import { MemberTestimonial, MemberTestimonials } from "@/components/recovery/member-testimonials";
const PatternHistoryExample = lazy(() => import("./pattern-history-example").then(m => ({ default: m.PatternHistoryExample })));
import { ExternalMentions } from "@/components/recovery/external-mentions";
import { step10AppCopy, step10AppRoutes } from "@/lib/step10-app-content";
import { reflectionLabels, reflectionText } from "@/lib/reflection-copy";
import { reflectionKinds, reflectionSlugs } from "@/lib/reflection-journals";

type PreviewMode = "step10" | "step4";

export function HomePage() {
  const { language, t } = useLanguage();
  const [previewMode, setPreviewMode] = useState<PreviewMode>("step10");
  const [showSample, setShowSample] = useState(false);
  const [answer, setAnswer] = useState("practiced");
  const sample = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sample.current) return;
    if (!("IntersectionObserver" in window)) { queueMicrotask(() => setShowSample(true)); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry=>entry.isIntersecting)) { setShowSample(true); observer.disconnect(); }
    }, {rootMargin:"350px"});
    observer.observe(sample.current);
    return () => observer.disconnect();
  }, []);
  const arrowClass = isRtlLanguage(language) ? "rotate-180" : "";
  const founder = aboutCopy[language];
  const { signedIn, signupHref } = usePublicNavigation(language);
  const demoHref = `/demo?lang=${language}`;
  const freeMonthLabel = t("Start my free month", "شروع ماه رایگان من");
  const demoLabel = t("Explore the free demo", "مشاهده نسخه نمایشی رایگان");
  const trialNote = reflectionText(language, "trial");
  const heroSteps = t("every step", "هر قدم");
  const localNumber = new Intl.NumberFormat(languageLocale(language));
  const stepRange = `${localNumber.format(1)}–${localNumber.format(12)}`;

  const faqs = [
    {
      question: t("Who is this journal for?", "این دفتر برای چه کسانی است؟"),
      answer: t("Built for members working the Steps with a sponsor or someone experienced in recovery. Newcomers can start with the Steps 1–3 journals. This journal supports your writing and conversations; it is not treatment or emergency support.", "برای اعضایی ساخته شده که قدم‌ها را با راهنما یا فردی باتجربه در بهبودی کار می‌کنند. تازه‌واردها می‌توانند با دفترهای قدم‌های ۱ تا ۳ شروع کنند. این دفتر به نوشتن و گفت‌وگوی شما کمک می‌کند؛ درمان یا پشتیبانی اضطراری نیست."),
    },
    {
      question: t("What can I try in the free demo?", "در نسخه نمایشی رایگان چه چیزهایی را می‌توانم امتحان کنم؟"),
      answer: t(
        "Explore Step 10, Step 4, the step journals, sample charts, and the learning tools without an account. Demo entries are temporary. Open Serenity to try a sample conversation.",
        "بدون حساب، قدم ۱۰، قدم ۴، دفترهای قدم‌ها، نمودارهای نمونه و ابزارهای یادگیری را بررسی کنید. نوشته‌های نسخه نمایشی موقت هستند. برای امتحان یک گفت‌وگوی نمونه، Serenity را باز کنید."
      ),
    },
    {
      question: t("Can my sponsor read a report without an account?", "آیا راهنمای من می‌تواند بدون حساب گزارش را بخواند؟"),
      answer: t(
        "Yes. You can choose principles and individual notes for a focused sponsor report, review the preview, and export or copy it. Your sponsor does not need an account to read the report you send. Nothing is sent automatically; agree together on what is helpful to share.",
        "بله. می‌توانید اصول و یادداشت‌های جداگانه را برای گزارش منتخب راهنما انتخاب کنید، پیش‌نمایش را مرور کنید و خروجی بگیرید یا آن را کپی کنید. راهنمای شما برای خواندن گزارشی که می‌فرستید به حساب نیاز ندارد. هیچ‌چیز خودکار فرستاده نمی‌شود؛ با هم درباره آنچه اشتراک‌گذاری‌اش مفید است توافق کنید."
      ),
    },
    {
      question: t("How do the Step 10 questions work?", "پرسش‌های قدم دهم چگونه کار می‌کنند؟"),
      answer: t(
        "The 39 questions explore 24 recovery principles through everyday behavior. Each question shows its principle and has its own Practiced, Needs attention, or Didn’t come up today answer, including follow-ups. Charts, sharing, and PDF exports include these separate answers.",
        "۳۹ پرسش، ۲۴ اصل بهبودی را در رفتار روزمره بررسی می‌کنند. هر پرسش اصل مربوط به خود و پاسخ جداگانه «تمرین کردم»، «نیازمند توجه» یا «امروز پیش نیامد» دارد، از جمله پرسش‌های تکمیلی. نمودارها، گزارش‌های اشتراک‌گذاری‌شده و خروجی PDF این پاسخ‌های جداگانه را نشان می‌دهند."
      ),
    },
    {
      question: t("What if I lose my recovery code?", "اگر کد بازیابی‌ام را گم کنم چه می‌شود؟"),
      answer: t(
        "You can still sign in with your username and password, but the recovery code is your independent backup access. Copy or download it when the anonymous account is created and keep it private. You may also add verified email access later without losing progress.",
        "هنوز می‌توانید با نام کاربری و رمز عبور وارد شوید، اما کد بازیابی دسترسی پشتیبان مستقل شماست. هنگام ایجاد حساب ناشناس آن را کپی یا دانلود کرده و خصوصی نگه دارید. همچنین می‌توانید بعداً بدون از دست دادن پیشرفت، ورود با ایمیل تأییدشده را اضافه کنید."
      ),
    },
    {
      question: t("What happens after the free month?", "بعد از ماه رایگان چه می‌شود؟"),
      answer: t("You can still read and export your saved Step 10 entries. Upgrade the same account anytime to keep saving entries and use Step 4, the step journals, and Serenity.", "همچنان می‌توانید نوشته‌های ذخیره‌شده قدم ۱۰ را بخوانید و از آن‌ها خروجی بگیرید. برای ادامه ذخیره نوشته‌ها و استفاده از قدم ۴، دفترهای قدم‌ها و Serenity، هر زمان خواستید همین حساب را ارتقا دهید."),
    },
    {
      question: t("Can I cancel at any time?", "آیا هر زمان می‌توانم لغو کنم؟"),
      answer: t("Yes. Open Subscription inside your account and choose Manage or cancel. Your access continues through the period you already paid for.", "بله. در حساب خود بخش اشتراک را باز کرده و «مدیریت یا لغو» را انتخاب کنید. دسترسی شما تا پایان دوره‌ای که پرداخت کرده‌اید ادامه دارد."),
    },
  ];

  // Flip Side is an English-only game, so it is described to English visitors only, in plain strings.
  if (language === "en") faqs.splice(2, 0, {
    question: "Is there a game?",
    answer: "Yes. Flip Side is a practice game for the Twelve Steps, included with a paid membership. Every defect has a flip side, so you match character defects to the principles that answer them, choose what happens in short stories, and play in person with a group. Each Step has more than 100 scenarios, dealt at random. It is in English, with no timer and no score. Anyone can try a free sample of Step 1 without an account.",
  });

  return (
    <main className="landing-page landing-v2">
      <SiteHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(RECOVERY_APP_STRUCTURED_DATA).replace(/</g, "\\u003c") }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "FAQPage", "@id": "https://recoveryinventory.com/#faq", inLanguage: language,
        mainEntity: faqs.map(item => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
      }).replace(/</g, "\\u003c") }} />

      <section className="ri-hero">
        <div className="ri-hero-copy">
          <div className="ri-eyebrow">
            <span className="ri-eyebrow-dot" aria-hidden="true" />
            {reflectionText(language, "independent")}
          </div>
          <h1>
            {t("A private journal for ", "دفتر خصوصی برای ")}
            <em>{heroSteps}.</em>
          </h1>
          <p>{t("Work through Step 4 at your own pace. Check in each day with Step 10 and see your patterns in charts. Private journals cover every other step, from admitting the problem to service. Members can ask Serenity, the optional AI guide, for a reflection prompt.", "قدم ۴ را با سرعت خودتان پیش ببرید. با قدم ۱۰ روزانه وضعیت خود را مرور کنید و الگوهایتان را در نمودارها ببینید. دفترهای خصوصی همه قدم‌های دیگر را پوشش می‌دهند، از پذیرفتن مشکل تا خدمت. اعضا می‌توانند از سرنیتی، راهنمای اختیاری هوش مصنوعی، برای تأمل کمک بگیرند.")}</p>
          <div className="ri-hero-actions">
            <a href={signupHref} className="button button-primary button-large">
              {signedIn
                ? <><NotebookPen size={18} aria-hidden="true" />{t("Open your workspace", "فضای کاری خود را باز کنید")}</>
                : <><CalendarDays size={18} aria-hidden="true" />{freeMonthLabel}</>}
            </a>
            <a href={demoHref} className="button button-outline button-large">{demoLabel}</a>
          </div>
          <p className="ri-hero-demo-note">{signedIn ? t("You’re signed in.", "وارد حساب خود شده‌اید.") : trialNote}</p>
          <MemberTestimonial memberId="benAddict" />
          <nav className="ri-page-shortcuts" aria-label={t("Learn", "یادگیری")}>
            <a className="text-link" href={localizedPath(language, "/learn")}><BookOpenText size={17} aria-hidden="true" />{t("Learn", "یادگیری")}</a>
            <a className="text-link" href={"/demo?step=analytics&lang=" + language}><BarChart3 size={17} aria-hidden="true" />{reflectionText(language, "analyticsDemo")}</a>
          </nav>
        </div>

        <figure className="ri-hero-figure" aria-describedby="hero-preview-description">
          <div className="ri-hero-demo">
          <div className="ri-demo-aura" aria-hidden="true" />
          <div className="ri-preview-shell">
            <div className="ri-preview-header">
              <div>
                <span>{t("Private workspace", "فضای کاری خصوصی")}</span>
                <strong>{t("Tonight’s reflection", "تأمل امشب")}</strong>
              </div>
              <span className="ri-private-badge"><LockKeyhole size={13} />{t("Only you", "فقط شما")}</span>
            </div>

            <div className="ri-preview-switch" role="tablist" onKeyDown={navigateTabs} aria-label={t("Choose inventory preview", "انتخاب پیش‌نمایش ترازنامه")}>
              <button
                type="button"
                role="tab"
                aria-selected={previewMode === "step10"} tabIndex={previewMode === "step10" ? 0 : -1}
                className={previewMode === "step10" ? "is-active" : ""}
                onClick={() => setPreviewMode("step10")}
              >
                <span>10</span>{t("Daily", "روزانه")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewMode === "step4"} tabIndex={previewMode === "step4" ? 0 : -1}
                className={previewMode === "step4" ? "is-active" : ""}
                onClick={() => setPreviewMode("step4")}
              >
                <span>4</span>{t("Personal", "شخصی")}
              </button>
            </div>

            <div className="ri-preview-body" key={previewMode}>
              {previewMode === "step10" ? (
                <>
                  <div className="sample-question">
                    <span>{t("Sample","نمونه")} · {t("Step 10","قدم ۱۰")}</span>
                    <h3>{questionWithPrinciple("honesty", language)}</h3>
                    <div role="group" aria-label={t("Daily inventory", "ترازنامه روزانه")}>
                      {[
                        ["practiced",t("Practiced","تمرین کردم")],
                        ["attention",t("Needs attention","نیازمند توجه")],
                        ["na",t("Didn’t come up today","امروز پیش نیامد")],
                      ].map(([state,label])=><button key={state} type="button" aria-pressed={answer === state}
                        onClick={()=>setAnswer(state)}><i aria-hidden="true" />{label}</button>)}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="ri-step4-title">
                    <span><NotebookPen size={17} />{t("A clear working guide", "راهنمای کاری روشن")}</span>
                    <strong>{t("What am I ready to understand?", "آماده‌ام چه چیزی را درک کنم؟")}</strong>
                  </div>
                  <div className="ri-step4-list">
                    {[
                      [t("Resentments", "رنجش‌ها"), "03"],
                      [t("Fears", "ترس‌ها"), "02"],
                      [t("Relationship patterns", "الگوهای رابطه"), "04"],
                      [t("Strengths", "نقاط قوت"), "06"],
                    ].map(([label, count], index) => (
                      <div key={label}>
                        <span>{String(index + 1).padStart(2, "0")}</span>
                        <strong>{label}</strong>
                        <small>{count}</small>
                      </div>
                    ))}
                  </div>
                  <div className="ri-step4-note"><Sparkles size={15} />{t("One honest entry at a time.", "هر بار، یک نوشته صادقانه.")}</div>
                </>
              )}
            </div>

            <a href={`/demo?step=${previewMode === "step10" ? "10" : "4"}&lang=${language}`} className="ri-preview-link">
              {t("Open this demo", "باز کردن این نسخه نمایشی")}
              <ArrowRight className={arrowClass} size={16} />
            </a>
          </div>
          </div>
          <figcaption id="hero-preview-description" className="ri-preview-description">{t("Sample data","داده‌های نمونه")}</figcaption>
        </figure>
      </section>

      <MarketingAnalyticsNotice home />
      <Pricing />
      <div ref={sample} className="home-sample">
        {showSample && <Suspense fallback={<p role="status">…</p>}><PatternHistoryExample /></Suspense>}
      </div>
      <aside className="ri-founder-note" aria-label={founder.eyebrow}>
        <strong>{founder.eyebrow}</strong>
        <blockquote>{founder.excerpt}</blockquote>
        <a href={aboutLanguageRoutes[language]} className="text-link">{founder.storyLink}</a>
      </aside>

      <section className="ri-section ri-practices" id="inventories">
        <div className="ri-section-heading">
          <span>{t("Every step, one private place", "همه قدم‌ها، یک فضای خصوصی")}</span>
          <h2>{t("Start where you are.", "از همین‌جایی که هستید شروع کنید.")}</h2>
          <p>{t("Guided prompts give your reflection structure without telling you what to feel or what to write.", "پرسش‌های هدایت‌شده به تأمل شما ساختار می‌دهند، بدون اینکه بگویند چه احساسی داشته باشید یا چه بنویسید.")}</p>
        </div>

        <div className="ri-practice-grid">
          <article className="ri-practice-card ri-practice-ten">
            <div className="ri-practice-topline"><span>{t("Daily reflection", "تأمل روزانه")}</span><b>10</b></div>
            <div className="ri-practice-visual" aria-hidden="true">
              <div className="ri-mini-calendar">
                {Array.from({ length: 28 }).map((_, index) => <i key={index} className={index < 19 ? "is-filled" : ""} />)}
              </div>
            </div>
            <h3>{t("Step 10 Daily Inventory", "ترازنامه روزانه قدم دهم")}</h3>
            <p>{t("Reflect on 39 daily questions across 24 principles, answer follow-ups separately, and choose your next helpful action.", "به ۳۹ پرسش روزانه درباره ۲۴ اصل فکر کنید، پرسش‌های تکمیلی را جداگانه پاسخ دهید و اقدام مفید بعدی را انتخاب کنید.")}</p>
            <ul>
              <li><Check size={16} />{t("Daily questions, gratitude, and notes", "پرسش‌های روزانه، قدردانی و یادداشت‌ها")}</li>
              <li><Check size={16} />{t("A calendar that continues every year", "تقویمی که هر سال ادامه دارد")}</li>
              <li><Check size={16} />{t("Private analytics across your Step 10 history", "تحلیل خصوصی در سراسر سابقه قدم ۱۰ شما")}</li>
            </ul>
            <div className="ri-practice-links">
              <a href={`/demo?step=10&mode=quick&lang=${language}`}>{reflectionText(language, "quick")}<ArrowRight className={arrowClass} size={17} aria-hidden="true" /></a>
              <a href={step10AppRoutes[language]}>{step10AppCopy[language].title}<ArrowRight className={arrowClass} size={16} aria-hidden="true" /></a>
            </div>
          </article>

          <article className="ri-practice-card ri-practice-four">
            <div className="ri-practice-topline"><span>{t("Deeper reflection", "تأمل عمیق‌تر")}</span><b>4</b></div>
            <div className="ri-practice-visual ri-stack-visual" aria-hidden="true">
              <i /><i /><i />
              <span><NotebookPen size={25} /></span>
            </div>
            <h3>{t("Our workbook for Step 4 reflection", "دفتر ما برای تأمل در قدم چهارم")}</h3>
            <p>{t("Build a detailed workbook over time. Return to edit it, mark the writing complete, or begin a separate workbook when useful. Review the work with your sponsor.", "دفتر کار را به‌مرور بنویسید. برای ویرایش بازگردید، نوشتن را تکمیل‌شده علامت بزنید یا در صورت نیاز دفتر جداگانه‌ای آغاز کنید. نوشته‌ها را با راهنمای خود مرور کنید.")}</p>
            <ul>
              <li><Check size={16} />{t("Seven detailed, editable sections—not a daily entry", "هفت بخش کامل و قابل ویرایش؛ نه یک نوشته روزانه")}</li>
              <li><Check size={16} />{t("Multiple reusable Step 4 workbooks", "چندین دفتر قابل استفاده قدم چهارم")}</li>
              <li><Check size={16} />{t("A sponsor-ready private summary", "خلاصه خصوصی آماده برای راهنما")}</li>
            </ul>
            <p className="ri-step4-access">{reflectionText(language, "saveStep4")}</p>
            <a href={`/demo?step=4&lang=${language}`}>{reflectionText(language, "freeStep4")}<ArrowRight className={arrowClass} size={17} aria-hidden="true" /></a>
          </article>

          <article className="ri-practice-card ri-practice-journals">
            <div className="ri-practice-topline"><span>{t("Step journals", "دفترهای قدم‌ها")}</span><b><bdi>{stepRange}</bdi></b></div>
            <h3>{t("A journal for every other step", "دفتری برای هر یک از قدم‌های دیگر")}</h3>
            <p>{t("From admitting the problem to a service log, each journal has its own questions, related principles, and a fictional example. Review what you write with your sponsor.", "از پذیرفتن مشکل تا دفتر خدمت، هر دفتر پرسش‌ها، اصول مرتبط و نمونه‌ای فرضی دارد. نوشته‌هایتان را با راهنمای خود مرور کنید.")}</p>
            <p>{t("Then and now summaries let you compare where you started with where you are now.", "خلاصه‌های «آن زمان و اکنون» به شما امکان می‌دهند نقطه شروع را با جایی که اکنون هستید مقایسه کنید.")}</p>
            <ul className="ri-journal-links">
              {reflectionKinds.map((kind) => (
                <li key={kind}><a href={localizedPath(language, "/learn/" + reflectionSlugs[kind])}><small>{reflectionText(language, reflectionLabels[kind].label)}</small>{reflectionText(language, kind)}<ArrowRight className={arrowClass} size={15} aria-hidden="true" /></a></li>
              ))}
            </ul>
            <p className="ri-step4-access">{reflectionText(language, "paidJournals")}</p>
          </article>
        </div>
      </section>

      {language === "en" && <section className="ri-section flip-side-teaser" id="flip-side" lang="en">
        {/* eslint-disable-next-line @next/next/no-img-element -- small, pre-sized WebP in /public/flip-side */}
        <img src="/flip-side/welcome.webp" alt="A person at the start of a trail that leads over green hills toward a low sun." width={1350} height={900} loading="lazy" />
        <div>
          <p className="section-kicker">Flip Side · New for members · In English</p>
          <h2>{flipSideMotto}</h2>
          <p><strong>{flipSideTagline}</strong></p>
          <p>Flip Side is a calm practice game for all twelve Steps. Match character defects to the principles that answer them, choose what happens in short stories, spot defects in everyday moments, and play in person with a group. Each Step has more than 100 scenarios, dealt at random, and nothing repeats until you have seen the whole set. There is no timer and no score, and every stop ends with a prompt for your journal.</p>
          <FullPageLink className="text-link" href="/flip-side">Try the free sample <ArrowRight size={17} aria-hidden="true" /></FullPageLink>
        </div>
      </section>}

      <section className="ri-section guide-showcase" id="learning">
        <div><Sparkles size={23} /><h2>{t("Serenity AI guide","راهنمای هوش مصنوعی سرنیتی")}</h2>
        <p>{t("Serenity’s live chat is included with membership.", "گفت‌وگوی زنده با سرنیتی در اشتراک گنجانده شده است.")}</p>
        <a className="text-link" href="#ai-guide">{t("Sample conversation","گفت‌وگوی نمونه")} <ArrowRight className={arrowClass} size={17}/></a></div>
        <div><BookOpenText size={23} /><h2>{t("Recovery learning center","مرکز آموزش بهبودی")}</h2>
        <p>{t("See the whole path from pattern to principle.", "مسیر الگو تا اصل را ببینید.")}</p>
        <a className="text-link" href={localizedPath(language,"/learn")}>{t("Learn","یادگیری")} <ArrowRight className={arrowClass} size={17}/></a></div>
      </section>

      <section className="ri-section ri-privacy">
        <div className="ri-privacy-copy">
          <span className="ri-section-label"><ShieldCheck size={16} />{t("Privacy without friction", "حریم خصوصی بدون پیچیدگی")}</span>
          <h2>{t("Personal reflection should stay personal.", "تأمل شخصی باید شخصی بماند.")}</h2>
          <p>{t("No public profile. Email is optional. Your inventories are stored privately and are not shared unless you decide to share them.", "بدون پروفایل عمومی. ایمیل اختیاری است. ترازنامه‌های شما خصوصی نگهداری می‌شوند و فقط با تصمیم شما به اشتراک گذاشته می‌شوند.")}</p>
          <div className="ri-privacy-points">
            <span><Check size={16} />{t("Anonymous username and password, plus a recovery code", "نام کاربری و رمز عبور ناشناس، همراه با کد بازیابی")}</span>
            <span><Check size={16} />{t("Add email later without losing progress", "افزودن ایمیل در آینده بدون از دست دادن پیشرفت")}</span>
            <span><Check size={16} />{t("Keep it private, or prepare a summary for your sponsor.", "آن را خصوصی نگه دارید یا خلاصه‌ای برای راهنمای خود آماده کنید.")}</span>
          </div>
        </div>
        <FullPageLink href="/privacy" className="ri-privacy-card">
          <span className="ri-lock-orbit"><LockKeyhole size={30} aria-hidden="true" /></span>
          <strong>{t("Privacy", "حریم خصوصی")}</strong>
        </FullPageLink>
      </section>

      <MemberTestimonials />
      <ExternalMentions />

      <section className="ri-section ri-faq" id="faq">
        <div className="ri-section-heading">
          <span>{t("Good to know", "خوب است بدانید")}</span>
          <h2>{t("Clear answers, before you begin.", "پاسخ‌های روشن، پیش از شروع.")}</h2>
        </div>
        <div className="ri-faq-list">
          {faqs.map((item, index) => (
            <details key={item.question} open={index === 0}>
              <summary><span>{item.question}</span><ChevronDown size={19} /></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
