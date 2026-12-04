import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-metadata";
import { wordpressBlogConfigured } from "@/lib/wordpress-blog";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/api/",
    },
    sitemap: wordpressBlogConfigured()
      ? [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/blog/sitemap.xml`]
      : `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

