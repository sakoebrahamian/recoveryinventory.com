import { notFound } from "next/navigation";
import { ContactPage } from "@/components/recovery/contact-page";
import { LocaleBoundary } from "@/components/recovery/language-provider";
import { contactCopy, contactRoutes } from "@/lib/contact";
import { languages, supportedLanguage } from "@/lib/languages";
import { loadTranslations } from "@/lib/localization";
import { createPublicPageMetadata } from "@/lib/site-metadata";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return languages.filter((language) => language !== "en").map((language) => ({ locale: language.toLowerCase() }));
}

async function contactLanguage(params: Props["params"]) {
  const { locale } = await params;
  const language = supportedLanguage(locale);
  if (!language || language === "en") notFound();
  return language;
}

export async function generateMetadata({ params }: Props) {
  const language = await contactLanguage(params);
  await loadTranslations(language);
  return createPublicPageMetadata({
    ...contactCopy(language),
    path: contactRoutes[language],
    languages: { ...contactRoutes, "x-default": contactRoutes.en },
  });
}

export default async function Page({ params }: Props) {
  const language = await contactLanguage(params);
  const dictionary = await loadTranslations(language);
  return (
    <LocaleBoundary language={language} dictionary={dictionary}>
      <ContactPage language={language} />
    </LocaleBoundary>
  );
}
