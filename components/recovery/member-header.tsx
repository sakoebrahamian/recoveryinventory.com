"use client";

import { House, LogOut, Menu } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { FullPageLink } from "./full-page-link";
import { LanguageToggle, useLanguage } from "./language-provider";
import { ThemePicker } from "./theme-picker";
import { HeaderMenu } from "./header-menu";
import { SerenityMenuButton } from "./serenity";
import { InboxAlert } from "./unread-replies";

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

export function MemberHeader({ canSignOut = true, inboxAlert = true }: { canSignOut?: boolean; inboxAlert?: boolean }) {
  const { language, t } = useLanguage();
  const home: `/${string}` = language === "en" ? "/" : `/?lang=${language}`;

  return (
    <header className="member-header">
      <div className="member-topbar">
        <div className="member-brand"><BrandMark href={home} /></div>
        <FullPageLink className="button button-outline button-small member-home" href={home}>
          <House size={17} aria-hidden="true" />{t("Home", "خانه")}
        </FullPageLink>
        {inboxAlert && canSignOut && <InboxAlert />}
        <HeaderMenu className="member-settings">
          <summary className="button button-outline button-small"><Menu size={18} />{t("Menu", "منو")}</summary>
          <div className="member-header-actions">
            <LanguageToggle />
            <ThemePicker />
            <SerenityMenuButton>{t("Chat With Serenity", "گفت‌وگو با سرنیتی")}</SerenityMenuButton>
            {canSignOut && <button className="button button-small button-outline" type="button" onClick={logout}>
              <LogOut size={15} />{t("Sign out", "خروج")}
            </button>}
          </div>
        </HeaderMenu>
      </div>
    </header>
  );
}
