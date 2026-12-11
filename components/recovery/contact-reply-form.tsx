"use client";

import { DisclosureSummary } from "./disclosure-summary";
import * as React from "react";
import { contactMessageLimit, isContactReplyToken, type ContactReplyMethod, type ContactTranslation } from "@/lib/contact";
import { languages, replyLanguageNames } from "@/lib/languages";

type ReplyDetails = {
  subject: string;
  email: string | null;
  recipient: string;
  replyMethod: ContactReplyMethod;
  original: string | null;
  translation: ContactTranslation | null;
  language: string;
  languageName: string;
  detected: boolean;
  replies: string[];
};
type ReplyView = { state: "loading" | "invalid" | "error" } | { state: "sign-in"; token: string } | { state: "ready"; token: string; details: ReplyDetails };

function requestReply(body: { token: string } & Record<string, string | boolean | FormDataEntryValue | null>, signal?: AbortSignal) {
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
  const [workingOnOriginal, setWorkingOnOriginal] = React.useState(false);
  const [originalError, setOriginalError] = React.useState("");
  const [replyLanguage, setReplyLanguage] = React.useState<string | null>(null);

  React.useEffect(() => {
    let controller = new AbortController();
    function load() {
      const { signal } = controller;
      void loadReply(signal).then((result) => { if (!signal.aborted) setView(result); });
    }
    function changeLink() {
      controller.abort();
      controller = new AbortController();
      setView({ state: "loading" });
      setSent(false);
      setError("");
      setOriginalError("");
      setReplyLanguage(null);
      load();
    }
    load();
    window.addEventListener("hashchange", changeLink);
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", changeLink);
    };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.state !== "ready" || sending || workingOnOriginal) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setError("");
    setSent(false);

    try {
      const response = await requestReply({ token: view.token, message: fields.get("message"), language: fields.get("language") });
      const result = await response.json() as { error?: string; ok?: boolean; reply?: string };
      if (response.ok && result.ok) {
        form.reset();
        setSent(true);
        if (result.reply) {
          const { reply } = result;
          setView((current) => current.state === "ready" && current.token === view.token
            ? { ...current, details: { ...current.details, replies: [...current.details.replies, reply] } }
            : current);
        }
      } else if (response.status === 401 || response.status === 403) {
        setError("Your owner session ended. Sign in again, then send your reply.");
      } else if (response.status === 404) {
        setError("This reply link has expired.");
      } else if (response.status === 429) {
        setError("Wait a minute before sending another reply.");
      } else if (response.status === 400) {
        setError("Enter a reply before sending.");
      } else if (result.error === "translation") {
        setError("The reply could not be translated. Your draft is still here. Please try again.");
      } else {
        setError("The reply could not be sent. Please try again.");
      }
    } catch {
      setError("The reply could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function updateOriginal(update: { restoreOriginal: string } | { translateOriginal: true }) {
    if (view.state !== "ready" || workingOnOriginal || sending) return;
    setOriginalError("");
    setWorkingOnOriginal(true);
    try {
      const response = await requestReply({ token: view.token, ...update });
      if (!response.ok) {
        setOriginalError("The message could not be updated. Please try again.");
        return;
      }
      const details = await response.json() as ReplyDetails;
      setView((current) => current.state === "ready" && current.token === view.token ? { ...current, details } : current);
    } catch {
      setOriginalError("The message could not be updated. Please try again.");
    } finally {
      setWorkingOnOriginal(false);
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
  const destination = details.replyMethod === "member" ? "Member inbox" : details.replyMethod === "anonymous" ? "Private reply link" : details.email;
  return (
    <div className="contact-conversation">
      <article className="contact-card form-stack" aria-labelledby="contact-original-subject">
        <header className="contact-message-header">
          <h2 id="contact-original-subject" dir="auto">{details.subject}</h2>
          <dl className="contact-message-meta">
            <dt>From</dt><dd dir="ltr">{details.email ?? (details.replyMethod === "member" ? "Signed-in member" : "Anonymous visitor")}</dd>
            <dt>Sent to</dt><dd dir="ltr">{details.recipient}</dd>
          </dl>
        </header>
        <section>
          <h3>Original message</h3>
          {details.original !== null ? (
            <p className="contact-message-text" dir="auto" lang={details.language}>{details.original}</p>
          ) : (
            <details>
              <DisclosureSummary>Add the original from the notification email</DisclosureSummary>
              <form className="form-stack" method="post" onSubmit={(event) => {
                event.preventDefault();
                const value = new FormData(event.currentTarget).get("original");
                if (typeof value === "string") void updateOriginal({ restoreOriginal: value });
              }}>
                <div className="form-field">
                  <label htmlFor="restore-contact-original">Original message from the email</label>
                  <textarea id="restore-contact-original" name="original" className="form-textarea" dir="auto" maxLength={contactMessageLimit} required />
                </div>
                <button className="button button-small button-outline" type="submit" disabled={workingOnOriginal || sending}>Save original message</button>
              </form>
            </details>
          )}
        </section>
        {details.translation && <section>
          <h3>English translation</h3>
          {details.translation.subject !== details.subject && <p><strong>{details.translation.subject}</strong></p>}
          <p className="contact-message-text">{details.translation.message}</p>
        </section>}
        {details.original && !details.detected && <button className="button button-small button-outline" type="button" disabled={workingOnOriginal || sending} onClick={() => void updateOriginal({ translateOriginal: true })}>
          {workingOnOriginal ? "Translating…" : "Translate original to English"}
        </button>}
        {originalError && <p className="form-error" role="alert">{originalError}</p>}
        {details.replies.length > 0 && <section>
          <h3>Replies sent</h3>
          <ol className="contact-replies">{details.replies.map((reply, index) => <li key={index} className="contact-message-text" dir="auto">{reply}</li>)}</ol>
        </section>}
      </article>
    <form className="contact-card form-stack" method="post" action="/api/contact/reply" onSubmit={submit} aria-busy={sending}>
      <h2>Reply</h2>
      <p className="contact-note">Reply goes to <bdi>{destination}</bdi>.</p>
      <fieldset className="form-stack" disabled={sending || workingOnOriginal}>
        <div className="form-field">
          <label htmlFor="reply-language">Reply language</label>
          <select id="reply-language" name="language" className="form-select" value={replyLanguage ?? details.language} onChange={(event) => setReplyLanguage(event.target.value)}>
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
    </div>
  );
}
