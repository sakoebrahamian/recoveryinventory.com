"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import { useEffect, useState, type FormEvent } from "react";
import { dateTimeFormat, languageLocale } from "@/lib/languages";
import { useLanguage } from "./language-provider";

type Program = { name: string; accessEndsAt: number };
type Notice = { kind: "error" | "success"; text: string };

/**
 * Lets a member unlock membership with a code from a treatment center, sober living home or campus.
 * On a program's join link, the workspace link appears only once the member has joined.
 */
export function ProgramCode({ initialCode = "", showWorkspaceLink = false }: { initialCode?: string; showWorkspaceLink?: boolean }) {
  const { language, t } = useLanguage();
  const [program, setProgram] = useState<Program | null>(null);
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/account/me", { cache: "no-store" })
      .then((response) => response.ok ? response.json() as Promise<{ organizationName?: string | null; organizationAccessEndsAt?: number | null }> : null)
      .then((result) => {
        if (active && result?.organizationName && result.organizationAccessEndsAt) {
          setProgram({ name: result.organizationName, accessEndsAt: result.organizationAccessEndsAt });
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const lastDay = (endsAt: number) =>
    dateTimeFormat(languageLocale(language), { dateStyle: "long", timeZone: "UTC" }).format(new Date((endsAt - 1) * 1000));

  const errorText = (reason: unknown) => {
    switch (reason) {
      case "invalid_code": return t("That program code was not recognized. Check it and try again.", "این کد برنامه شناخته نشد. آن را بررسی کنید و دوباره امتحان کنید.");
      case "expired": return t("This program's access has ended. Ask your program for a new code.", "دسترسی این برنامه به پایان رسیده است. از برنامه خود کد تازه بخواهید.");
      case "full": return t("All of this program's seats are in use. Ask your program to add seats.", "همه جایگاه‌های این برنامه پر شده است. از برنامه خود بخواهید جایگاه بیشتری اضافه کند.");
      case "other_program": return t("Your account is already linked to another program. Leave it first, then try again.", "حساب شما از قبل به برنامه دیگری وصل است. ابتدا از آن خارج شوید و دوباره امتحان کنید.");
      default: return t("Something went wrong. Please try again.", "مشکلی پیش آمد. لطفاً دوباره امتحان کنید.");
    }
  };

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/organizations/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = await response.json().catch(() => ({})) as { code?: string; organizationName?: string; organizationAccessEndsAt?: number };
      if (!response.ok || !result.organizationName || !result.organizationAccessEndsAt) throw new Error(result.code ?? "unknown");
      setProgram({ name: result.organizationName, accessEndsAt: result.organizationAccessEndsAt });
      setCode("");
      setNotice({ kind: "success", text: t("You're in. Your membership is active.", "انجام شد. اشتراک شما فعال است.") });
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error instanceof Error ? error.message : null) });
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!window.confirm(t("Leave this program? Paid features stop unless you have your own subscription. Your saved entries stay in your account.", "از این برنامه خارج می‌شوید؟ امکانات پولی متوقف می‌شوند مگر اینکه اشتراک شخصی داشته باشید. نوشته‌های ذخیره‌شده در حساب شما می‌مانند."))) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/organizations/join", { method: "DELETE" });
      if (!response.ok) throw new Error("leave");
      setProgram(null);
    } catch {
      setNotice({ kind: "error", text: errorText(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="contact-card form-stack" aria-labelledby="program-code-heading">
      <h2 id="program-code-heading">{t("Program access", "دسترسی از طریق برنامه")}</h2>
      {notice && <p className={notice.kind === "error" ? "form-error" : "form-success"} role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</p>}
      {program ? (
        <>
          <p>{t("Your membership is provided by {program} through {date}.", "اشتراک شما از طرف {program} تا {date} فراهم شده است.")
            .replace("{program}", program.name).replace("{date}", lastDay(program.accessEndsAt))}</p>
          <p>{t("Your program sees how many seats are in use. It never sees your journal entries.", "برنامه شما فقط تعداد جایگاه‌های استفاده‌شده را می‌بیند و هرگز نوشته‌های دفترتان را نمی‌بیند.")}</p>
          {showWorkspaceLink && <a className="button button-primary" href="/app">{t("Open your workspace", "فضای کاری خود را باز کنید")}</a>}
          <button className="button button-outline" type="button" onClick={leave} disabled={busy} aria-busy={busy}>{t("Leave this program", "خروج از این برنامه")}</button>
        </>
      ) : (
        <form className="form-stack" onSubmit={join}>
          <p>{t("If a treatment program, sober living home, or campus gave you a code, enter it here to unlock membership.", "اگر یک مرکز درمان، خانه زندگی پاک یا دانشگاه به شما کدی داده است، آن را اینجا وارد کنید تا اشتراک شما فعال شود.")}</p>
          <div className="form-field">
            <label htmlFor="program-code">{t("Program code", "کد برنامه")}</label>
            <input id="program-code" className="form-input" value={code} onChange={(event) => setCode(event.target.value)}
              autoComplete="off" autoCapitalize="characters" spellCheck={false} dir="ltr" maxLength={20} required />
          </div>
          <button className="button button-primary" type="submit" disabled={busy || !code.trim()} aria-busy={busy}>{t("Join program", "پیوستن به برنامه")}</button>
          <p>{t("Your program sees how many seats are in use. It never sees your journal entries.", "برنامه شما فقط تعداد جایگاه‌های استفاده‌شده را می‌بیند و هرگز نوشته‌های دفترتان را نمی‌بیند.")}</p>
        </form>
      )}
    </section>
  );
}
