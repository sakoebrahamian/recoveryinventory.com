import { notFound } from "next/navigation";
import { LocaleBoundary } from "@/components/recovery/language-provider";
import { OrganizationsPage } from "@/components/recovery/organizations-page";
import { languages, supportedLanguage } from "@/lib/languages";
import { loadTranslations } from "@/lib/localization";
import { organizationsCopy } from "@/lib/organizations-content";
import { organizationsRoutes } from "@/lib/organizations-page";
import { createPublicPageMetadata } from "@/lib/site-metadata";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return languages.filter((language) => language !== "en").map((language) => ({ locale: language.toLowerCase() }));
}

async function organizationsLanguage(params: Props["params"]) {
  const { locale } = await params;
  const language = supportedLanguage(locale);
  if (!language || language === "en") notFound();
  return language;
}

export async function generateMetadata({ params }: Props) {
  const language = await organizationsLanguage(params);
  return createPublicPageMetadata({
    title: organizationsCopy[language].title,
    description: organizationsCopy[language].description,
    path: organizationsRoutes[language],
    languages: { ...organizationsRoutes, "x-default": organizationsRoutes.en },
  });
}

export default async function Page({ params }: Props) {
  const language = await organizationsLanguage(params);
  const dictionary = await loadTranslations(language);
  return (
    <LocaleBoundary language={language} dictionary={dictionary}>
      <OrganizationsPage language={language} />
    </LocaleBoundary>
  );
}
