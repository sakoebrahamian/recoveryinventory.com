"use client";
import { supportedLanguage } from "@/lib/languages";

import * as React from "react";
import { useLanguage } from "./language-provider";
import { analyticsLanguage, recordSiteAction, recordSitePage } from "@/lib/site-analytics";
import { actionFromLink, blogSlugFromMarker, pageFromPath } from "@/lib/site-analytics-classify";

/** If a translation never loads, the visit is still counted after this delay. */
const LANGUAGE_WAIT_MILLISECONDS = 4_000;

export function SiteAnalytics() {
  const { language, ready } = useLanguage();
  const recorded = React.useRef(false);
  const currentLanguage = React.useRef(language);

  React.useEffect(() => {
    currentLanguage.current = language;
  }, [language]);

  // One page view per page load, recorded after the visitor's language is known.
  // Recording on every language change counted non-English visits twice.
  const recordPage = React.useCallback(() => {
    if (recorded.current) return;
    recorded.current = true;
    const match = pageFromPath(window.location.pathname);
    if (!match) return;
    const routeLanguage = supportedLanguage(window.location.pathname.split("/")[1]) ?? analyticsLanguage(currentLanguage.current);
    const blogSlug = match.blogPost ? blogSlugFromMarker(document.querySelector("[data-analytics-blog-post]")?.getAttribute("data-analytics-blog-post")) : null;
    // A blog address without a published post is a missing page, not a post view.
    const page = match.blogPost && !blogSlug ? "other" : match.page;
    recordSitePage(page, routeLanguage, blogSlug);
  }, []);

  React.useEffect(() => {
    if (ready) recordPage();
  }, [ready, recordPage]);

  React.useEffect(() => {
    const timer = window.setTimeout(recordPage, LANGUAGE_WAIT_MILLISECONDS);
    return () => window.clearTimeout(timer);
  }, [recordPage]);

  React.useEffect(() => {
    function recordLink(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      try {
        const action = actionFromLink(new URL(anchor.href, window.location.href), window.location.origin);
        if (action) recordSiteAction(action);
      } catch {
        // Invalid links are ignored without affecting navigation.
      }
    }
    document.addEventListener("click", recordLink, { capture: true });
    return () => document.removeEventListener("click", recordLink, { capture: true });
  }, []);

  return null;
}
