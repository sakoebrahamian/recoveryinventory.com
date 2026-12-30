import { notFound } from "next/navigation";
import { LocaleBoundary } from "@/components/recovery/language-provider";
import { SiteMapPage } from "@/components/recovery/site-map-page";
import { languages, supportedLanguage } from "@/lib/languages";
import { loadTranslations } from "@/lib/localization";
import { siteMapCopy, siteMapRoutes } from "@/lib/site-map";
import { createPublicPageMetadata } from "@/lib/site-metadata";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return languages.filter((language) => language !== "en").map((language) => ({ locale: language.toLowerCase() }));
}

async function siteMapLanguage(params: Props["params"]) {
  const { locale } = await params;
  const language = supportedLanguage(locale);
  if (!language || language === "en") notFound();
  return language;
}

export async function generateMetadata({ params }: Props) {
  const language = await siteMapLanguage(params);
  return createPublicPageMetadata({
    title: siteMapCopy[language].title,
    description: siteMapCopy[language].description,
    path: siteMapRoutes[language],
    languages: { ...siteMapRoutes, "x-default": siteMapRoutes.en },
  });
}

export default async function Page({ params }: Props) {
  const language = await siteMapLanguage(params);
  const dictionary = await loadTranslations(language);
  return (
    <LocaleBoundary language={language} dictionary={dictionary}>
      <SiteMapPage language={language} />
    </LocaleBoundary>
  );
}
