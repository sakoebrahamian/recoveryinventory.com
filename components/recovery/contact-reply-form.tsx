"use client";

import * as React from "react";
import { contactMessageLimit, isContactReplyToken } from "@/lib/contact";
import { languages, replyLanguageNames } from "@/lib/languages";

type ReplyDetails = { subject: string; language: string; languageName: string; detected: boolean };
type ReplyView = { state: "loading" | "invalid" | "error" } | { state: "sign-in"; token: string } | { state: "ready"; token: string; details: ReplyDetails };

function requestReply(body: { token: string; message?: FormDataEntryValue | null; language?: FormDataEntryValue | null }, signal?: AbortSignal) {
  return fetch("/api/contact/reply", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

async function loadReply(signal: AbortSignal): Promise<ReplyView> {
  const token = window.location.hash.slice(1);
  if (!isContactReplyToken(token)) return { state: "invalid" };

  try {
    const response = await requestReply({ token }, signal);
    if (response.status === 401 || response.status === 403) return { state: "sign-in", token };
    if (response.status === 404) return { state: "invalid" };
    if (!response.ok) return { state: "error" };
    return { state: "ready", token, details: await response.json() as ReplyDetails };
  } catch {
    return { state: "error" };
  }
}

export function ContactReplyForm() {
  const [view, setView] = React.useState<ReplyView>({ state: "loading" });
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const controller = new AbortController();
    void loadReply(controller.signal).then((result) => {
      if (!controller.signal.aborted) setView(result);
    });
    return () => controller.abort();
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.state !== "ready" || sending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setError("");
    setSent(false);

    try {
      const response = await requestReply({ token: view.token, message: fields.get("message"), language: fields.get("language") });
      const result = await response.json() as { error?: string; ok?: boolean };
      if (response.ok && result.ok) {
        form.reset();
        setSent(true);
      } else if (response.status === 401 || response.status === 403) {
        setError("Your owner session ended. Sign in again, then send your reply.");
      } else if (response.status === 404) {
        setError("This reply link has expired.");
      } else if (response.status === 429) {
        setError("Wait a minute before sending another reply.");
      } else if (response.status === 400) {
        setError("Enter a reply before sending.");
      } else if (result.error === "translation") {
        setError("The reply could not be translated. Please try again.");
      } else {
        setError("The reply could not be sent. Please try again.");
      }
    } catch {
      setError("The reply could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (view.state === "loading") return <p role="status">Checking reply link…</p>;
  if (view.state === "invalid") return <p role="alert">Open the reply link from your contact email. Reply links expire after 30 days.</p>;
  if (view.state === "error") return <p role="alert">The reply link could not be opened. Refresh the page to try again.</p>;
  if (view.state === "sign-in") return (
    <div className="contact-card form-stack">
      <p>Sign in with your verified site owner account to reply.</p>
      <a className="button button-primary" href={`/recover?contactReply=1#${view.token}`}>Sign in to reply</a>
    </div>
  );

  if (view.state !== "ready") return null;
  const { details } = view;
  return (
    <form className="contact-card form-stack" method="post" action="/api/contact/reply" onSubmit={submit} aria-busy={sending}>
      <p dir="auto"><strong>Subject</strong> {details.subject}</p>
      <fieldset className="form-stack" disabled={sending}>
        <div className="form-field">
          <label htmlFor="reply-language">Reply language</label>
          <select id="reply-language" name="language" className="form-select" defaultValue={details.language}>
            {!languages.some((language) => language === details.language) && <option value={details.language}>{details.languageName}</option>}
            {languages.map((language) => <option key={language} value={language}>{replyLanguageNames[language]}</option>)}
          </select>
          {!details.detected && <p className="contact-note">Choose the visitor’s language before sending.</p>}
        </div>
        <div className="form-field">
          <label htmlFor="contact-reply">Your reply in English</label>
          <textarea id="contact-reply" name="message" className="form-textarea" rows={6} maxLength={contactMessageLimit} required />
        </div>
        <button className="button button-primary" type="submit">{sending ? "Sending…" : "Send reply"}</button>
      </fieldset>
      {sent && <p className="form-success" role="status">Your reply was sent.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
