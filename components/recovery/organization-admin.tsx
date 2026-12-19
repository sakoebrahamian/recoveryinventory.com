"use client";

import { useEffect, useState, type FormEvent } from "react";
import { dateTimeFormat, languageLocale } from "@/lib/languages";
import { normalizeAdminInvite } from "@/lib/program-codes";
import { MemberHeader } from "./member-header";
import { SiteFooter } from "./site-footer";
import { useLanguage } from "./language-provider";

type Program = { id: string; name: string; seatLimit: number; seatsUsed: number; accessEndsAt: number; codes: string[]; admins?: { id: string; label: string }[] };
type Overview = { owner: boolean; organizations: Program[]; code?: string };

const lastDayInput = (endsAt: number) => new Date((endsAt - 86400) * 1000).toISOString().slice(0, 10);

/** Program admins see seat counts and join codes. Members, usernames and journal entries are never shown. */
export function OrganizationAdmin() {
  const { language, t } = useLanguage();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "signedOut" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string; code?: string; link?: string } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  // An admin invite link opens this page with ?invite=…; the program name shows before anyone accepts.
  const [invite, setInvite] = useState<{ token: string; name?: string } | null>(null);
  const [inviteProblem, setInviteProblem] = useState<string | null>(null);

  const lastDay = (endsAt: number) =>
    dateTimeFormat(languageLocale(language), { dateStyle: "long", timeZone: "UTC" }).format(new Date((endsAt - 1) * 1000));
  const joinLink = (code: string) => `${window.location.origin}/app/subscription?code=${encodeURIComponent(code)}`;

  const inviteError = (code: unknown) => code === "used_invite"
    ? t("This invite link has already been used. Ask Recovery Inventory for a new one.", "این پیوند دعوت قبلاً استفاده شده است. از Recovery Inventory پیوند تازه بخواهید.")
    : code === "expired_invite"
      ? t("This invite link has expired. Ask Recovery Inventory for a new one.", "مهلت این پیوند دعوت تمام شده است. از Recovery Inventory پیوند تازه بخواهید.")
      : t("This invite link is not valid. Ask Recovery Inventory for a new one.", "این پیوند دعوت معتبر نیست. از Recovery Inventory پیوند تازه بخواهید.");

  useEffect(() => {
    let active = true;
    const token = normalizeAdminInvite(new URLSearchParams(window.location.search).get("invite"));
    if (token) {
      fetch(`/api/organizations/admin-invite?token=${encodeURIComponent(token)}`, { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json().catch(() => ({})) as { organizationName?: string; code?: string };
          if (!active) return;
          if (response.ok && result.organizationName) setInvite({ token, name: result.organizationName });
          else setInviteProblem(result.code ?? "invalid_invite");
        })
        .catch(() => undefined);
    }
    fetch("/api/organizations", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) return setStatus("signedOut");
        if (!response.ok) throw new Error("load");
        setOverview(await response.json() as Overview);
        setStatus("ready");
      })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, []);

  async function send(body: Record<string, unknown>, success: string) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({})) as Overview & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "");
      setOverview(result);
      setMessage({ kind: "success", text: success, code: result.code });
      return true;
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error && error.message ? error.message : t("Something went wrong. Please try again.", "مشکلی پیش آمد. لطفاً دوباره امتحان کنید.") });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function acceptInvite() {
    if (!invite) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/organizations/admin-invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: invite.token }),
      });
      const result = await response.json().catch(() => ({})) as { organizationName?: string; code?: string };
      if (!response.ok || !result.organizationName) throw new Error(result.code ?? "");
      const refreshed = await fetch("/api/organizations", { cache: "no-store" });
      if (refreshed.ok) setOverview(await refreshed.json() as Overview);
      setInvite(null);
      window.history.replaceState(null, "", `/app/organization?lang=${language}`);
      setMessage({ kind: "success", text: t("You're now an admin of {program}.", "اکنون مدیر {program} هستید.").replace("{program}", result.organizationName) });
    } catch (error) {
      setInvite(null);
      setMessage({ kind: "error", text: inviteError(error instanceof Error ? error.message : null) });
    } finally {
      setBusy(false);
    }
  }

  async function copyAdminInvite(program: Program) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "createAdminInvite", organizationId: program.id }),
      });
      const result = await response.json().catch(() => ({})) as Overview & { invite?: string; error?: string };
      if (!response.ok || !result.invite) throw new Error(result.error ?? "");
      setOverview(result);
      const link = `${window.location.origin}/app/organization?invite=${encodeURIComponent(result.invite)}`;
      const note = t("It works once and expires in 14 days. Send it by text, email or any message.", "این پیوند یک بار کار می‌کند و پس از ۱۴ روز منقضی می‌شود. آن را با پیامک، ایمیل یا هر پیامی بفرستید.");
      try {
        await navigator.clipboard.writeText(link);
        setMessage({ kind: "success", text: `${t("Admin invite link copied for {program}.", "پیوند دعوت مدیر برای {program} کپی شد.").replace("{program}", program.name)} ${note}` });
      } catch {
        setMessage({ kind: "success", text: `${t("Copy this admin invite link for {program}.", "این پیوند دعوت مدیر برای {program} را کپی کنید.").replace("{program}", program.name)} ${note}`, link });
      }
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error && error.message ? error.message : t("Something went wrong. Please try again.", "مشکلی پیش آمد. لطفاً دوباره امتحان کنید.") });
    } finally {
      setBusy(false);
    }
  }

  function removeProgramAdmin(program: Program, admin: { id: string; label: string }) {
    const name = admin.label || t("account with no username", "حساب بدون نام کاربری");
    if (!window.confirm(t("Remove {name} as an admin of {program}? They will no longer see this program's page. Their own account stays as it is.", "{name} از مدیران {program} حذف شود؟ دیگر صفحه این برنامه را نمی‌بیند. حساب شخصی او همان‌طور باقی می‌ماند.")
      .replace("{name}", name).replace("{program}", program.name))) return;
    void send({ action: "removeAdmin", organizationId: program.id, userId: admin.id }, t("Admin removed.", "مدیر حذف شد."));
  }

  async function copyLink(code: string) {
    try {
      await navigator.clipboard.writeText(joinLink(code));
      setMessage({ kind: "success", text: t("Join link copied.", "پیوند پیوستن کپی شد.") });
    } catch {
      setMessage({ kind: "error", text: joinLink(code) });
    }
  }

  function revoke(program: Program, code: string) {
    if (!window.confirm(t("Turn off this code? People who already joined keep their seats.", "این کد غیرفعال شود؟ کسانی که قبلاً پیوسته‌اند جایگاه خود را حفظ می‌کنند."))) return;
    void send({ action: "revokeCode", organizationId: program.id, code }, t("Code turned off.", "کد غیرفعال شد."));
  }

  async function createProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (await send({ action: "createOrganization", ...data }, t("Program created. Its first code is", "برنامه ساخته شد. نخستین کد آن:"))) {
      form.reset();
      setShowCreate(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function updateProgram(event: FormEvent<HTMLFormElement>, program: Program) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    void send({ action: "updateOrganization", organizationId: program.id, ...data }, t("Program updated.", "برنامه به‌روز شد."));
  }

  return (
    <div className="member-page">
      <MemberHeader />
      <main className="contact-shell">
        <h1>{t("Program seats", "جایگاه‌های برنامه")}</h1>
        <p>{t("Share a join link or code with the people in your program. You see how many seats are in use, never who joined or what anyone writes.", "پیوند یا کد پیوستن را با افراد برنامه خود به اشتراک بگذارید. شما فقط تعداد جایگاه‌های استفاده‌شده را می‌بینید، نه اینکه چه کسی پیوسته یا چه نوشته است.")}</p>
        {status === "loading" && <p role="status">{t("Loading…", "در حال بارگذاری…")}</p>}
        {status === "signedOut" && !invite && <a className="button button-primary" href={`/recover?lang=${language}`}>{t("Log in", "ورود")}</a>}
        {status === "error" && <p className="form-error" role="alert">{t("Program details could not be loaded.", "جزئیات برنامه بارگذاری نشد.")}</p>}
        {message && <p className={message.kind === "error" ? "form-error" : "form-success"} role={message.kind === "error" ? "alert" : "status"}>{message.text}{message.code && <> <span className="program-code-inline" dir="ltr">{message.code}</span></>}{message.link && <><br /><span className="program-invite-link" dir="ltr">{message.link}</span></>}</p>}
        {inviteProblem && <p className="form-error" role="alert">{inviteError(inviteProblem)}</p>}
        {invite && (
          <section className="contact-card form-stack" aria-labelledby="admin-invite-heading">
            <h2 id="admin-invite-heading">{t("You're invited to manage {program}", "دعوت شده‌اید تا {program} را مدیریت کنید").replace("{program}", invite.name ?? "")}</h2>
            <p>{t("As an admin, you'll share the join link with your program and see how many seats are in use. You'll never see who joined or what anyone writes.", "به‌عنوان مدیر، پیوند پیوستن را با برنامه خود به اشتراک می‌گذارید و تعداد جایگاه‌های استفاده‌شده را می‌بینید. هرگز نمی‌بینید چه کسی پیوسته یا چه نوشته است.")}</p>
            {status === "signedOut" ? (
              <>
                <p>{t("Create a free account or log in first. You'll come right back here.", "ابتدا یک حساب رایگان بسازید یا وارد شوید. سپس مستقیم به همین‌جا برمی‌گردید.")}</p>
                <a className="button button-primary" href={`/join?admin=${encodeURIComponent(invite.token)}&lang=${language}`}>{t("Create a free account", "ساخت حساب رایگان")}</a>
                <a className="text-link" href={`/recover?admin=${encodeURIComponent(invite.token)}&lang=${language}`}>{t("Log in", "ورود")}</a>
              </>
            ) : status === "ready" && (
              <button className="button button-primary" type="button" onClick={acceptInvite} disabled={busy} aria-busy={busy}>{t("Accept invite", "پذیرفتن دعوت")}</button>
            )}
          </section>
        )}
        {status === "ready" && !invite && overview && overview.organizations.length === 0 && !overview.owner && (
          <p>{t("This account does not manage a program yet. Contact Recovery Inventory to set one up.", "این حساب هنوز برنامه‌ای را مدیریت نمی‌کند. برای راه‌اندازی با Recovery Inventory تماس بگیرید.")}</p>
        )}
        {overview?.organizations.map((program) => (
          <section key={program.id} className="contact-card form-stack" aria-label={program.name}>
            <h2>{program.name}</h2>
            <p>
              <strong>{t("Seats in use: {used} of {limit}", "جایگاه‌های استفاده‌شده: {used} از {limit}").replace("{used}", String(program.seatsUsed)).replace("{limit}", String(program.seatLimit))}</strong>
              <br />
              {t("Access through {date}", "دسترسی تا {date}").replace("{date}", lastDay(program.accessEndsAt))}
            </p>
            {program.admins && (
              <>
                <h3>{t("Admins", "مدیران")}</h3>
                {program.admins.length === 0 && <p>{t("No admins yet", "هنوز مدیری وجود ندارد")}</p>}
                {program.admins.length > 0 && (
                  <ul className="program-admin-list">
                    {program.admins.map((admin) => (
                      <li key={admin.id}>
                        <span dir="auto">{admin.label || t("account with no username", "حساب بدون نام کاربری")}</span>
                        <button className="button button-outline button-small" type="button" onClick={() => removeProgramAdmin(program, admin)} disabled={busy}>{t("Remove", "حذف")}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {overview.owner && <button className="button button-outline button-small" type="button" onClick={() => void copyAdminInvite(program)} disabled={busy}>{t("Copy admin invite link", "کپی پیوند دعوت مدیر")}</button>}
            <h3>{t("Join codes", "کدهای پیوستن")}</h3>
            {program.codes.length === 0 && <p>{t("No active codes. Create one to invite people.", "کد فعالی وجود ندارد. برای دعوت افراد یک کد بسازید.")}</p>}
            {program.codes.map((code) => (
              <div key={code} className="form-stack">
                <code dir="ltr">{code}</code>
                <div>
                  <button className="button button-primary button-small" type="button" onClick={() => copyLink(code)} disabled={busy}>{t("Copy join link", "کپی پیوند پیوستن")}</button>{" "}
                  <button className="button button-outline button-small" type="button" onClick={() => revoke(program, code)} disabled={busy}>{t("Turn off code", "غیرفعال کردن کد")}</button>
                </div>
              </div>
            ))}
            <button className="button button-outline" type="button" disabled={busy}
              onClick={() => void send({ action: "createCode", organizationId: program.id }, t("New code:", "کد تازه:"))}>{t("Create a new code", "ساخت کد تازه")}</button>
            {overview.owner && (
              <form className="form-stack" onSubmit={(event) => updateProgram(event, program)}>
                <h3>{t("Seats and dates", "جایگاه‌ها و تاریخ‌ها")}</h3>
                <div className="form-field">
                  <label htmlFor={`seats-${program.id}`}>{t("Seats", "جایگاه‌ها")}</label>
                  <input id={`seats-${program.id}`} name="seatLimit" className="form-input" type="number" min={1} max={10000} defaultValue={program.seatLimit} required />
                </div>
                <div className="form-field">
                  <label htmlFor={`through-${program.id}`}>{t("Last day of access", "آخرین روز دسترسی")}</label>
                  <input id={`through-${program.id}`} name="accessThrough" className="form-input" type="date" defaultValue={lastDayInput(program.accessEndsAt)} required />
                </div>
                <div className="form-field">
                  <label htmlFor={`admin-${program.id}`}>{t("Add an admin (username or email, optional)", "افزودن مدیر (نام کاربری یا ایمیل، اختیاری)")}</label>
                  <input id={`admin-${program.id}`} name="admin" className="form-input" autoComplete="off" dir="ltr" maxLength={254} />
                </div>
                <button className="button button-outline" type="submit" disabled={busy}>{t("Save changes", "ذخیره تغییرها")}</button>
              </form>
            )}
          </section>
        ))}
        {overview?.owner && overview.organizations.length > 0 && !showCreate && (
          <button className="button button-outline program-setup-toggle" type="button" onClick={() => setShowCreate(true)}>
            {t("Set up another program", "راه‌اندازی برنامه دیگر")}
          </button>
        )}
        {overview?.owner && (overview.organizations.length === 0 || showCreate) && (
          <section className="contact-card form-stack">
            <h2>{t("Set up a program", "راه‌اندازی برنامه")}</h2>
            <form className="form-stack" onSubmit={createProgram}>
              <div className="form-field">
                <label htmlFor="program-name">{t("Program name", "نام برنامه")}</label>
                <input id="program-name" name="name" className="form-input" maxLength={120} required />
              </div>
              <div className="form-field">
                <label htmlFor="program-seats">{t("Seats", "جایگاه‌ها")}</label>
                <input id="program-seats" name="seatLimit" className="form-input" type="number" min={1} max={10000} defaultValue={10} required />
              </div>
              <div className="form-field">
                <label htmlFor="program-through">{t("Last day of access", "آخرین روز دسترسی")}</label>
                <input id="program-through" name="accessThrough" className="form-input" type="date" required />
              </div>
              <div className="form-field">
                <label htmlFor="program-admin">{t("Program admin (username or email, optional)", "مدیر برنامه (نام کاربری یا ایمیل، اختیاری)")}</label>
                <input id="program-admin" name="admin" className="form-input" autoComplete="off" dir="ltr" maxLength={254} />
              </div>
              <button className="button button-primary" type="submit" disabled={busy}>{t("Create program", "ساخت برنامه")}</button>
            </form>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
