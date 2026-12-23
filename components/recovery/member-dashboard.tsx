"use client";

import { DisclosureSummary } from "./disclosure-summary";
import { navigateTabs } from "./tab-keys";
import { FullPageLink } from "@/components/recovery/full-page-link";
import { JournalToday } from "./journal-today";

import { languageLocale, localizedPath } from "@/lib/languages";

import * as React from "react";
import { BarChart3, BookOpenText, Building2, CircleDollarSign, Layers, LockKeyhole, RefreshCw, ShieldCheck, UserRound, X } from "lucide-react";
import { AddEmailAccess } from "./add-email-access";
import { AnnualRenewalNoticeCard } from "./annual-renewal-notice";
import { PasswordAccess } from "./password-access";
import { LanguageAvailability } from "./language-availability";
import { ThemePicker } from "./theme-picker";
import { BrandMark } from "./brand-mark";
import { MemberHeader } from "./member-header";
import { UnreadCount, useUnreadReplies } from "./unread-replies";
import { SiteFooter } from "./site-footer";
import type { InventoryExportHandle, InventoryRecord } from "./inventory-export";
import { LanguageToggle, useLanguage } from "./language-provider";
import { Step10Inventory, type Step10Data } from "./step10-inventory";
const Step10Analytics = React.lazy(() => import("./step10-analytics").then(m => ({default:m.Step10Analytics})));
const Step4Workspace = React.lazy(() => import("./step4-workspace").then(m => ({default:m.Step4Workspace})));
const RecoveryLearningCenter = React.lazy(() => import("./recovery-learning-center").then(m => ({default:m.RecoveryLearningCenter})));
import { formatDisplayDate, todayIso } from "@/lib/inventory";
import { JournalCalendar } from "./journal-calendar";
import { payloadPracticeRate } from "@/lib/step10-visuals";
import { defaultReportPeriod, type ReportPeriod } from "@/lib/step10-report-period";
import { recordSiteAction } from "@/lib/site-analytics";
import { subscriptionGuidance } from "@/lib/recovery-guidance";
import { BillingTimeoutError, requestBilling } from "@/lib/billing-client";
import { annualRenewalPolicy, subscriptionManagementPath, type AnnualRenewalNotice } from "@/lib/renewal-notice-copy";
import { RenewalConsent, SubscriptionPlanPicker } from "./subscription-plans";
import { isBillingPlan, pendingDeletionBilling, renewalConsentRequired, renewalConsentVersion, type BillingPlan } from "@/lib/subscription-plans";
import { useSerenityJournal } from "./serenity";
const ReflectionJournal = React.lazy(() => import("./reflection-journal").then(m => ({default: m.ReflectionJournal})));
import { reflectionLabels, reflectionText, stepToolLabels } from "@/lib/reflection-copy";
import { isReflectionKind, stepToolSlugs, stepTools, type ReflectionKind, type StepTool } from "@/lib/reflection-journals";

const Step4Preview = React.lazy(() => import("./step4-inventory").then(m => ({default:m.Step4Inventory})));
const InventoryExport = React.lazy(() => import("./inventory-export").then(m => ({default:m.InventoryExport})));
const FlipSide = React.lazy(() => import("./flip-side").then(m => ({default:m.FlipSide})));

type AccountView = {
  trialStart: string;
  trialToday: string;
  trialLast: string;
  trialZone: string;
  draftScope: string;
  recentFirst: string | null;
  recentLast: string | null;
  alias: string;
  email: string | null;
  hasEmailLogin: boolean;
  username: string | null;
  hasPasswordLogin: boolean;
  subscriptionStatus: string;
  currentPeriodEnd: number | null;
  renewalNotice?: AnnualRenewalNotice | null;
  membershipActive: boolean;
  step10CanSave: boolean;
  freeWeekActive: boolean;
  freeWeekEndsAt: number | null;
  freeEntriesUsed: number;
  freeEntriesLimit: number;
  hasBillingProfile: boolean;
  analyticsOwner: boolean;
  managesPrograms?: boolean;
  organizationName?: string | null;
};

type MemberTool = "step10" | "step4" | "analytics" | "learning" | "flipside" | "account" | ReflectionKind;

const trialNoticeKey = "ri-trial-notice-hidden";

