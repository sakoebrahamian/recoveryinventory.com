"use client";

import { FullPageLink } from "@/components/recovery/full-page-link";
import { SiteHeader } from "@/components/recovery/site-header";
import { SiteFooter } from "@/components/recovery/site-footer";
import { FlipSide } from "@/components/recovery/flip-side";
import { flipSideMotto, flipSideMottoMore } from "@/lib/flip-side-brand";

// The short public sample. Flip Side is English only, so this page is not translated.
export default function FlipSidePage() {
  return (
    <main className="inner-page flip-side-page">
      <SiteHeader />
      <section className="page-hero compact">
        <h1 lang="en">{flipSideMotto}</h1>
        <p lang="en">{flipSideMottoMore}</p>
      </section>
      <FlipSide
        mode="demo"
        motto={false}
        upgrade={<FullPageLink className="button button-primary" href="/pricing">See membership plans</FullPageLink>}
      />
      <SiteFooter hideGuidance />
    </main>
  );
}
