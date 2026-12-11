"use client";

/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids a production client-router interception issue. */

import { useState } from "react";
import { requestBilling } from "@/lib/billing-client";
import { annualRenewalPolicy } from "@/lib/renewal-notice-copy";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { MemberHeader } from "./member-header";
import { useLanguage } from "./language-provider";

export function SubscriptionManagement({ signedIn, hasBillingProfile }: { signedIn: boolean; hasBillingProfile: boolean }) {
  const { language, t } = useLanguage();
  const renewal = annualRenewalPolicy(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function openCancellation() {
    setBusy(true);
    setError(false);
    try {
      const { ok, result } = await requestBilling("portal", undefined, { portalAction: "cancel" });
      if (!ok || !result.url) throw new Error("The billing portal could not be opened.");
      window.location.assign(result.url);
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div className={signedIn ? "member-page" : "inner-page"}>
      {signedIn ? <MemberHeader /> : <SiteHeader />}
      <main className="contact-shell">
        <h1>{t("Subscription", "اشتراک")}</h1>
        <section className="contact-card form-stack">
          <h2>{renewal.heading}</h2>
          <p>{renewal.timing} {renewal.delivery}</p>
          {!signedIn ? (
            <a className="button button-primary" href={`/recover?subscription=1&lang=${language}`}>{t("Log in", "ورود")}</a>
          ) : (
            <>
              {hasBillingProfile && <button className="button button-primary" type="button" onClick={openCancellation} disabled={busy} aria-busy={busy}>{t("Manage or cancel", "مدیریت یا لغو")}</button>}
              {error && <p className="form-error" role="alert">{t("Billing is not available yet.", "پرداخت هنوز در دسترس نیست.")}</p>}
              <a className="text-link" href="/app?tool=account">{t("Open your workspace", "فضای کاری خود را باز کنید")}</a>
            </>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
