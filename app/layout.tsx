import type { Metadata } from "next";
import "./globals.css";
import "./journal-theme-art.css";
import "./journal-theme-dark.css";
import "./workspace.css";
import "./flip-side.css";
import { LanguageProvider } from "@/components/recovery/language-provider";
import { SiteAnalytics } from "@/components/recovery/site-analytics";
import { MarketingAnalyticsNotice } from "@/components/recovery/marketing-analytics-choices";
import { SerenityProvider } from "@/components/recovery/serenity";
import { ThemeProvider } from "@/components/recovery/theme-provider";
import { journalThemeStyles, journalThemeBootstrap } from "@/lib/journal-themes";
import {
  SITE_HOME_TITLE,
  SITE_NAME,
  SITE_STRUCTURED_DATA,
  SITE_URL,
} from "@/lib/site-metadata";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_HOME_TITLE,
    template: "%s | Recovery Inventory",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Shared icons do not need route-specific streamed metadata. */}
        <link rel="icon" href="/favicon.svg" />
        <link rel="shortcut icon" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <style id="journal-color-themes">{journalThemeStyles}</style>
        <script id="journal-theme-preference" dangerouslySetInnerHTML={{ __html: journalThemeBootstrap }} />
      </head>
      <body>
        <script
          id="site-structured-data"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(SITE_STRUCTURED_DATA).replace(/</g, "\\u003c"),
          }}
        />
        <LanguageProvider>
          <ThemeProvider>
            <SerenityProvider notice={<MarketingAnalyticsNotice />}>
              {children}
              <SiteAnalytics />
            </SerenityProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
