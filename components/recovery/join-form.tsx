"use client";

import { DisclosureSummary } from "./disclosure-summary";
import { useAccountFeedback, verificationDigits } from "./account-form-feedback";
import { navigateTabs } from "./tab-keys";
import * as React from "react";
import { ArrowLeft, CheckCircle2, Copy, Download, Eye, EyeOff, KeyRound, Mail, ShieldCheck, UserRound } from "lucide-react";
import { trialRule } from "@/lib/trial-copy";
import { useLanguage } from "./language-provider";
import { translatePasswordError } from "./password-error";
import { recordSiteAction } from "@/lib/site-analytics";
import { BillingTimeoutError, requestBilling } from "@/lib/billing-client";
import { RenewalConsent, SubscriptionPlanPicker } from "./subscription-plans";
import { isBillingPlan, pendingDeletionBilling, renewalConsentRequired, renewalConsentVersion, type BillingPlan } from "@/lib/subscription-plans";
import { isReflectionKind, type ReflectionKind } from "@/lib/reflection-journals";
import { signupAdultRequired, signupTermsRequired, signupTermsVersion } from "@/lib/signup-terms";
import type { Language } from "@/lib/languages";
import { adminInvitePath, normalizeAdminInvite, normalizeJoinCode, programJoinPath } from "@/lib/program-codes";

type JoinMethod = "anonymous" | "email";

