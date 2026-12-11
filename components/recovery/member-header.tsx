"use client";

import { LogOut } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { LanguageAvailability } from "./language-availability";
import { LanguageToggle, useLanguage } from "./language-provider";
import { ThemePicker } from "./theme-picker";

async function logout() {
  await fetch("/api/account/logout", { method: "POST" });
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
        <div className="member-header-actions">
          <LanguageToggle />
          <ThemePicker />
          {canSignOut && <button className="button button-small button-outline" type="button" onClick={logout}>
            <LogOut size={15} />{t("Sign out", "خروج")}
          </button>}
        </div>
      </div>
      <LanguageAvailability />
    </header>
  );
}
