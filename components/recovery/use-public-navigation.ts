"use client";

import { useSyncExternalStore } from "react";
import type { Language } from "@/lib/languages";

type Navigation = { signedIn: boolean; showSubscribe: boolean };

// Share one request across the header, hero and pricing. No persistent login flag.
let navigation: Navigation | null = null;
let pending: AbortController | undefined;
const listeners = new Set<() => void>();

async function refresh() {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  let next: Navigation | null = null;
  try {
    const response = await fetch("/api/account/navigation", {
      credentials: "same-origin", cache: "no-store", signal: controller.signal,
    });
    if (response.ok) {
      const result = await response.json() as Navigation | null;
      if (typeof result?.signedIn === "boolean" && typeof result.showSubscribe === "boolean") next = result;
    }
  } catch {
    // The server still resolves the destination when a link is followed.
  }
  if (controller.signal.aborted) return;
  navigation = next;
  listeners.forEach(notify => notify());
}

function onVisible() {
  if (document.visibilityState === "visible") void refresh();
}

function onRestore(event: PageTransitionEvent) {
  if (event.persisted) void refresh();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    void refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onRestore);
  }
  return () => {
    listeners.delete(notify);
    if (listeners.size) return;
    pending?.abort();
    navigation = null;
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("pageshow", onRestore);
  };
}

export function usePublicNavigation(language: Language) {
  const state = useSyncExternalStore(subscribe, () => navigation, () => null);
  function destination(to: "recover" | "join"): `/${string}` {
    if (!state) return `/api/account/navigation?to=${to}&lang=${language}`;
    return state.signedIn ? `/app?lang=${language}` : `/${to}?lang=${language}`;
  }
  return {
    signedIn: state?.signedIn,
    showSubscribe: state?.showSubscribe,
    loginHref: destination("recover"),
    signupHref: destination("join"),
  };
}
