"use client";

import * as React from "react";
import type { Language } from "@/lib/languages";
import { organizationTypes, type OrganizationsFormCopy } from "@/lib/organizations-types";
import { organizationRequestMessage, organizationRequestSubject } from "@/lib/organizations-request";
import { recordSiteAction } from "@/lib/site-analytics";
import { translateForLanguage } from "./language-provider";

type FormStatus = "ready" | "sending" | "sent" | "invalid" | "limited" | "error";

/** Sends the request through the same contact service as /contact, so replies work the same way. */
export function OrganizationsRequestForm({ language, copy }: { language: Language; copy: OrganizationsFormCopy }) {
  const [status, setStatus] = React.useState<FormStatus>("ready");
  const t = (english: string, farsi: string) => translateForLanguage(language, english, farsi);
  const sending = status === "sending";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    const request = { name: value("organization"), type: value("type"), seats: value("seats"), message: value("message") };
    setStatus("sending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic: "info",
          replyMethod: "email",
          email: value("email"),
          subject: organizationRequestSubject(request.name),
          message: organizationRequestMessage(request),
          language,
        }),
      });
      const result = response.ok ? await response.json() as { ok?: boolean } | null : null;
      if (result?.ok) {
        recordSiteAction("contact_sent");
        form.reset();
        setStatus("sent");
      } else setStatus(response.status === 400 ? "invalid" : response.status === 429 ? "limited" : "error");
    } catch {
      setStatus("error");
    }
  }

  const error = status === "invalid" ? t("Check the required fields and try again.", "کادرهای ضروری را بررسی کنید و دوباره تلاش کنید.")
    : status === "limited" ? t("Please wait a minute before sending another message.", "لطفاً پیش از ارسال پیام دیگری یک دقیقه صبر کنید.")
    : status === "error" ? t("Your message could not be sent. Please try again.", "پیام شما ارسال نشد. لطفاً دوباره تلاش کنید.")
    : "";

  return (
    <section id="request" className="organizations-request" aria-labelledby="organizations-request-title">
      <h2 id="organizations-request-title">{copy.title}</h2>
      <p>{copy.intro}</p>
      <form className="contact-card form-stack" method="post" action="/api/contact" onSubmit={submit} aria-busy={sending}>
        <fieldset className="form-stack" disabled={sending}>
          <div className="form-field">
            <label htmlFor="organization-name">{copy.name}</label>
            <input id="organization-name" name="organization" className="form-input" autoComplete="organization" maxLength={120} dir="auto" required />
          </div>
          <div className="form-field">
            <label htmlFor="organization-type">{copy.type}</label>
            <select id="organization-type" name="type" className="form-select" defaultValue="" required>
              <option value="" disabled>{copy.chooseType}</option>
              {organizationTypes.map((type, index) => <option key={type} value={type}>{copy.types[index]}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="organization-seats">{copy.people}</label>
            <input id="organization-seats" name="seats" type="number" inputMode="numeric" className="form-input" min={1} max={10000} step={1} dir="ltr" required />
          </div>
          <div className="form-field">
            <label htmlFor="organization-email">{t("Email address", "نشانی ایمیل")}</label>
            <input id="organization-email" name="email" type="email" className="form-input" autoComplete="email" dir="ltr" maxLength={254} required />
          </div>
          <div className="form-field">
            <label htmlFor="organization-message">{copy.message}</label>
            <textarea id="organization-message" name="message" className="form-textarea" rows={4} maxLength={3000} dir="auto" />
          </div>
          <p className="contact-note">
            {t("We send your subject and message to OpenAI for translation so we can answer in your language.", "عنوان و متن پیام شما را برای ترجمه به OpenAI می‌فرستیم تا بتوانیم به زبان شما پاسخ دهیم.")}{" "}
            <a href={`/privacy?lang=${language}#support-messages`}>{t("Privacy policy", "سیاست حریم خصوصی")}</a>
          </p>
          <button className="button button-primary" type="submit">{sending ? t("Sending…", "در حال ارسال…") : copy.submit}</button>
        </fieldset>
        {status === "sent" && <p className="form-success" role="status">{copy.sent}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </section>
  );
}