export function JoinForm() {
  const { language, t } = useLanguage();
  const [method, setMethod] = React.useState<JoinMethod>("anonymous");
  const [alias, setAlias] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [passwordConfirmation, setPasswordConfirmation] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [recoveryCode, setRecoveryCode] = React.useState("");
  const [saved, setSaved] = React.useState(false);
  const [challengeId, setChallengeId] = React.useState("");
  const [maskedEmail, setMaskedEmail] = React.useState("");
  const [emailCode, setEmailCode] = React.useState("");
  const [emailVerified, setEmailVerified] = React.useState(false);
  const [termsAcceptedLanguage, setTermsAcceptedLanguage] = React.useState<Language | null>(null);
  const [ageConfirmed, setAgeConfirmed] = React.useState(false);
  const { message, success, clearMessage, showError, showSuccess } = useAccountFeedback();
  const [promotionCode, setPromotionCode] = React.useState("");
  const openingCheckout = React.useRef(false);
  const [billingError, setBillingError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [subscribe, setSubscribe] = React.useState(false);
  const [billingPlan, setBillingPlan] = React.useState<BillingPlan>("yearly");
  const [renewalConsent, setRenewalConsent] = React.useState<string | null>(null);
  const [journal, setJournal] = React.useState<ReflectionKind | null>(null);
  const journalQuery = journal ? "tool=" + journal + "&lang=" + language : "";
  const [programCode, setProgramCode] = React.useState<string | null>(null);
  const [adminInvite, setAdminInvite] = React.useState<string | null>(null);
  const workspacePath = adminInvite ? adminInvitePath(adminInvite, language) : programCode ? programJoinPath(programCode, language) : journalQuery ? "/app?" + journalQuery : "/app";
  const acceptedTermsVersion = termsAcceptedLanguage === language ? signupTermsVersion : undefined;
  const renewalChoice = language + ":" + billingPlan;
  const acceptedRenewalVersion = renewalConsent === renewalChoice ? renewalConsentVersion : undefined;

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const search = new URLSearchParams(window.location.search);
      const plan = search.get("plan");
      const tool = search.get("tool");
      if (isBillingPlan(plan)) { setBillingPlan(plan); setSubscribe(true); }
      if (isReflectionKind(tool)) setJournal(tool);
      setProgramCode(normalizeJoinCode(search.get("program")));
      setAdminInvite(normalizeAdminInvite(search.get("admin")));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function chooseMethod(next: JoinMethod) {
    setMethod(next);
    clearMessage();
    setChallengeId("");
    setEmailCode("");
    setTermsAcceptedLanguage(null);
    setAgeConfirmed(false);
  }

  function signupError(error: string | undefined, fallback: string) {
    if (error === signupAdultRequired) return t(signupAdultRequired, "برای ایجاد حساب تأیید کنید که ۱۸ سال یا بیشتر دارید.");
    if (error === signupTermsRequired) return t(signupTermsRequired, "پیش از ایجاد حساب، شرایط استفاده فعلی را بخوانید و بپذیرید.");
    return fallback;
  }

  async function createAnonymousAccount(event: React.FormEvent) {
    event.preventDefault();
    if (password !== passwordConfirmation) {
      showError(t("The passwords do not match.", "رمزهای عبور یکسان نیستند."));
      return;
    }
    setBusy(true);
    clearMessage();
    try {
      const response = await fetch("/api/account/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ alias: alias.trim() || t("Member","عضو"), username, password, language, acceptedTermsVersion, ageConfirmed, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const result = await response.json() as { recoveryCode?: string; error?: string };
      if (!response.ok || !result.recoveryCode) {
        throw new Error(signupError(result.error, translatePasswordError(t, result.error, "Could not create the account.", "حساب ایجاد نشد.")));
      }
      recordSiteAction("account_created");
      setRecoveryCode(result.recoveryCode);
    } catch (error) {
      showError(error instanceof Error ? error.message : t("Please try again.", "لطفاً دوباره تلاش کنید."));
    } finally {
      setBusy(false);
    }
  }

  async function startEmailSignup(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    clearMessage();
    try {
      const response = await fetch("/api/account/email/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ purpose: "signup", alias, email, language, ageConfirmed }),
      });
      const result = await response.json() as { challengeId?: string; maskedEmail?: string; error?: string };
      if (!response.ok || !result.challengeId) throw new Error(signupError(result.error, t(result.error || "The verification email could not be sent.", "ایمیل تأیید ارسال نشد.")));
      setChallengeId(result.challengeId);
      setMaskedEmail(result.maskedEmail || email);
      showSuccess(t("We sent a six-digit code to your email.", "یک کد شش‌رقمی به ایمیل شما فرستادیم."));
    } catch (error) {
      showError(error instanceof Error ? error.message : t("Please try again.", "لطفاً دوباره تلاش کنید."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmailSignup(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    clearMessage();
    try {
      const response = await fetch("/api/account/email/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ challengeId, code: emailCode, language, acceptedTermsVersion, ageConfirmed, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(signupError(result.error, t(result.error || "That code was not recognized.", "این کد شناخته نشد.")));
      recordSiteAction("account_created");
      setEmailVerified(true);
      showSuccess(t("Your email account is ready.", "حساب ایمیلی شما آماده است."));
    } catch (error) {
      showError(error instanceof Error ? error.message : t("Please try again.", "لطفاً دوباره تلاش کنید."));
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    await navigator.clipboard.writeText(recoveryCode);
    showSuccess(t("Recovery code copied.", "کد بازیابی کپی شد."));
  }

  function downloadCode() {
    const content = `${t("Recovery Inventory account recovery code", "کد بازیابی حساب Recovery Inventory")}\n\n${recoveryCode}\n\n${t("Keep this private. Recovery Inventory cannot replace a lost code.", "این کد را خصوصی نگه دارید. Recovery Inventory نمی‌تواند کد گمشده را جایگزین کند.")}\n`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "recovery-inventory-code.txt";
    link.click();
    URL.revokeObjectURL(url);
    showSuccess(t("Recovery code downloaded.", "کد بازیابی دانلود شد."));
  }

  async function beginCheckout() {
    if (openingCheckout.current) return;
    openingCheckout.current = true;
    setBusy(true);
    setBillingError("");
    try {
      const { ok, result } = await requestBilling("checkout", promotionCode, { plan: billingPlan, language, acceptedRenewalVersion });
      if (!ok) throw new Error(result.error === renewalConsentRequired
        ? t(renewalConsentRequired, "پیش از باز کردن پرداخت، شرایط تمدید خودکار را تأیید کنید.")
        : result.error === pendingDeletionBilling
          ? t(pendingDeletionBilling, "پیش از شروع اشتراک، درخواست حذف حساب خود را پس بگیرید.")
          : t(result.error || "Checkout is not available yet.", "پرداخت هنوز در دسترس نیست."));
      if (result.activated) {
        recordSiteAction("membership_activated");
        // Native navigation avoids the production Vinext client-router interception error.
        window.location.assign(workspacePath);
        return;
      }
      if (!result.url) throw new Error(t("Checkout is not available yet.", "پرداخت هنوز در دسترس نیست."));
      recordSiteAction("checkout_started");
      window.location.assign(result.url);
    } catch (error) {
      setBillingError(error instanceof BillingTimeoutError
        ? t("This is taking longer than expected. Open your workspace to check your website subscription before trying again.", "این کار بیش از حد انتظار طول کشیده است. پیش از تلاش دوباره، فضای کاری خود را باز کنید و وضعیت اشتراک وب‌سایت را بررسی کنید.")
        : error instanceof Error ? error.message : t("Please try again.", "لطفاً دوباره تلاش کنید."));
    } finally {
      openingCheckout.current = false;
      setBusy(false);
    }
  }

  function activationControls(disabled = false) {
    return (
      <>
        <button className="button button-primary button-full" type="button" disabled={disabled || busy} onClick={() => window.location.assign(workspacePath)}>{adminInvite ? t("Continue to your program", "ادامه به برنامه شما") : programCode ? t("Continue to join your program", "ادامه برای پیوستن به برنامه") : t("Open my free Step 10 journal", "باز کردن دفتر رایگان قدم ۱۰ من")}</button>
        <p className="fine-print">{t("No card needed. Save up to 30 daily Step 10 entries in your first 30 days, then keep read and export access. Subscribe whenever you choose.", "نیازی به کارت نیست. در ۳۰ روز اول تا ۳۰ ترازنامه روزانه قدم ۱۰ ذخیره کنید و پس از آن دسترسی خواندن و خروجی گرفتن را نگه دارید. هر زمان خواستید اشتراک بگیرید.")}</p>
        {!programCode && !adminInvite && <details className="join-optional-subscription" open={subscribe} onToggle={event=>setSubscribe(event.currentTarget.open)}><DisclosureSummary>{t("Or choose a paid subscription", "یا اشتراک پولی انتخاب کنید")}</DisclosureSummary>
        <SubscriptionPlanPicker value={billingPlan} onChange={(plan) => { setBillingPlan(plan); setRenewalConsent(null); }} disabled={busy} />
        <div className="promotion-code-field join-promotion-code">
          <label htmlFor="join-promotion-code">{t("Promotion code (optional)", "کد تخفیف (اختیاری)")}</label>
          <input id="join-promotion-code" className="form-input" value={promotionCode} disabled={busy} onChange={(event) => setPromotionCode(event.target.value)} autoComplete="off" placeholder={t("Enter code", "کد را وارد کنید")} />
          <p>{t("Enter a 100%-off forever code here to activate without payment or billing details. Other discounts open secure Stripe checkout for the remaining balance.", "برای فعال‌سازی بدون پرداخت یا اطلاعات صورتحساب، کد تخفیف دائمی ۱۰۰٪ را اینجا وارد کنید. تخفیف‌های دیگر برای پرداخت مبلغ باقی‌مانده، پرداخت امن Stripe را باز می‌کنند.")}</p>
        </div>
        <RenewalConsent plan={billingPlan} checked={Boolean(acceptedRenewalVersion)} onChange={(checked) => setRenewalConsent(checked ? renewalChoice : null)} disabled={disabled || busy} />
        {billingError && <p className="form-error" role="alert">{billingError}</p>}
        <button className="button button-outline button-full" type="button" onClick={beginCheckout} disabled={disabled || busy || (!acceptedRenewalVersion && !promotionCode.trim())}><ShieldCheck size={18} />{busy ? (promotionCode.trim() ? t("Applying code…", "در حال اعمال کد…") : t("Opening secure checkout…", "در حال باز کردن پرداخت امن…")) : t("Activate website subscription", "فعال‌سازی اشتراک وب‌سایت")}</button>
        </details>}
        {!disabled && <p className="auth-switch"><a href={workspacePath}>{t("Open your workspace", "فضای کاری خود را باز کنید")}</a></p>}
      </>
    );
  }

  const accountCreated = Boolean(recoveryCode || emailVerified);
  const privacyLink = <a className="text-link" href={`/privacy?lang=${language}`} target="_blank" rel="noopener">{t("Privacy policy", "سیاست حریم خصوصی")}</a>;
  const ageConfirmation = (
    <label className="confirmation-check">
      <input type="checkbox" required checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} />
      <span>{t("I am 18 or older.", "۱۸ سال یا بیشتر دارم.")}</span>
    </label>
  );
  const termsConfirmation = (
    <div className="signup-terms">
      {ageConfirmation}
      <label className="confirmation-check">
        <input type="checkbox" required checked={Boolean(acceptedTermsVersion)} onChange={(event) => setTermsAcceptedLanguage(event.target.checked ? language : null)} />
        <span>{t("I agree to the Terms of Use.", "شرایط استفاده را می‌پذیرم.")}</span>
      </label>
      <p className="field-help">
        <a className="text-link" href={`/terms?lang=${language}`} target="_blank" rel="noopener">{t("Terms of use", "شرایط استفاده")}</a>
        {privacyLink}
      </p>
    </div>
  );

  return (
    <div className="account-card dashboard-card">
      {subscribe && <p className="plan-intent"><strong>{t("Subscribe","اشتراک بگیرید")} · {billingPlan === "yearly" ? "$25 " + t("per year","در سال") : "$4.99 " + t("per month","در ماه")}</strong> · {t("Create account","ایجاد حساب")} → {t("Subscription","اشتراک")}</p>}
      <p className="free-signup-note">{t("Create a free account. No card and no automatic subscription.", "حساب رایگان بسازید. بدون کارت و بدون اشتراک خودکار.")}</p>
      {!accountCreated && (
        <>
          <div className="account-card-header">
            <h2>{t("Choose how to create your account", "روش ایجاد حساب را انتخاب کنید")}</h2>
          </div>
          <div className="method-picker-frame">
          <div className="account-method-picker" role="tablist" onKeyDown={navigateTabs} aria-label={t("Account type", "نوع حساب")}>
            <button type="button" role="tab" aria-selected={method === "anonymous"} tabIndex={method === "anonymous" ? 0 : -1} className={method === "anonymous" ? "is-active" : ""} onClick={() => chooseMethod("anonymous")}>
              <KeyRound size={20} /><span><strong>{t("Anonymous account", "حساب ناشناس")}</strong><small>{t("Username + password + recovery code", "نام کاربری، رمز عبور و کد بازیابی")}</small></span>
            </button>
            <button type="button" role="tab" aria-selected={method === "email"} tabIndex={method === "email" ? 0 : -1} className={method === "email" ? "is-active" : ""} onClick={() => chooseMethod("email")}>
              <Mail size={20} /><span><strong>{t("Email account", "حساب ایمیلی")}</strong><small>{t("Email verification codes", "کدهای تأیید ایمیلی")}</small></span>
            </button>
          </div>
          </div>
        </>
      )}

      {!accountCreated && method === "anonymous" && (
        <>
          <form className="form-stack" onSubmit={createAnonymousAccount}>
            <div className="form-field">
              <label htmlFor="anonymous-username">{t("Choose a username", "یک نام کاربری انتخاب کنید")}</label>
              <input id="anonymous-username" className="form-input" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={t("Example: quiet.river", "مثال: quiet.river")} required dir="ltr" />
              <p className="field-help">{t("Use 3 to 32 characters. Letters, numbers, spaces, symbols, and emoji can be anywhere. This does not need to be your real name.", "از ۳ تا ۳۲ نویسه استفاده کنید. حروف، اعداد، فاصله، نمادها و ایموجی می‌توانند در هر جای نام باشند. لازم نیست نام واقعی شما باشد.")}</p>
            </div>
            <details className="optional-alias"><DisclosureSummary icon={UserRound}>{t("Choose a private alias","انتخاب نام مستعار خصوصی")} · {t("Optional","اختیاری")}</DisclosureSummary>
            <div className="form-field">
              <label htmlFor="anonymous-alias">{t("Choose a private alias", "یک نام مستعار خصوصی انتخاب کنید")}</label>
              <input id="anonymous-alias" className="form-input" value={alias} onChange={(event) => setAlias(event.target.value)} minLength={2} maxLength={40} autoComplete="off" placeholder={t("Example: Quiet River", "مثال: رود آرام")} />
            </div>
            </details>
            <div className="form-field">
              <label htmlFor="anonymous-password">{t("Create a password", "یک رمز عبور بسازید")}</label>
              <div className="password-input-wrap">
                <input id="anonymous-password" className="form-input" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required />
                <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? t("Hide password", "پنهان کردن رمز عبور") : t("Show password", "نمایش رمز عبور")}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
              <p className="field-help">{t("Use 10 to 128 characters. Letters, numbers, symbols, and spaces are allowed in any position.", "از ۱۰ تا ۱۲۸ نویسه استفاده کنید. حروف، اعداد، نمادها و فاصله در هر جای رمز مجازند.")}</p>
            </div>
            <div className="form-field">
              <label htmlFor="anonymous-password-confirmation">{t("Confirm password", "تکرار رمز عبور")}</label>
              <input id="anonymous-password-confirmation" className="form-input" type={showPassword ? "text" : "password"} value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} autoComplete="new-password" required />
            </div>
            {termsConfirmation}
            {message && <p className="form-error" role="alert">{message}</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              <KeyRound size={18} />{busy ? t("Creating…", "در حال ایجاد…") : t("Create anonymous account", "ایجاد حساب ناشناس")}
            </button>
          </form>
          <p className="fine-print">{t("No real name or email is required. You will still receive a recovery code and must copy or download it as a private backup key.", "نام واقعی یا ایمیل لازم نیست. با این حال یک کد بازیابی دریافت می‌کنید و باید آن را به‌عنوان کلید پشتیبان خصوصی کپی یا دانلود کنید.")}</p>
        </>
      )}

      {!accountCreated && method === "email" && !challengeId && (
        <>
          <form className="form-stack" onSubmit={startEmailSignup}>
            <div className="form-field">
              <label htmlFor="email-name">{t("Your name or display name", "نام یا نام نمایشی شما")}</label>
              <div className="input-with-icon"><UserRound size={17} /><input id="email-name" className="form-input" value={alias} onChange={(event) => setAlias(event.target.value)} minLength={2} maxLength={40} autoComplete="name" required /></div>
            </div>
            <div className="form-field">
              <label htmlFor="join-email">{t("Email address", "آدرس ایمیل")}</label>
              <div className="input-with-icon"><Mail size={17} /><input id="join-email" className="form-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
            </div>
            <div className="signup-terms">
              {ageConfirmation}
              <p className="field-help">{privacyLink}</p>
            </div>
            {message && <p className="form-error" role="alert">{message}</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              <Mail size={18} />{busy ? t("Sending…", "در حال ارسال…") : t("Send verification code", "ارسال کد تأیید")}
            </button>
          </form>
          <p className="fine-print">{t("No password is needed. We will email a short-lived code whenever you sign in.", "نیازی به رمز عبور نیست. هر بار ورود، یک کد کوتاه‌مدت برایتان ایمیل می‌کنیم.")}</p>
        </>
      )}

      {!accountCreated && method === "email" && challengeId && (
        <>
          <div className="account-card-header">
            <h2>{t("Check your email", "ایمیل خود را بررسی کنید")}</h2>
            <p>{t("Enter the code sent to this address:", "کد ارسال‌شده به این نشانی را وارد کنید:")} <span dir="ltr">{maskedEmail}</span></p>
          </div>
          <form className="form-stack" onSubmit={verifyEmailSignup}>
            <div className="form-field">
              <label htmlFor="join-email-code">{t("Six-digit verification code", "کد تأیید شش‌رقمی")}</label>
              <input id="join-email-code" className="form-input email-code-input" value={emailCode} onChange={(event) => setEmailCode(verificationDigits(event.target.value))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required dir="ltr" />
            </div>
            {termsConfirmation}
            {message && <p className={success ? "form-success" : "form-error"} role={success ? "status" : "alert"}>{message}</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy || emailCode.length !== 6}>
              <ShieldCheck size={18} />{busy ? t("Verifying…", "در حال تأیید…") : t("Verify and create account", "تأیید و ایجاد حساب")}
            </button>
            <button className="text-button" type="button" onClick={() => chooseMethod("email")}><ArrowLeft size={15} />{t("Use a different email", "استفاده از ایمیل دیگر")}</button>
          </form>
        </>
      )}

      {recoveryCode && (
        <>
          <div className="account-card-header">
            <h2>{t("Save this code now", "همین حالا این کد را ذخیره کنید")}</h2>
            <p>{t("Your username and password are your everyday login. This recovery code is your independent backup key, so copy or download it before continuing.", "نام کاربری و رمز عبور برای ورود روزانه هستند. این کد بازیابی کلید پشتیبان مستقل شماست، پس پیش از ادامه آن را کپی یا دانلود کنید.")}</p>
          </div>
          <div className="recovery-code-box">
            <span>{t("Your private recovery code", "کد بازیابی خصوصی شما")}</span>
            <p className="recovery-code" dir="ltr">{recoveryCode}</p>
            <div className="recovery-actions">
              <button className="button button-small button-outline" type="button" onClick={copyCode}><Copy size={15} />{t("Copy", "کپی")}</button>
              <button className="button button-small button-outline" type="button" onClick={downloadCode}><Download size={15} />{t("Download", "دانلود")}</button>
            </div>
          </div>
          <label className="confirmation-check"><input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} /><span>{t("I copied or downloaded my recovery code and stored it privately.", "کد بازیابی خود را کپی یا دانلود کردم و در جایی خصوصی نگه داشتم.")}</span></label>
          {message && <p className={success ? "form-success" : "form-error"} role={success ? "status" : "alert"}>{message}</p>}
          {activationControls(!saved)}
          <p className="fine-print"><ShieldCheck size={14} /> {t("You can add an email later without losing your inventories or website subscription.", "بعداً می‌توانید بدون از دست دادن ترازنامه‌ها یا اشتراک وب‌سایت، ایمیل اضافه کنید.")}</p>
        </>
      )}

      {emailVerified && (
        <>
          <div className="account-card-header success-heading">
            <CheckCircle2 size={30} />
            <h2>{t("Your email account is ready", "حساب ایمیلی شما آماده است")}</h2>
            <p>{t("Your verified email will be used for secure sign-in codes and account recovery.", "ایمیل تأییدشده شما برای کدهای ورود امن و بازیابی حساب استفاده می‌شود.")}</p>
          </div>
          {message && <p className="form-success">{message}</p>}
          {activationControls()}
        </>
      )}

      {!accountCreated && <p className="fine-print">{trialRule(t)}</p>}
      {!accountCreated && <p className="auth-switch">{t("Already have an account?", "از قبل حساب دارید؟")} <a href={adminInvite ? "/recover?admin="+adminInvite+"&lang="+language : programCode ? "/recover?program="+programCode+"&lang="+language : subscribe ? "/recover?plan="+billingPlan+"&lang="+language : journalQuery ? "/recover?" + journalQuery : "/recover"}>{t("Log in", "ورود")}</a></p>}
    </div>
  );
}
