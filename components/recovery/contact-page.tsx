"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import * as React from "react";
import { contactCopy, contactMessageLimit, contactRoutes, contactSubjectLimit, isContactVisitorToken, type ContactReplyMethod } from "@/lib/contact";
import { isRtlLanguage, type Language } from "@/lib/languages";
import { organizationsLinkCopy, organizationsRoutes } from "@/lib/organizations-page";
import { translateForLanguage } from "./language-provider";
import { recordSiteAction } from "@/lib/site-analytics";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

type FormStatus = "ready" | "sending" | "sent" | "invalid" | "limited" | "sign-in" | "error";

export function ContactPage({ language }: { language: Language }) {
  const [status, setStatus] = React.useState<FormStatus>("ready");
  const [method, setMethod] = React.useState<ContactReplyMethod | null>(null);
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  const copy = contactCopy(language);
  const sending = status === "sending";

  React.useEffect(() => {
    const controller = new AbortController();
    fetch("/api/contact", { signal: controller.signal })
      .then(async (response) => response.ok ? await response.json() as { signedIn?: boolean } : null)
      .then((value) => { if (!controller.signal.aborted) setMethod(value?.signedIn ? "member" : "email"); })
      .catch(() => { if (!controller.signal.aborted) setMethod("email"); });
    return () => controller.abort();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !method) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setStatus("sending");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, language, replyMethod: method }),
      });
      if (response.status === 400) {
        setStatus("invalid");
      } else if (response.status === 429) {
        setStatus("limited");
      } else if (response.status === 401) {
        setMethod("email");
        setStatus("sign-in");
      } else if (response.ok) {
        const result = await response.json() as { ok?: boolean; visitorToken?: string } | null;
        if (!result?.ok) {
          setStatus("error");
          return;
        }
        recordSiteAction("contact_sent");
        if (method === "anonymous") {
          if (result.visitorToken && isContactVisitorToken(result.visitorToken)) {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Keep the private token in the URL fragment on navigation.
            window.location.assign(`/contact/updates?lang=${language}#${result.visitorToken}`);
          } else {
            setStatus("error");
          }
        } else {
          form.reset();
          setStatus("sent");
        }
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  const error = status === "invalid" ? t("Check the required fields and try again.", "کادرهای ضروری را بررسی کنید و دوباره تلاش کنید.")
    : status === "limited" ? t("Please wait a minute before sending another message.", "لطفاً پیش از ارسال پیام دیگری یک دقیقه صبر کنید.")
    : status === "sign-in" ? t("Sign in again to use your member inbox, or send as a visitor.", "برای استفاده از صندوق اعضا دوباره وارد شوید، یا به‌عنوان بازدیدکننده پیام بفرستید.")
    : status === "error" ? t("Your message could not be sent. Please try again.", "پیام شما ارسال نشد. لطفاً دوباره تلاش کنید.")
    : "";

  return (
    <div className="inner-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={contactRoutes} />
      <main className="contact-shell">
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
        <p>{organizationsLinkCopy[language].teaser} <a className="organizations-inline-link" href={organizationsRoutes[language]}>{organizationsLinkCopy[language].link}</a></p>
        <form className="contact-card form-stack" method="post" action="/api/contact" onSubmit={submit} aria-busy={sending}>
          <fieldset className="form-stack" disabled={sending}>
            <div className="form-field">
              <label htmlFor="contact-topic">{t("Topic", "موضوع تماس")}</label>
              <select id="contact-topic" name="topic" className="form-select" defaultValue="" required>
                <option value="" disabled>{t("Choose a topic", "یک موضوع انتخاب کنید")}</option>
                <option value="info">{t("General Information", "اطلاعات عمومی")}</option>
                <option value="support">{t("Support", "پشتیبانی")}</option>
              </select>
            </div>
            {method === "member" && <p className="contact-note">{t("Your reply will appear in your member inbox. When it arrives, you will see a notice after you sign in, and we email a short notice if your account has a verified email address.", "پاسخ در صندوق پیام اعضای شما نمایش داده می‌شود. وقتی پاسخ برسد، پس از ورود به حساب اعلانی می‌بینید و اگر حساب شما ایمیل تأییدشده داشته باشد، یک اطلاع‌رسانی کوتاه نیز برایتان ایمیل می‌کنیم.")}</p>}
            {(method === "email" || method === "anonymous") && <div className="form-field">
              <label htmlFor="contact-reply-method">{t("How should we reply?", "چطور به شما پاسخ دهیم؟")}</label>
              <select id="contact-reply-method" className="form-select" value={method} onChange={(event) => setMethod(event.target.value === "anonymous" ? "anonymous" : "email")}>
                <option value="email">{t("By email", "از طریق ایمیل")}</option>
                <option value="anonymous">{t("Anonymously with a private link", "ناشناس با یک پیوند خصوصی")}</option>
              </select>
              {method === "anonymous" && <p className="contact-note">{t("You’ll get a private link to check for replies.", "یک پیوند خصوصی برای بررسی پاسخ‌ها دریافت می‌کنید.")}</p>}
            </div>}
            {method === "email" && <div className="form-field">
              <label htmlFor="contact-email">{t("Email address", "نشانی ایمیل")}</label>
              <input id="contact-email" name="email" type="email" className="form-input" autoComplete="email" dir="ltr" maxLength={254} required />
            </div>}
            <div className="form-field">
              <label htmlFor="contact-subject">{t("Subject", "عنوان پیام")}</label>
              <input id="contact-subject" name="subject" className="form-input" maxLength={contactSubjectLimit} dir="auto" required />
            </div>
            <div className="form-field">
              <label htmlFor="contact-message">{t("Message", "پیام")}</label>
              <textarea id="contact-message" name="message" className="form-textarea" rows={6} maxLength={contactMessageLimit} dir="auto" required />
            </div>
            <p className="contact-note">
              {t("We send your subject and message to OpenAI for translation so we can answer in your language.", "عنوان و متن پیام شما را برای ترجمه به OpenAI می‌فرستیم تا بتوانیم به زبان شما پاسخ دهیم.")}{" "}
              <a href={`/privacy?lang=${language}#support-messages`}>{t("Privacy policy", "سیاست حریم خصوصی")}</a>
            </p>
            <button className="button button-primary" type="submit" disabled={!method}>
              {sending ? t("Sending…", "در حال ارسال…") : t("Send message", "ارسال پیام")}
            </button>
          </fieldset>
          {status === "sent" && <p className="form-success" role="status">
            {t("Your message was sent.", "پیام شما ارسال شد.")}
            {method === "member" && <> <a href="/app/inbox">{t("Open your inbox", "صندوق پیام خود را باز کنید")}</a></>}
          </p>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      </main>
      <SiteFooter language={language} />
    </div>
  );
}
