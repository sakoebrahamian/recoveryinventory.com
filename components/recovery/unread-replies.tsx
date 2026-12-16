"use client";

import * as React from "react";
import { Mail } from "lucide-react";
import { FullPageLink } from "./full-page-link";
import { useLanguage } from "./language-provider";
import { languageLocale } from "@/lib/languages";

// The number of inbox threads with a reply the member has not opened. Pages share one
// request; it is checked again after a minute when a page opens or the tab returns.
let unread = 0;
let request: Promise<void> | null = null;
let checkedAt = 0;
const listeners = new Set<() => void>();

function publish(next: number) {
  unread = Math.max(0, next);
  for (const listener of listeners) listener();
}

function load() {
  if (request && Date.now() - checkedAt < 60_000) return request;
  checkedAt = Date.now();
  request = fetch("/api/contact/inbox?unread=1", { cache: "no-store" })
    .then((response) => response.ok ? response.json() as Promise<{ unread?: unknown }> : null)
    .then((data) => { if (typeof data?.unread === "number") publish(data.unread); })
    .catch(() => { /* The badge is a convenience; the inbox still lists every reply. */ });
  return request;
}

function returned() {
  if (document.visibilityState === "visible") void load();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) document.addEventListener("visibilitychange", returned);
  void load();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener("visibilitychange", returned);
  };
}

export function useUnreadReplies() {
  return React.useSyncExternalStore(subscribe, () => unread, () => 0);
}

/** Opening a thread marks its replies as read on the server. */
export function markReplyRead() {
  publish(unread - 1);
}

export function UnreadCount({ count }: { count: number }) {
  const { language } = useLanguage();
  if (!count) return null;
  const digits = new Intl.NumberFormat(languageLocale(language)).format(Math.min(count, 9));
  return <span className="unread-count" aria-hidden="true">{count > 9 ? `${digits}+` : digits}</span>;
}

/** Shown beside Home in the member header while a reply is waiting. */
export function InboxAlert() {
  const { t } = useLanguage();
  const count = useUnreadReplies();
  if (!count) return null;
  const label = t("New reply", "پاسخ تازه");
  return (
    <FullPageLink className="button button-small button-primary inbox-alert" href="/app/inbox" aria-label={`${label}: ${count}`}>
      <Mail size={16} aria-hidden="true" /><span className="inbox-alert-label">{label}</span><UnreadCount count={count} />
    </FullPageLink>
  );
}
