"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLanguage } from "./language-provider";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

type DeletionResponse = {
  signedIn?: boolean;
  request?: { id: string } | null;
  status?: "pending" | "completed";
  error?: string;
};

export function AccountDeletion() {
  const { language, t } = useLanguage();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [request, setRequest] = useState<DeletionResponse["request"]>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [status, setStatus] = useState<DeletionResponse["status"]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account/deletion", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error();
      const result = await response.json() as DeletionResponse;
      setSignedIn(Boolean(result.signedIn));
      setRequest(result.request);
    }).catch(() => {
      if (!controller.signal.aborted) setError("unavailable");
    });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent, action: "request" | "withdraw" | "check") {
    event.preventDefault();
    setBusy(true);
    setStatus(undefined);
    setError("");
    try {
      const response = await fetch("/api/account/deletion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(action === "check" ? { action, receipt: receipt.trim() } : { action, confirmed }),
      });
      const result = await response.json() as DeletionResponse;
      if (response.ok) {
        if (action === "check") setStatus(result.status);
        else {
          setRequest(result.request);
          setConfirmed(false);
        }
      } else setError(result.error || "unavailable");
    } catch {
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  }

  const pending = t("Your request is awaiting review.", "درخواست شما در انتظار بررسی است.");
  const signIn = t("Sign in again, then return to this page to request deletion.", "دوباره وارد حساب شوید، سپس برای درخواست حذف به همین صفحه برگردید.");
  const signInPath = `/recover?accountDeletion=1&lang=${language}`;

  return (
    <main className="inner-page">
      <SiteHeader />
      <article className="legal-shell">
        <h1>{t("Account deletion", "حذف حساب")}</h1>
        <div className="legal-card dashboard-card">
          <p>{t("Export any writing you want to keep. If you have a subscription, open billing to review or cancel it before closing your account.", "از نوشته‌هایی که می‌خواهید نگه دارید خروجی بگیرید. اگر اشتراک دارید، پیش از بستن حساب وضعیت آن را در پنل پرداخت بررسی یا آن را لغو کنید.")}</p>
          <p><a className="text-link" href={`/app?tool=account&lang=${language}`}>{t("Open your workspace", "فضای کاری خود را باز کنید")}</a></p>
          {signedIn === false && <p>{signIn} <a className="text-link" href={signInPath}>{t("Log in", "ورود")}</a></p>}
          {signedIn && (request ? (
            <form className="form-stack" onSubmit={(event) => submit(event, "withdraw")}>
              <p role="status">{pending}</p>
              <label className="form-field">
                <span>{t("Save this private receipt to check your request after your account closes.", "این رسید خصوصی را نگه دارید تا پس از بسته شدن حساب بتوانید وضعیت درخواست را بررسی کنید.")}</span>
                <input className="form-input" readOnly value={request.id} autoComplete="off" dir="ltr" />
              </label>
              <button type="submit" className="button button-outline" disabled={busy}>{t("Withdraw request", "پس گرفتن درخواست")}</button>
            </form>
          ) : (
            <form className="form-stack" onSubmit={(event) => submit(event, "request")}>
              <label className="confirmation-check">
                <input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                <span>{t("I request permanent deletion of my account and saved journals.", "درخواست می‌کنم حساب و نوشته‌های ذخیره‌شده من برای همیشه حذف شوند.")}</span>
              </label>
              <button type="submit" className="button button-primary" disabled={busy}>{t("Request account deletion", "درخواست حذف حساب")}</button>
            </form>
          ))}
          <section>
            <h2>{t("Check a deletion request", "بررسی درخواست حذف")}</h2>
            <form className="form-stack" onSubmit={(event) => submit(event, "check")}>
              <label className="form-field">
                <span>{t("Private receipt", "رسید خصوصی")}</span>
                <input className="form-input" required value={receipt} onChange={(event) => { setReceipt(event.target.value); setStatus(undefined); }} autoComplete="off" maxLength={36} dir="ltr" />
              </label>
              <button type="submit" className="button button-outline" disabled={busy}>{t("Check request", "بررسی درخواست")}</button>
            </form>
            {status && <p role="status">{status === "pending" ? pending : t("Your account deletion request is complete.", "درخواست حذف حساب شما انجام شد.")}</p>}
          </section>
          {error && <p className="form-error" role="alert">{error === "recent_sign_in" || error === "sign_in"
            ? <>{signIn} <a href={signInPath}>{t("Log in", "ورود")}</a></>
            : error === "receipt" ? t("Check the private receipt and try again.", "رسید خصوصی را بررسی کنید و دوباره تلاش کنید.")
              : t("Please try again.", "لطفاً دوباره تلاش کنید.")}</p>}
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
