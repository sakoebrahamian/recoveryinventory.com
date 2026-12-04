import { BlogArticle, blogArticleMetadata } from "@/components/recovery/blog-pages";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  return blogArticleMetadata("en", (await params).slug);
}

export default async function BlogPostPage({ params }: Props) {
  return <BlogArticle language="en" slug={(await params).slug} />;
}
