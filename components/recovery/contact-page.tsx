"use client";

import * as React from "react";
import { contactCopy, contactMessageLimit, contactRoutes, contactSubjectLimit } from "@/lib/contact";
import { isRtlLanguage, type Language } from "@/lib/languages";
import { translateForLanguage } from "./language-provider";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

type FormStatus = "ready" | "sending" | "sent" | "invalid" | "limited" | "error";

export function ContactPage({ language }: { language: Language }) {
  const [status, setStatus] = React.useState<FormStatus>("ready");
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  const copy = contactCopy(language);
  const sending = status === "sending";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setStatus("sending");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, language }),
      });
      if (response.status === 400) {
        setStatus("invalid");
      } else if (response.status === 429) {
        setStatus("limited");
      } else if (response.ok && (await response.json() as { ok?: boolean } | null)?.ok === true) {
        form.reset();
        setStatus("sent");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  const error = status === "invalid" ? t("Check your email address and complete all fields.", "نشانی ایمیل خود را بررسی کنید و همهٔ کادرها را پر کنید.")
    : status === "limited" ? t("Please wait a minute before sending another message.", "لطفاً پیش از ارسال پیام دیگری یک دقیقه صبر کنید.")
    : status === "error" ? t("Your message could not be sent. Please try again.", "پیام شما ارسال نشد. لطفاً دوباره تلاش کنید.")
    : "";

  return (
    <div className="inner-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={contactRoutes} />
      <main className="contact-shell">
        <h1>{copy.title}</h1>
        <p>{copy.description}</p>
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
            <div className="form-field">
              <label htmlFor="contact-email">{t("Email address", "نشانی ایمیل")}</label>
              <input id="contact-email" name="email" type="email" className="form-input" autoComplete="email" dir="ltr" maxLength={254} required />
            </div>
            <div className="form-field">
              <label htmlFor="contact-subject">{t("Subject", "عنوان پیام")}</label>
              <input id="contact-subject" name="subject" className="form-input" maxLength={contactSubjectLimit} dir="auto" required />
            </div>
            <div className="form-field">
              <label htmlFor="contact-message">{t("Message", "پیام")}</label>
              <textarea id="contact-message" name="message" className="form-textarea" rows={6} maxLength={contactMessageLimit} dir="auto" required />
            </div>
            <p className="contact-note">{t("OpenAI may translate messages and replies so we can answer in your language.", "ممکن است OpenAI پیام‌ها و پاسخ‌ها را ترجمه کند تا به زبان شما پاسخ دهیم.")}</p>
            <button className="button button-primary" type="submit">
              {sending ? t("Sending…", "در حال ارسال…") : t("Send message", "ارسال پیام")}
            </button>
          </fieldset>
          {status === "sent" && <p className="form-success" role="status">{t("Your message was sent.", "پیام شما ارسال شد.")}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      </main>
      <SiteFooter language={language} />
    </div>
  );
}
