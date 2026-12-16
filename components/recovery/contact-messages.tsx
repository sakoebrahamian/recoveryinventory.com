"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import * as React from "react";
import { contactRoutes, isContactVisitorToken, type ContactInboxItem, type ContactMessageView } from "@/lib/contact";
import { dateTimeFormat, isRtlLanguage, languageLocale } from "@/lib/languages";
import type { AnnualRenewalNotice } from "@/lib/renewal-notice-copy";
import { AnnualRenewalNoticeCard } from "./annual-renewal-notice";
import { useLanguage } from "./language-provider";
import { MemberHeader } from "./member-header";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { markReplyRead } from "./unread-replies";

function Message({ thread }: { thread: ContactMessageView }) {
  const { t } = useLanguage();
  return (
    <article className="contact-card form-stack">
      <header className="contact-message-header">
        <p className="contact-note">{thread.topic === "support" ? t("Support", "پشتیبانی") : t("General Information", "اطلاعات عمومی")}</p>
        <h2 dir="auto">{thread.subject}</h2>
      </header>
      <section>
        <h3>{t("Your message", "پیام شما")}</h3>
        <p className="contact-message-text" dir="auto">{thread.message}</p>
      </section>
      <section>
        <h3>{t("Replies", "پاسخ‌ها")}</h3>
        {thread.replies.length ? (
          <ol className="contact-replies">{thread.replies.map((message, index) => <li dir="auto" className="contact-message-text" key={index}>{message}</li>)}</ol>
        ) : <p className="contact-note">{t("No reply yet", "هنوز پاسخی نیامده است")}</p>}
      </section>
    </article>
  );
}

type ErrorKind = "sign-in" | "missing" | "limited" | "unavailable";

