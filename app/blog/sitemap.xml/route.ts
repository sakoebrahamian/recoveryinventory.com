import { SITE_URL } from "@/lib/site-metadata";
import { blogSitemapEntries } from "@/lib/wordpress-blog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const entries = await blogSitemapEntries();
    const urls = entries.map(({ path, updated }) => `<url><loc>${SITE_URL}${path}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ""}</url>`);
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`, {
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  } catch {
    return new Response("The blog sitemap is temporarily unavailable.", { status: 503, headers: { "Retry-After": "120" } });
  }
}
