import { Check, EyeOff } from "lucide-react";
import { isRtlLanguage, type Language } from "@/lib/languages";
import { organizationsCopy } from "@/lib/organizations-content";
import { organizationsRoutes } from "@/lib/organizations-page";
import { OrganizationsRequestForm } from "./organizations-request-form";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Public page for organizations that want group seats. Seat management itself lives at /app/organization. */
export function OrganizationsPage({ language }: { language: Language }) {
  const copy = organizationsCopy[language];
  return (
    <main className="inner-page public-learning-page organizations-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
      <SiteHeader language={language} languageRoutes={organizationsRoutes} />
      <section className="public-learning-hero"><div className="public-learning-hero-copy">
        <h1>{copy.heading}</h1>
        <p>{copy.lead}</p>
        <div className="step10-app-actions">
          <a className="button button-primary" href="#request">{copy.pilot}</a>
          <a className="button button-outline" href={`/demo?lang=${language}`}>{copy.demo}</a>
        </div>
        <p className="organizations-note">{copy.note}</p>
      </div></section>

      <article className="organizations-content">
        <section aria-labelledby="organizations-privacy">
          <h2 id="organizations-privacy">{copy.privacyTitle}</h2>
          <div className="organizations-columns">
            <div className="organizations-card">
              <h3>{copy.seeTitle}</h3>
              <ul>{copy.see.map((item) => <li key={item}><Check size={18} aria-hidden="true" /><span>{item}</span></li>)}</ul>
            </div>
            <div className="organizations-card">
              <h3>{copy.neverTitle}</h3>
              <ul>{copy.never.map((item) => <li key={item}><EyeOff size={18} aria-hidden="true" /><span>{item}</span></li>)}</ul>
            </div>
          </div>
          <p>{copy.privacyNote}</p>
        </section>

        <section aria-labelledby="organizations-fit">
          <h2 id="organizations-fit">{copy.fitTitle}</h2>
          <dl className="organizations-fit">
            {copy.fit.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
          </dl>
        </section>

        <section aria-labelledby="organizations-member">
          <h2 id="organizations-member">{copy.memberTitle}</h2>
          <ul className="organizations-list">{copy.member.map((item) => <li key={item}><Check size={18} aria-hidden="true" /><span>{item}</span></li>)}</ul>
        </section>

        <section aria-labelledby="organizations-steps">
          <h2 id="organizations-steps">{copy.stepsTitle}</h2>
          <ol className="organizations-steps">
            {copy.steps.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}
          </ol>
        </section>

        <section id="pricing" aria-labelledby="organizations-pricing">
          <h2 id="organizations-pricing">{copy.priceTitle}</h2>
          <div className="plan-comparison"><table>
            <thead><tr>{copy.priceHead.map((item) => <th key={item} scope="col">{item}</th>)}</tr></thead>
            <tbody>{copy.priceRows.map(([seats, price, example]) => <tr key={seats}><th scope="row">{seats}</th><td>{price}</td><td>{example}</td></tr>)}</tbody>
          </table></div>
          <p>{copy.priceNote}</p>
        </section>

        <section aria-labelledby="organizations-faq">
          <h2 id="organizations-faq">{copy.faqTitle}</h2>
          <dl className="organizations-faq">
            {copy.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}
          </dl>
        </section>

        <OrganizationsRequestForm language={language} copy={copy.form} />
      </article>
      <SiteFooter language={language} hideGuidance />
    </main>
  );
}