export function MemberDashboard() {
  const { language, t } = useLanguage();
  const translation = React.useRef(t);
  React.useLayoutEffect(() => { translation.current = t; }, [t]);
  const currentYear = Number(todayIso().slice(0, 4));
  const [account, setAccount] = React.useState<AccountView | null>(null);
  const unreadReplies = useUnreadReplies();
  const [loading, setLoading] = React.useState(true);
  const [year, setYear] = React.useState(currentYear);
  const [mode, setMode] = React.useState<"quick" | "full" | null>(null);
  const [drafts] = React.useState(() => new Map<string, Step10Data>());
  const [saving, setSaving] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState(todayIso());
  const [records, setRecords] = React.useState<InventoryRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = React.useState(true);
  const [activeType, setActiveType] = React.useState<MemberTool>("step10");
  const [step4Dirty, setStep4Dirty] = React.useState(false);
  const [reflectionDirty, setReflectionDirty] = React.useState(false);
  const lastStep = React.useRef<Exclude<StepTool, "step10">>("step1");
  const inSteps = activeType === "step4" || isReflectionKind(activeType);
  React.useEffect(() => { if (activeType === "step4" || isReflectionKind(activeType)) lastStep.current = activeType; }, [activeType]);
  const [step10Dirty, setStep10Dirty] = React.useState(false);
  const [reflectionDate, setReflectionDate] = React.useState(todayIso);
  const [analyticsVersion, setAnalyticsVersion] = React.useState(0);
  const [reportPeriod, setReportPeriod] = React.useState(() => defaultReportPeriod(todayIso()));
  const [customPeriod, setAnalyticsPeriod] = React.useState<ReportPeriod | null>(null);
  const [message, setMessage] = React.useState("");
  const openingBilling = React.useRef(false);
  const [billingBusy, setBillingBusy] = React.useState(false);
  const [billingError, setBillingError] = React.useState("");
  const billingAlert = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (billingError) billingAlert.current?.scrollIntoView({ block: "nearest" });
  }, [billingError]);
  const [promotionCode, setPromotionCode] = React.useState("");
  const [billingPlan, setBillingPlan] = React.useState<BillingPlan>("yearly");
  const [renewalConsent, setRenewalConsent] = React.useState<string | null>(null);
  const renewalChoice = language + ":" + billingPlan;
  const acceptedRenewalVersion = renewalConsent === renewalChoice ? renewalConsentVersion : undefined;
  const [upgradeOpen, setUpgradeOpen] = React.useState(false);
  // A per-device convenience only: hiding the trial bar never affects the account.
  const [trialNoticeHidden, setTrialNoticeHidden] = React.useState(() => {
    try { return typeof window !== "undefined" && window.localStorage.getItem(trialNoticeKey) === "1"; } catch { return false; }
  });
  useSerenityJournal(account && (activeType === "step10" || activeType === "step4") ? activeType : null, selectedDate);
  React.useEffect(() => {
    if (!step10Dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [step10Dirty]);

  React.useEffect(() => {
    // Capture the plan before the return-from-checkout effect clears the URL.
    const search = new URLSearchParams(window.location.search);
    const plan = search.get("plan");
    const tool = search.get("tool");
    const timer = window.setTimeout(() => {
      if (isBillingPlan(plan)) { setBillingPlan(plan); setActiveType("account"); setUpgradeOpen(true); }
      if (tool === "account") setActiveType("account");
      if (isReflectionKind(tool) || tool === "step4") setActiveType(tool);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const exportRef = React.useRef<InventoryExportHandle>(null);
  const [exportOptions, setExportOptions] = React.useState<Parameters<InventoryExportHandle["open"]>[0] | null>(null);
  const opened = React.useRef(false);
  const openExport = (options: NonNullable<typeof exportOptions>) => {
    if (exportRef.current) exportRef.current.open(options);
    else setExportOptions(options);
  };
  const attachExport = React.useCallback((handle: InventoryExportHandle | null) => {
    exportRef.current = handle;
    if (handle && exportOptions && !opened.current) {
      opened.current = true;
      handle.open(exportOptions);
    }
  }, [exportOptions]);
  const toolPanelRef = React.useRef<HTMLElement>(null);
  const activationRecordedRef = React.useRef(false);
  const inventoriesLoadId = React.useRef(0);

  const initialized = React.useRef(false);
  const loadAccount = React.useCallback(async () => {
    const response = await fetch("/api/account/me?today=" + todayIso(), { cache: "no-store" });
    if (response.status === 401) {
      setAccount(null);
      setLoading(false);
      return null;
    }
    const result = await response.json() as AccountView & { error?: string };
    if (!response.ok) throw new Error(translation.current(result.error || "Could not open your account.", "حساب باز نشد."));
    if (!initialized.current) {
      initialized.current = true;
      const day = result.membershipActive ? todayIso() : result.trialToday;
      setSelectedDate(day);
      setYear(Number(day.slice(0, 4)));
      setReportPeriod(defaultReportPeriod(day));
    }
    setAccount(result);
    setLoading(false);
    return result;
  }, []);

  React.useEffect(() => {
    if (!account?.freeWeekActive) return;
    const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: account.trialZone });
    const checkDate = () => {
      if (formatter.format(new Date()) !== account.trialToday) void loadAccount().catch(() => null);
    };
    const timer = window.setInterval(checkDate, 60_000);
    const expiry = account.freeWeekEndsAt && account.freeWeekEndsAt * 1000 - Date.now();
    const timeout = expiry && expiry > 0 && expiry < 86400000
      ? window.setTimeout(checkDate, expiry + 100) : undefined;
    window.addEventListener("focus", checkDate);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timeout);
      window.removeEventListener("focus", checkDate);
    };
  }, [account, loadAccount]);

  const loadInventories = React.useCallback(async (requestedYear: number) => {
    const loadId = ++inventoriesLoadId.current;
    setRecordsLoading(true);
    try {
      const response = await fetch(`/api/inventories?year=${requestedYear}&type=step10`, { cache: "no-store" });
      const result = await response.json() as { inventories?: InventoryRecord[]; error?: string };
      if (response.status === 401) return;
      if (!response.ok) throw new Error(translation.current(result.error || "Could not load this year.", "این سال بارگذاری نشد."));
      if (loadId === inventoriesLoadId.current) setRecords(result.inventories ?? []);
    } finally {
      if (loadId === inventoriesLoadId.current) setRecordsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let stopped = false;
    async function start() {
      try {
        const result = await loadAccount();
        if (!stopped && result) await loadInventories(year);
        else if (!stopped) setRecords([]);
      } catch (error) {
        if (!stopped) {
          setMessage(error instanceof Error ? error.message : translation.current("Please try again.", "لطفاً دوباره تلاش کنید."));
          setLoading(false);
        }
      }
    }
    void start();
    return () => { stopped = true; };
  }, [loadAccount, loadInventories, year]);

  React.useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    if (search.get("checkout") === "success") {
      const noticeTimer = window.setTimeout(() => setMessage(translation.current("Payment received. Website subscription may take a few seconds to activate.", "پرداخت دریافت شد. فعال شدن اشتراک وب‌سایت ممکن است چند ثانیه طول بکشد.")), 0);
      let attempts = 0;
      const timer = window.setInterval(async () => {
        attempts += 1;
        const refreshed = await loadAccount().catch(() => null);
        if (refreshed?.membershipActive) {
          if (!activationRecordedRef.current) {
            activationRecordedRef.current = true;
            recordSiteAction("membership_activated");
          }
          await loadInventories(year).catch(() => null);
          window.clearInterval(timer);
        } else if (attempts >= 6) {
          window.clearInterval(timer);
        }
      }, 2500);
      window.history.replaceState({}, "", "/app");
      return () => { window.clearInterval(timer); window.clearTimeout(noticeTimer); };
    }
    if (search.get("checkout") === "cancelled") {
      const noticeTimer = window.setTimeout(() => setMessage(translation.current("Checkout was canceled. Nothing was charged.", "پرداخت لغو شد. مبلغی دریافت نشد.")), 0);
      window.history.replaceState({}, "", "/app");
      return () => window.clearTimeout(noticeTimer);
    }
  }, [loadAccount, loadInventories, year]);

  function keepDraft() {
    if (activeType !== "step10" || !step10Dirty) return;
    setMessage(formatDisplayDate(selectedDate, language) + " · " + t("Unsaved changes are kept in this browser tab until you save.", "تغییرات ذخیره نشده تا هنگام ذخیره در همین برگه مرورگر می‌مانند."));
    setStep10Dirty(false);
  }

  function chooseDate(date: string) {
    if (saving || date === selectedDate) return;
    keepDraft();
    const nextYear = Number(date.slice(0, 4));
    if (nextYear !== year) {
      setRecordsLoading(true);
      setYear(nextYear);
    }
    setSelectedDate(date);
  }

  async function saveInventory(date: string, payload: Step10Data) {
    if (!account || (!account.membershipActive && !account.step10CanSave)) throw new Error(t("Your 30-day free period has ended. Subscribe to save new Step 10 entries; your saved entries remain available to read and export.", "دوره رایگان ۳۰ روزه شما پایان یافته است. برای ذخیره قدم ۱۰ جدید، اشتراک انتخاب کنید؛ نوشته‌های ذخیره‌شده برای خواندن و خروجی گرفتن در دسترس می‌مانند."));
    const request = () => fetch("/api/inventories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "step10", date, payload }),
    });
    let response: Response;
    try {
      response = await request();
    } catch {
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      try {
        response = await request();
      } catch {
        throw new Error(t("The connection was interrupted. Please try saving again.", "ارتباط قطع شد. لطفاً دوباره برای ذخیره تلاش کنید."));
      }
    }
    const result = await response.json().catch(() => ({})) as { error?: string; code?: string };
    if (result.code === "outside_trial") {
      await loadAccount().catch(() => null);
      throw new Error(t("Choose a date from signup through today.", "تاریخی از روز ثبت‌نام تا امروز انتخاب کنید."));
    }
    if (result.code === "subscription_required") {
      await loadAccount().catch(() => null);
      throw new Error(t("Your 30-day free period has ended. Subscribe to save new Step 10 entries; your saved entries remain available to read and export.", "دوره رایگان ۳۰ روزه شما پایان یافته است. برای ذخیره قدم ۱۰ جدید، اشتراک انتخاب کنید؛ نوشته‌های ذخیره‌شده برای خواندن و خروجی گرفتن در دسترس می‌مانند."));
    }
    if (!response.ok) throw new Error(translation.current(result.error || "Could not save this inventory.", "این ترازنامه ذخیره نشد."));
    const savedYear = Number(date.slice(0, 4));
    if (savedYear !== year) {
      setYear(savedYear);
    } else {
      setRecords((current) => {
        const existing = current.find((record) => record.type === "step10" && record.date === date);
        const saved: InventoryRecord = {
          id: existing?.id ?? `saved-step10-${date}`,
          type: "step10",
          date,
          payload,
          updatedAt: Math.floor(Date.now() / 1000),
        };
        return [...current.filter((record) => record.type !== "step10" || record.date !== date), saved]
          .sort((left, right) => left.date.localeCompare(right.date) || left.type.localeCompare(right.type));
      });
    }
    setSelectedDate(date);
    setAnalyticsVersion((value) => value + 1);
    await loadAccount().catch(() => null);
  }

  async function openBilling(path: "checkout" | "portal") {
    if (openingBilling.current) return;
    openingBilling.current = true;
    setBillingBusy(true);
    setBillingError("");
    setMessage("");
    try {
      const { ok, result } = await requestBilling(path, promotionCode, { plan: billingPlan, language, acceptedRenewalVersion });
      if (!ok) throw new Error(result.error === renewalConsentRequired
        ? translation.current(renewalConsentRequired, "پیش از باز کردن پرداخت، شرایط تمدید خودکار را تأیید کنید.")
        : result.error === pendingDeletionBilling
          ? translation.current(pendingDeletionBilling, "پیش از شروع اشتراک، درخواست حذف حساب خود را پس بگیرید.")
          : translation.current(result.error || "Billing is not available yet.", "پرداخت هنوز در دسترس نیست."));
      if (result.activated) {
        recordSiteAction("membership_activated");
        // Open a fresh workspace without keeping the billing button busy
        // while account and inventory requests finish.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/app");
        return;
      }
      if (!result.url) throw new Error(t("Billing is not available yet.", "پرداخت هنوز در دسترس نیست."));
      recordSiteAction("checkout_started");
      window.location.assign(result.url);
    } catch (error) {
      setBillingError(error instanceof BillingTimeoutError
        ? translation.current("This is taking longer than expected. Open your workspace to check your website subscription before trying again.", "این کار بیش از حد انتظار طول کشیده است. پیش از تلاش دوباره، فضای کاری خود را باز کنید و وضعیت اشتراک وب‌سایت را بررسی کنید.")
        : error instanceof Error ? error.message : translation.current("Please try again.", "لطفاً دوباره تلاش کنید."));
    } finally {
      openingBilling.current = false;
      setBillingBusy(false);
    }
  }

  function switchTool(next: MemberTool, date = selectedDate) {
    exportRef.current?.close();
    opened.current = false;
    setExportOptions(null);
    if (next === activeType) return true;
    if (saving) return false;
    keepDraft();
    if (next === "analytics") setAnalyticsPeriod(null);
    if (activeType === "step4" && step4Dirty && !window.confirm(t("You have unsaved Step 4 changes. Continue without saving them?", "تغییرات ذخیره‌نشده قدم چهارم دارید. بدون ذخیره ادامه می‌دهید؟"))) return false;
    if (reflectionDirty && !window.confirm(reflectionText(language, "unsaved"))) return false;
    setStep4Dirty(false);
    setReflectionDirty(false);
    if (isReflectionKind(next)) setReflectionDate(date);
    setBillingError("");
    setActiveType(next);
    return true;
  }

  function openUpgrade(event?: React.MouseEvent) {
    event?.preventDefault();
    if (!switchTool("account")) return;
    setUpgradeOpen(true);
    window.requestAnimationFrame(() => document.getElementById("upgrade-options")?.scrollIntoView({ block: "start" }));
  }

  function hideTrialNotice() {
    setTrialNoticeHidden(true);
    try { window.localStorage.setItem(trialNoticeKey, "1"); } catch { /* storage unavailable: hide for this visit only */ }
  }

  if (loading) return <main className="member-page" aria-busy="true">
    <MemberHeader canSignOut={false} />
    <div className="dashboard-shell">
      <h1>{t("Private member space", "فضای خصوصی اعضا")}</h1>
      <p role="status">{t("Opening your private space…", "در حال باز کردن فضای خصوصی شما…")}</p>
    </div>
  </main>;

  if (!account) {
    const query = isReflectionKind(activeType) ? "?tool=" + activeType + "&lang=" + language : "";
    return (
      <main className="inner-page">
        <div className="member-topbar"><BrandMark /><div className="member-header-actions"><LanguageToggle /><ThemePicker /></div></div><LanguageAvailability />
        <section className="member-locked"><div><div className="member-locked-icon"><ShieldCheck /></div><h1>{t("Your account is private", "حساب شما خصوصی است")}</h1><p>{t("Log in with a username and password, an emailed code, or a private recovery code. Anonymous members can use a private username without providing a real name or email.", "با نام کاربری و رمز عبور، کد ایمیلی یا کد بازیابی خصوصی وارد شوید. اعضای ناشناس می‌توانند بدون ارائه نام واقعی یا ایمیل از نام کاربری خصوصی استفاده کنند.")}</p><div className="hero-actions"><a className="button button-primary" href={"/recover" + query}>{t("Log in", "ورود")}</a><a className="button button-outline" href={"/join" + query}>{t("Create account", "ایجاد حساب")}</a></div></div></section>
        <SiteFooter />
      </main>
    );
  }

  const selectedStep10 = records.find((record) => record.type === "step10" && record.date === selectedDate);
  const sponsorInventory = selectedStep10 ?? records.filter((record) => record.type === "step10").at(-1);
  const locale = languageLocale(language);
  const number = new Intl.NumberFormat(locale);
  const today = account.membershipActive ? todayIso() : account.trialToday;
  const recent: ReportPeriod = {
    mode: "range", through: account.recentLast ?? today,
    from: account.recentFirst ?? new Date(Date.parse(today) - 29 * 86400000).toISOString().slice(0,10),
  };
  const analyticsPeriod = customPeriod ?? recent;
  const rates = new Map(records.map(record => [record.date, payloadPracticeRate(record.payload)]));
  const outsideTrial = !account.membershipActive && (!account.freeWeekActive || selectedDate < account.trialStart || selectedDate > account.trialToday || selectedDate > account.trialLast);
  const unsavedDraft = drafts.has("ri-step10-draft:" + account.draftScope + ":" + selectedDate);
  const allSaved = account.freeWeekActive && account.freeEntriesUsed >= account.freeEntriesLimit;
  const trialProgress = account.freeWeekActive ? <span>
    <bdi>{number.format(account.freeEntriesUsed)}/{number.format(account.freeEntriesLimit)}</bdi> {t("daily entries saved","ترازنامه روزانه ذخیره شده")} · {t("Free saving ends:", "پایان ذخیره رایگان")} <time dateTime={account.trialLast}>{formatDisplayDate(account.trialLast,language)}</time> <bdi>{account.trialZone}</bdi>
  </span> : null;
  const freeAccountNotice = <section className="free-account-notice">
    <h2>{account.freeWeekActive ? t("Your 30-day Step 10 trial is open", "دوره رایگان ۳۰ روزه قدم ۱۰ شما فعال است") : t("Your free account keeps your saved Step 10", "حساب رایگان، قدم ۱۰ ذخیره‌شده شما را نگه می‌دارد")}</h2>
    <p>{account.freeWeekActive ? t("Save up to 30 daily Step 10 entries during the first 30 days after signup. Review your own analytics and choose what to export or share. No card and no automatic charge.", "در ۳۰ روز اول پس از ثبت‌نام، تا ۳۰ ترازنامه روزانه قدم ۱۰ ذخیره کنید. تحلیل خود را مرور کنید و خروجی یا اشتراک‌گذاری را خودتان انتخاب کنید. بدون کارت یا برداشت خودکار.") : t("Read and export your saved Step 10 entries at any time. Subscribe when you want to save new days or use Step 4 and the AI guide.", "نوشته‌های قدم ۱۰ ذخیره‌شده را هر زمان بخوانید و خروجی بگیرید. برای ذخیره روزهای جدید یا استفاده از قدم ۴ و راهنمای هوش مصنوعی، اشتراک انتخاب کنید.")}</p>
    {trialProgress && <p>{trialProgress}</p>}
  </section>;

  // Every step in order. Step 10 opens its own daily tab; the others open here.
  const stepNavigation = <nav className="ri-inventory-mode ri-reflection-navigation ri-step-navigation" aria-label={reflectionText(language, "allSteps")}>
    {stepTools.map((step) => <button type="button" className="button button-outline ri-journal-step-button" key={step} aria-pressed={activeType === step} onClick={() => switchTool(step, reflectionDate)}><small>{reflectionText(language, stepToolLabels[step].label)}</small>{reflectionText(language, stepToolLabels[step].title)}</button>)}
  </nav>;

  return (
    <JournalToday.Provider value={today}>
    <main className="member-page">
      <MemberHeader />
      <div className="dashboard-shell">
        <div className="dashboard-heading">
          <div><span>{t("Private member space", "فضای خصوصی اعضا")}</span><h1>{t("Welcome", "خوش آمدید")}, {account.alias}</h1></div>
          <div className="dashboard-heading-actions">
            <FullPageLink className="button button-small button-outline" href="/app/inbox">{t("Member inbox", "صندوق پیام اعضا")}<UnreadCount count={unreadReplies} /></FullPageLink>
            {account.analyticsOwner && <FullPageLink className="button button-small button-outline" href="/app/site-analytics"><BarChart3 size={15} />{t("Website audience report", "گزارش مخاطبان وب‌سایت")}</FullPageLink>}
            {(account.analyticsOwner || account.managesPrograms) && <FullPageLink className="button button-small button-outline" href="/app/organization"><Building2 size={15} />{t("Program seats", "جایگاه‌های برنامه")}</FullPageLink>}
            <div className={`membership-status${account.membershipActive ? "" : " inactive"}`}>
              {account.membershipActive ? <ShieldCheck size={16} /> : <CircleDollarSign size={16} />}
              {!account.membershipActive ? t("Free account", "حساب رایگان")
                : account.organizationName && account.subscriptionStatus !== "active" && account.subscriptionStatus !== "trialing"
                  ? t("Membership through {program}", "اشتراک از طریق {program}").replace("{program}", account.organizationName)
                  : t("Website subscription active", "اشتراک وب‌سایت فعال")}
            </div>
          </div>
        </div>
        {message && <p className="dashboard-message" role="status">{message}</p>}
        {account.renewalNotice && <AnnualRenewalNoticeCard notice={account.renewalNotice} />}

        <div className={"dashboard-workspace no-sidebar dashboard-workspace-" + activeType}>
          <section className="member-inventory-section dashboard-inventory-column" ref={toolPanelRef} tabIndex={-1}>
          <div className="member-inventory-heading">
            <div className="member-inventory-tools">
              <div className="workspace-tabs member-workspace-tabs" role="tablist" onKeyDown={navigateTabs} aria-label={t("Choose a member tool", "انتخاب ابزار اعضا")}>
                <button className={`workspace-tab${activeType === "step10" ? " is-active" : ""}`} type="button" onClick={() => switchTool("step10")} role="tab" aria-selected={activeType === "step10"} tabIndex={activeType === "step10" ? 0 : -1}><span>{t("Step 10 Daily Inventory", "ترازنامه روزانه قدم دهم")}</span></button>
                <button className={`workspace-tab${inSteps ? " is-active" : ""}`} type="button" onClick={() => { if (!inSteps) switchTool(lastStep.current); }} role="tab" aria-selected={inSteps} tabIndex={inSteps ? 0 : -1}><span>{reflectionText(language, "allSteps")}</span></button>
                <button className={`workspace-tab${activeType === "analytics" ? " is-active" : ""}`} type="button" onClick={() => switchTool("analytics")} role="tab" aria-selected={activeType === "analytics"} tabIndex={activeType === "analytics" ? 0 : -1}><BarChart3 size={16} /><span>{t("Analytics", "تحلیل")}</span></button>
                <button className={`workspace-tab${activeType === "learning" ? " is-active" : ""}`} type="button" onClick={() => switchTool("learning")} role="tab" aria-selected={activeType === "learning"} tabIndex={activeType === "learning" ? 0 : -1}><BookOpenText size={16} /><span>{t("Learn", "یادگیری")}</span></button>
                {/* Flip Side is an English-only game, so its name is not translated. */}
                <button className={`workspace-tab${activeType === "flipside" ? " is-active" : ""}`} type="button" onClick={() => switchTool("flipside")} role="tab" aria-selected={activeType === "flipside"} tabIndex={activeType === "flipside" ? 0 : -1}><Layers size={16} /><span>Play Flip Side</span></button>
                <button className={`workspace-tab${activeType === "account" ? " is-active" : ""}`} type="button" onClick={() => switchTool("account")} role="tab" aria-selected={activeType === "account"} tabIndex={activeType === "account" ? 0 : -1}><UserRound size={16} /><span>{t("Account", "حساب")}</span></button>
              </div>
            </div>
          </div>
          {activeType === "step10" && <>
            <div className="journal-date-row">
              <JournalCalendar key={selectedDate} selected={selectedDate} today={today} rates={rates} onSelect={chooseDate} disabled={saving} />
              {trialProgress && !trialNoticeHidden && !outsideTrial && !allSaved && <div className="trial-inline">
                {trialProgress}
                <button type="button" className="notice-dismiss" onClick={hideTrialNotice} aria-label={t("Close","بستن")}><X size={16}/></button>
              </div>}
            </div>
            {(outsideTrial || allSaved) && <section className="free-account-notice trial-alert" role="status">
              <strong>{!account.freeWeekActive ? t("Your free account keeps your saved Step 10", "حساب رایگان شما نوشته‌های قدم ۱۰ را نگه می‌دارد") :
                allSaved ? t("All 30 days are saved. You can still edit them until the trial ends.", "هر ۳۰ روز ذخیره شده است. تا پایان دوره می‌توانید آن‌ها را ویرایش کنید.") :
                t("Choose a date from signup through today.", "تاریخی از روز ثبت‌نام تا امروز انتخاب کنید.")}</strong>
              {account.freeWeekActive ? <p>{formatDisplayDate(account.trialStart,language)} – {formatDisplayDate(account.trialToday,language)} · {trialProgress}</p> :
                <p>{t("Read and export your saved Step 10 entries at any time. Subscribe when you want to save new days or use Step 4 and the AI guide.", "هر زمان بخواهید نوشته‌های قدم ۱۰ را بخوانید و خروجی بگیرید. برای ذخیره روزهای تازه، قدم ۴ و راهنمای هوش مصنوعی مشترک شوید.")}</p>}
              <div className="ri-reflection-actions">
                <button className="button button-primary" type="button" onClick={openUpgrade}>{t("See optional paid plans", "دیدن طرح‌های پولی اختیاری")}</button>
                <span>{t("Available plans: $4.99/month or $25/year.", "طرح‌ها: ماهی ۴٫۹۹ یا سالی ۲۵ دلار.")}</span>
                {outsideTrial && !selectedStep10 && !unsavedDraft && account.recentLast && <>
                  <button className="button button-outline" type="button" onClick={() => chooseDate(account.recentLast!)}>{t("Open this inventory","باز کردن این ترازنامه")} · {formatDisplayDate(account.recentLast,language)}</button>
                  <button className="button button-outline" type="button" onClick={() => {
                    const last = account.recentLast!;
                    chooseDate(last);
                    setReportPeriod(defaultReportPeriod(last));
                    openExport({type:"step10",format:"archive", day:last});
                  }}>{t("Share and export","اشتراک و خروجی")}</button>
                </>}
              </div>
            </section>}
          </>}
          {exportOptions && <React.Suspense fallback={<p role="status">…</p>}><InventoryExport
            ref={attachExport}
            records={records}
            selectedDate={selectedDate}
            year={year}
            reportPeriod={activeType === "analytics" ? analyticsPeriod : reportPeriod}
            refreshKey={analyticsVersion}
          /></React.Suspense>}
          <React.Suspense fallback={<p role="status">{t("Loading inventories…","در حال بارگذاری ترازنامه‌ها…")}</p>}>
          {activeType === "step10" ? (
            recordsLoading ? <div className="loading-panel" role="status">{t("Loading inventories…", "در حال بارگذاری ترازنامه‌ها…")}</div> : outsideTrial && !selectedStep10 && !unsavedDraft ? null : <Step10Inventory
              key={selectedDate}
              drafts={drafts}
              draftScope={account.draftScope}
              readOnly={outsideTrial}
              startQuick={mode ? mode === "quick" : !account.recentLast || Boolean(selectedStep10 && !Object.keys((selectedStep10.payload as Step10Data).states ?? {}).length)}
              onModeChange={setMode}
              initialData={{ ...(selectedStep10?.payload as Step10Data | undefined), date: selectedDate }}
              onSave={async data => {
                setSaving(true);
                try { await saveInventory(selectedDate, data); setMessage(""); }
                finally { setSaving(false); }
              }}
              onDirtyChange={setStep10Dirty}
              onExport={() => openExport({ type: "step10", format: "archive" })}
              onExportChart={() => openExport({ format: "chart", day: selectedDate })}
              onExportPattern={() => openExport({ format: "pattern", day: selectedDate })}
              onOpenLearning={() => switchTool("learning")}
              onOpenMorning={account.membershipActive ? (date) => switchTool("step11", date) : undefined}
              reportPeriod={reportPeriod}
              onReportPeriodChange={setReportPeriod}
              refreshKey={analyticsVersion}
            />
          ) : activeType === "step4" ? (
            <>{stepNavigation}{account.membershipActive ? <Step4Workspace onOpenLearning={() => switchTool("learning")} onDirtyChange={setStep4Dirty} /> : <section className="dashboard-card"><LockKeyhole size={24} /><h3>{t("Step 4 is included with a paid subscription", "قدم ۴ همراه با اشتراک پولی است")}</h3><p>{t("Your free account includes 30 free days of Step 10. Choose a paid plan to save Step 4 workbooks and use the AI guide.", "حساب رایگان شامل ۳۰ روز رایگان قدم ۱۰ است. برای ذخیره دفترهای قدم ۴ و استفاده از راهنمای هوش مصنوعی، طرح پولی انتخاب کنید.")}</p><a href="#upgrade-options" className="button button-outline" onClick={openUpgrade}>{t("See optional paid plans", "مشاهده طرح‌های پولی اختیاری")}</a><details className="journal-preview"><DisclosureSummary icon={BookOpenText} expandedLabel={t("Hide Step 4 preview", "پنهان کردن پیش‌نمایش قدم ۴")}>{t("Try Step 4", "قدم چهارم را امتحان کنید")}</DisclosureSummary><p>{t("Demo mode: your changes stay on this page and disappear when it closes.", "حالت نمایشی: تغییرها فقط در این صفحه هستند و با بستن آن پاک می‌شوند.")}</p><Step4Preview demo /></details></section>}</>
          ) : isReflectionKind(activeType) ? (
            <>
              {stepNavigation}
              {account.membershipActive ? <ReflectionJournal key={activeType} kind={activeType} initialDate={reflectionDate} onDirtyChange={setReflectionDirty} /> : (
                <section className="dashboard-card">
                  <LockKeyhole size={24} aria-hidden="true" />
                  <h3>{reflectionText(language, activeType)}</h3>
                  <p>{reflectionText(language, reflectionLabels[activeType].intro)}</p>
                  <blockquote className="journal-sample"><strong>{t("Sample", "نمونه")} · {reflectionText(language, reflectionLabels[activeType].prompt)}</strong>
                    <p>{reflectionText(language, reflectionLabels[activeType].example)}</p>
                  </blockquote>
                  <p>{reflectionText(language, "paidJournals")}</p>
                  <div className="ri-reflection-actions">
                    <a href="#upgrade-options" className="button button-outline" onClick={openUpgrade}>{t("See optional paid plans", "مشاهده طرح‌های پولی اختیاری")}</a>
                    <a href={localizedPath(language, "/learn/" + stepToolSlugs[activeType])} className="text-link">{t("Read guide", "مطالعه راهنما")}</a>
                  </div>
                </section>
              )}
            </>
          ) : activeType === "flipside" ? (
            <FlipSide
              mode={account.membershipActive ? "full" : "demo"}
              storageScope={account.draftScope}
              onOpenJournal={(tool) => switchTool(tool)}
              upgrade={<a href="#upgrade-options" className="button button-primary" onClick={openUpgrade}>{t("See optional paid plans", "مشاهده طرح‌های پولی اختیاری")}</a>}
            />
          ) : activeType === "account" ? (
            <div className="account-panels">
              {!account.membershipActive && freeAccountNotice}
            <section className="dashboard-card membership-card">
              <h3>{t("Subscription", "اشتراک")}</h3>
              <p>{account.membershipActive ? t("Your inventories can be saved privately.", "ترازنامه‌های شما به‌صورت خصوصی ذخیره می‌شوند.") : t("Your free account and saved Step 10 entries stay with you. Upgrade in this same account whenever you choose.", "حساب رایگان و نوشته‌های قدم ۱۰ ذخیره‌شده با شما می‌مانند. هر زمان خواستید، در همین حساب ارتقا دهید.")}</p>
              {!account.membershipActive && <details id="upgrade-options" open={upgradeOpen} onToggle={event => setUpgradeOpen(event.currentTarget.open)}>
                <DisclosureSummary icon={CircleDollarSign} expandedLabel={t("Hide paid plans", "پنهان کردن طرح‌های پولی")}>{t("See optional paid plans", "مشاهده طرح‌های پولی اختیاری")}</DisclosureSummary>
                <p>{t("Both paid plans add ongoing Step 10 saving, Step 4 workbooks, journals for every other step, and the optional AI guide. Existing entries stay in this account.", "هر دو طرح پولی، ذخیره مداوم قدم ۱۰، دفترهای قدم ۴، دفتر برای هر یک از قدم‌های دیگر و راهنمای اختیاری هوش مصنوعی را اضافه می‌کنند. نوشته‌های موجود در همین حساب می‌مانند.")}</p>
                <SubscriptionPlanPicker value={billingPlan} onChange={(plan) => { setBillingPlan(plan); setRenewalConsent(null); }} disabled={billingBusy} />
                <div className="promotion-code-field">
                  <label htmlFor="membership-promotion-code">{t("Promotion code (optional)", "کد تخفیف (اختیاری)")}</label>
                  <input id="membership-promotion-code" className="form-input" value={promotionCode} disabled={billingBusy} onChange={event => setPromotionCode(event.target.value)} autoComplete="off" />
                </div>
                <RenewalConsent plan={billingPlan} checked={Boolean(acceptedRenewalVersion)} onChange={(checked) => setRenewalConsent(checked ? renewalChoice : null)} disabled={billingBusy} />
                <button className="button button-primary button-full" type="button" onClick={() => openBilling("checkout")} disabled={billingBusy || (!acceptedRenewalVersion && !promotionCode.trim())}>{billingBusy ? t("Opening secure checkout…", "در حال باز کردن پرداخت امن…") : t("Upgrade my account", "ارتقای حساب من")}</button>
              </details>}
              {billingError && <div ref={billingAlert}>
                <p className="form-error" role="alert">{billingError}</p>
                <p className="auth-switch"><FullPageLink href="/app">{t("Open your workspace", "فضای کاری خود را باز کنید")}</FullPageLink></p>
              </div>}
              <p className="fine-print">{subscriptionGuidance(t)}</p>
              <p>{t("Available plans: $4.99/month or $25/year.", "اشتراک‌های موجود: ماهانه ۴٫۹۹ دلار یا سالانه ۲۵ دلار.")}</p>
              <p className="fine-print">{t("View your billing period and next payment in the billing portal.", "دوره پرداخت و پرداخت بعدی خود را در پنل پرداخت ببینید.")}</p>
              <p><a className="text-link" href={`${subscriptionManagementPath}?lang=${language}`}>{annualRenewalPolicy(language).heading}</a></p>
              {account.membershipActive || account.hasBillingProfile ? (
                <button className="button button-outline button-full" type="button" onClick={() => openBilling("portal")} disabled={billingBusy}><RefreshCw size={16} />{t("Manage or cancel", "مدیریت یا لغو")}</button>
              ) : null}
              <p className="fine-print">{t("Paid subscriptions renew automatically at your selected billing interval until canceled. Stripe may retain the billing details required to process payment.", "اشتراک‌های پولی تا زمان لغو، بر اساس دوره پرداخت انتخابی شما به‌طور خودکار تمدید می‌شوند. Stripe ممکن است اطلاعات لازم برای پردازش پرداخت را نگه دارد.")}</p>
            </section>
            <AddEmailAccess email={account.email} onConnected={(email) => setAccount((current) => current ? { ...current, email, hasEmailLogin: true } : current)} />
            <PasswordAccess username={account.username} onConfigured={(username) => setAccount((current) => current ? { ...current, username, hasPasswordLogin: true } : current)} />
            <section className="dashboard-card">
              <h3>{t("Account deletion", "حذف حساب")}</h3>
              <a className="text-link" href={`/account-deletion?lang=${language}`}>{t("Request account deletion", "درخواست حذف حساب")}</a>
            </section>
            </div>
          ) : activeType === "analytics" ? (
            <Step10Analytics
              refreshKey={analyticsVersion}
              selectedDay={selectedDate}
              recentPeriod={recent}
              onOpenDate={(date) => { chooseDate(date); switchTool("step10"); }}
              onOpenStep10={() => switchTool("step10")}
              reportInventory={sponsorInventory?.payload as Step10Data | undefined}
              reportPeriod={analyticsPeriod}
              onReportPeriodChange={setAnalyticsPeriod}
              onExportChart={() => openExport({ format: "chart" })}
              onExportPattern={() => openExport({ format: "pattern" })}
              onOpenExport={() => openExport({ format: "summary" })}
            />
          ) : (
            <>
              <nav className="ri-reflection-actions ri-reflection-navigation" aria-label={reflectionText(language, "allSteps")}>
                {stepTools.map((step) => <a className="button button-outline ri-journal-step-button" key={step} href={localizedPath(language, "/learn/" + stepToolSlugs[step])}><small>{reflectionText(language, stepToolLabels[step].label)}</small>{reflectionText(language, isReflectionKind(step) ? reflectionLabels[step].guide : stepToolLabels[step].title)}</a>)}
              </nav>
              <RecoveryLearningCenter />
            </>
          )}
          </React.Suspense>
          </section>
        </div>
      </div>
      <SiteFooter hideGuidance={activeType === "analytics"} />
    </main>
    </JournalToday.Provider>
  );
}
