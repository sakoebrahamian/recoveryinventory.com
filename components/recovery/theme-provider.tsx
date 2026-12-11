"use client";

import * as React from "react";
import { isDarkTheme, supportedTheme, themePreferenceKey, type JournalTheme } from "@/lib/journal-themes";

const ThemeContext = React.createContext<{ theme: JournalTheme; chooseTheme: (theme: JournalTheme) => void } | null>(null);

const changeEvent = "ri-theme-changed";
function applyTheme(next: JournalTheme) {
  const root = document.documentElement;
  root.dataset.riTheme = next;
  if (isDarkTheme(next)) root.dataset.riDark = "";
  else delete root.dataset.riDark;
  window.dispatchEvent(new Event(changeEvent));
}

function subscribeTheme(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === themePreferenceKey || event.key === null) applyTheme(supportedTheme(event.newValue));
  }
  window.addEventListener("storage", sync);
  window.addEventListener(changeEvent, update);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(changeEvent, update);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // The pre-paint bootstrap already applied the saved theme to the root.
  const theme = React.useSyncExternalStore<JournalTheme>(subscribeTheme,
    () => supportedTheme(document.documentElement.dataset.riTheme), () => "sage");
  const chooseTheme = React.useCallback((next: JournalTheme) => {
    const choice = supportedTheme(next);
    applyTheme(choice);
    try { window.localStorage.setItem(themePreferenceKey, choice); }
    catch { /* The active page still changes when browser storage is unavailable. */ }
  }, []);
  const value = React.useMemo(() => ({ theme, chooseTheme }), [theme, chooseTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = React.useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
