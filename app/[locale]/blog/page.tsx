import { notFound } from "next/navigation";
import { BlogIndex, blogIndexMetadata, type BlogSearchParams } from "@/components/recovery/blog-pages";
import { supportedLanguage } from "@/lib/languages";

type Props = { params: Promise<{ locale: string }>; searchParams: BlogSearchParams };
export const dynamic = "force-dynamic";

async function getLanguage(params: Props["params"]) {
  const { locale } = await params;
  const language = supportedLanguage(locale);
  if (!language || language === "en" || locale !== language.toLowerCase()) notFound();
  return language;
}

export async function generateMetadata({ params, searchParams }: Props) {
  return blogIndexMetadata(await getLanguage(params), searchParams);
}

export default async function LocalizedBlogPage({ params, searchParams }: Props) {
  return <BlogIndex language={await getLanguage(params)} searchParams={searchParams} />;
}
