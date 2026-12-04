import { BlogIndex, blogIndexMetadata, type BlogSearchParams } from "@/components/recovery/blog-pages";

export const dynamic = "force-dynamic";

export function generateMetadata({ searchParams }: { searchParams: BlogSearchParams }) {
  return blogIndexMetadata("en", searchParams);
}

export default function BlogPage({ searchParams }: { searchParams: BlogSearchParams }) {
  return <BlogIndex language="en" searchParams={searchParams} />;
}
