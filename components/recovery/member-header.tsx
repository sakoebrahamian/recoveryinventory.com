"use client";

import { LogOut, Menu } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { LanguageToggle, useLanguage } from "./language-provider";
import { ThemePicker } from "./theme-picker";

async function logout() {
  await fetch("/api/account/logout", { method: "POST" });
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("ri-step10-draft:")) sessionStorage.removeItem(key);
    }
  } catch { /* Private storage may be disabled. */ }
  // Native navigation avoids the production Vinext client-router interception error.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/recover");
}

export function MemberHeader({ canSignOut = true }: { canSignOut?: boolean }) {
  const { t } = useLanguage();

  return (
    <header className="member-header">
      <div className="member-topbar">
        <BrandMark />
        <details className="member-settings">
            <summary className="button button-outline button-small"><Menu size={18} />{t("Menu", "منو")}</summary>
            <div className="member-header-actions">
          <LanguageToggle />
          <ThemePicker />
          <a className="text-link" href="#ai-guide" onClick={e=>e.currentTarget.closest("details")?.removeAttribute("open")}>{t("Chat With Serenity","گفت‌وگو با سرنیتی")}</a>
          {canSignOut && <button className="button button-small button-outline" type="button" onClick={logout}>
            <LogOut size={15} />{t("Sign out", "خروج")}
          </button>}
            </div>
          </details>
      </div>
    </header>
  );
}
