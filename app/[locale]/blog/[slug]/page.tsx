import { notFound } from "next/navigation";
import { BlogArticle, blogArticleMetadata } from "@/components/recovery/blog-pages";
import { supportedLanguage } from "@/lib/languages";

type Props = { params: Promise<{ locale: string; slug: string }> };
export const dynamic = "force-dynamic";

async function getArticleRoute(params: Props["params"]) {
  const { locale, slug } = await params;
  const language = supportedLanguage(locale);
  if (!language || language === "en" || locale !== language.toLowerCase()) notFound();
  return { language, slug };
}

export async function generateMetadata({ params }: Props) {
  const { language, slug } = await getArticleRoute(params);
  return blogArticleMetadata(language, slug);
}

export default async function LocalizedBlogPostPage({ params }: Props) {
  const { language, slug } = await getArticleRoute(params);
  return <BlogArticle language={language} slug={slug} />;
}