export function VisitorContactUpdates() {
  const { language, t } = useLanguage();
  const [thread, setThread] = React.useState<ContactMessageView | null>(null);
  const [error, setError] = React.useState<ErrorKind | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [link, setLink] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const linkInput = React.useRef<HTMLInputElement>(null);
  const visitorRequest = React.useRef<AbortController | null>(null);

  const load = React.useCallback(async (signal?: AbortSignal) => {
    const token = window.location.hash.slice(1);
    let result: ContactMessageView | null = null;
    let failure: ErrorKind | null = null;
    if (isContactVisitorToken(token)) {
      try {
        const response = await fetch("/api/contact/updates", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
          signal,
        });
        if (response.ok) result = await response.json() as ContactMessageView;
        else failure = response.status === 404 ? "missing" : response.status === 429 ? "limited" : "unavailable";
      } catch {
        failure = "unavailable";
      }
    } else {
      failure = "missing";
    }
    if (signal?.aborted) return;
    if (result) {
      setThread(result);
      setLink(window.location.href);
    }
    if (failure === "missing") setThread(null);
    setError(failure);
    setLoading(false);
  }, []);

  const refresh = React.useCallback(() => {
    visitorRequest.current?.abort();
    const controller = new AbortController();
    visitorRequest.current = controller;
    void load(controller.signal);
  }, [load]);

  React.useEffect(() => {
    let mounted = true;
    function changeLink() {
      setThread(null);
      setLink("");
      setCopied(false);
      setError(null);
      setLoading(true);
      refresh();
    }
    void Promise.resolve().then(() => { if (mounted) refresh(); });
    window.addEventListener("hashchange", changeLink);
    return () => {
      mounted = false;
      visitorRequest.current?.abort();
      window.removeEventListener("hashchange", changeLink);
    };
  }, [refresh]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
    }
  }

  return (
    <div className="inner-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader />
      <main className="contact-shell">
        <h1>{t("Private reply link", "پیوند خصوصی پاسخ")}</h1>
        <div className="contact-conversation">
          {thread && <div className="contact-card form-stack">
            <p>{t("Save this link to check for replies for 30 days. Anyone with the link can see the conversation.", "این پیوند را ذخیره کنید تا تا ۳۰ روز پاسخ‌ها را ببینید. هر کسی که پیوند را داشته باشد می‌تواند پیام‌ها را ببیند.")}</p>
            <div className="form-field">
              <label htmlFor="private-reply-link">{t("Private reply link", "پیوند خصوصی پاسخ")}</label>
              <input id="private-reply-link" className="form-input" ref={linkInput} dir="ltr" value={link} readOnly />
            </div>
            <div className="contact-actions">
              <button className="button button-small button-outline" onClick={() => void copyLink()} type="button">{t("Copy link", "کپی پیوند")}</button>
              <button className="button button-small button-outline" disabled={loading} onClick={() => { setLoading(true); refresh(); }} type="button">{t("Check for replies", "بررسی پاسخ‌ها")}</button>
            </div>
            {copied && <p className="contact-note" role="status">{t("Link copied.", "پیوند کپی شد.")}</p>}
          </div>}
          {loading && <p role="status">{t("Loading messages…", "در حال بارگیری پیام‌ها…")}</p>}
          {error && <p className="form-error" role="alert">{error === "missing" ? t("This reply link is invalid or has expired.", "این پیوند پاسخ معتبر نیست یا منقضی شده است.") : error === "limited" ? t("Please try again in a minute.", "لطفاً یک دقیقه دیگر دوباره تلاش کنید.") : t("The messages could not be loaded. Please try again.", "پیام‌ها بارگیری نشدند. لطفاً دوباره تلاش کنید.")}</p>}
          {thread && <Message thread={thread} />}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function MemberContactInbox() {
  const { language, t } = useLanguage();
  const [signedIn, setSignedIn] = React.useState(false);
  const [items, setItems] = React.useState<ContactInboxItem[]>([]);
  const [renewalNotice, setRenewalNotice] = React.useState<AnnualRenewalNotice | null>(null);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [thread, setThread] = React.useState<ContactMessageView | null>(null);
  const [error, setError] = React.useState<ErrorKind | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadInbox = React.useCallback(async (cursor?: string, signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/contact/inbox${cursor ? `?before=${encodeURIComponent(cursor)}` : ""}`, { signal });
      if (response.ok) {
        const data = await response.json() as { items: ContactInboxItem[]; nextCursor: string | null; renewalNotice: AnnualRenewalNotice | null };
        if (signal?.aborted) return;
        setSignedIn(true);
        setItems((previous) => cursor ? [...previous, ...data.items] : data.items);
        setRenewalNotice(data.renewalNotice ?? null);
        setNextCursor(data.nextCursor);
        setError(null);
      } else if (!signal?.aborted) {
        setError(response.status === 401 ? "sign-in" : "unavailable");
      }
    } catch {
      if (!signal?.aborted) setError("unavailable");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return loadInbox(undefined, controller.signal);
    });
    return () => controller.abort();
  }, [loadInbox]);

  async function openThread(id: string) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/contact/inbox?thread=${encodeURIComponent(id)}`);
      if (response.ok) {
        setThread(await response.json() as ContactMessageView);
        if (items.some((item) => item.id === id && item.unread)) {
          setItems((previous) => previous.map((item) => item.id === id ? { ...item, unread: false } : item));
          markReplyRead();
        }
      } else setError(response.status === 401 ? "sign-in" : "unavailable");
    } catch {
      setError("unavailable");
    } finally {
      setLoading(false);
    }
  }

  const date = dateTimeFormat(languageLocale(language), { dateStyle: "medium" });
  const needsSignIn = error === "sign-in";
  return (
    <div className={needsSignIn ? "inner-page" : "member-page"} lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      {needsSignIn ? <SiteHeader /> : <MemberHeader canSignOut={signedIn} inboxAlert={false} />}
      <main className="contact-shell">
        <h1>{t("Member inbox", "صندوق پیام اعضا")}</h1>
        <div className="contact-conversation">
          <div className="contact-actions">
            <a className="button button-small button-outline" href="/app">{t("Member page", "صفحه اعضا")}</a>
            <a className="button button-small button-primary" href={contactRoutes[language]}>{t("Contact Us", "تماس با ما")}</a>
          </div>
          {needsSignIn ? <a className="button button-primary" href="/recover?inbox=1">{t("Log in", "ورود")}</a> : thread ? (
            <>
              <button className="button button-small button-outline" type="button" onClick={() => setThread(null)}>{t("Back to inbox", "بازگشت به صندوق پیام")}</button>
              <Message thread={thread} />
            </>
          ) : (
            <div className="contact-card form-stack">
              {renewalNotice && <AnnualRenewalNoticeCard notice={renewalNotice} />}
              <p className="contact-note">{t("Messages and replies are available here for 30 days.", "پیام‌ها و پاسخ‌ها تا ۳۰ روز در اینجا در دسترس هستند.")}</p>
              {!items.length && !renewalNotice && !loading && !error && <p>{t("No messages yet.", "هنوز پیامی نیست.")}</p>}
              {items.length > 0 && <ul className="contact-inbox-list">{items.map((item) => (
                <li key={item.id} className={item.unread ? "unread" : undefined}>
                  <button type="button" disabled={loading} onClick={() => void openThread(item.id)}>
                    <strong dir="auto">{item.subject}</strong>
                    <span>{date.format(item.createdAt)} · {item.unread ? <b>{t("New reply", "پاسخ تازه")}</b> : item.replied ? t("Reply received", "پاسخ دریافت شد") : t("No reply yet", "هنوز پاسخی نیامده است")}</span>
                  </button>
                </li>
              ))}</ul>}
              {nextCursor && <button className="button button-small button-outline" type="button" disabled={loading} onClick={() => { setLoading(true); void loadInbox(nextCursor); }}>{t("Older messages", "پیام‌های قدیمی‌تر")}</button>}
            </div>
          )}
          {loading && <p role="status">{t("Loading messages…", "در حال بارگیری پیام‌ها…")}</p>}
          {error === "unavailable" && <p className="form-error" role="alert">{t("The messages could not be loaded. Please try again.", "پیام‌ها بارگیری نشدند. لطفاً دوباره تلاش کنید.")}</p>}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
