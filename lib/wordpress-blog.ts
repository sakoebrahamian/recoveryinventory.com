import { env } from "cloudflare:workers";
import { cache } from "react";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { languages, localizedPath, type Language } from "./languages";

const defaultBlogUrl = "https://recovery-inventory-blog-1555060.ingress-bonde.ewp.live";
const pageSize = 12;
const sitemapPageSize = 100;
const maxResponseBytes = 4_000_000;
const renderedField = z.object({ rendered: z.string() });
const postIdentity = z.object({
  slug: z.string(),
  status: z.literal("publish"),
  date_gmt: z.string(),
  modified_gmt: z.string(),
  content: z.object({ protected: z.literal(false) }),
});
const postSummary = postIdentity.extend({ title: renderedField, excerpt: renderedField });
const featuredImageSchema = z.object({
  source_url: z.string().url().startsWith("https://"),
  alt_text: z.string().optional(),
  media_details: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).optional(),
});
const fullPost = postSummary.extend({
  content: renderedField.extend({ protected: z.literal(false) }),
  _embedded: z.object({ "wp:featuredmedia": z.array(z.unknown()).optional() }).optional(),
});
const categorySchema = z.object({ id: z.number().int().positive(), slug: z.string() });

export function blogSlug(value: string) {
  try {
    const decoded = decodeURIComponent(value);
    return /^[\p{L}\p{M}\p{N}_-]{1,200}$/u.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function blogPath(language: Language, slug?: string) {
  return localizedPath(language, slug ? `/blog/${encodeURIComponent(slug)}` : "/blog");
}

export function blogPageNumber(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^\d{1,5}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}

export function wordpressBlogConfigured() {
  return Boolean(blogOrigin());
}

function blogOrigin() {
  const configured = (env.WORDPRESS_BLOG_URL ?? defaultBlogUrl).trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

async function wordpressRecords(resource: "posts" | "categories", query: Record<string, string>) {
  const origin = blogOrigin();
  if (!origin) return { records: [], totalPages: 0 };
  const url = new URL(`${origin}/`);
  url.search = new URLSearchParams({ rest_route: `/wp/v2/${resource}`, ...query }).toString();
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    redirect: "manual",
    // Only the public, published WordPress REST feed is cached. Never forward cookies.
    cf: { cacheEverything: true, cacheTtlByStatus: { "200": 120, "201-599": -1 } },
    signal: AbortSignal.timeout(5000),
  } as RequestInit);
  if (response.status >= 300 && response.status < 400) throw new Error("The WordPress blog URL redirected.");
  if (Number(response.headers.get("content-length")) > maxResponseBytes) throw new Error("WordPress response is too large.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("WordPress returned an empty response.");
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxResponseBytes) {
      await reader.cancel();
      throw new Error("WordPress response is too large.");
    }
    body += decoder.decode(value, { stream: true });
  }
  const data: unknown = JSON.parse(body + decoder.decode());
  if (response.status === 400 && z.object({ code: z.literal("rest_post_invalid_page_number") }).safeParse(data).success) {
    return { records: [], totalPages: 0 };
  }
  if (!response.ok || !Array.isArray(data)) throw new Error("WordPress could not load the blog.");
  const reportedPages = Number(response.headers.get("X-WP-TotalPages"));
  return { records: data as unknown[], totalPages: Number.isSafeInteger(reportedPages) && reportedPages > 0 ? reportedPages : data.length ? 1 : 0 };
}

export const blogCategories = cache(async () => {
  const categorySlugs = languages.map(language => `ri-blog-${language.toLowerCase()}`);
  const { records } = await wordpressRecords("categories", { slug: categorySlugs.join(","), per_page: String(languages.length), _fields: "id,slug" });
  const categories: Partial<Record<Language, number>> = {};
  for (const record of records) {
    const category = categorySchema.safeParse(record);
    if (!category.success) continue;
    const language = languages.find(value => `ri-blog-${value.toLowerCase()}` === category.data.slug);
    if (language) categories[language] = category.data.id;
  }
  return categories;
});

function independentBlogWording(text: string) {
  return text.replace(
    /Recovery Inventory is an independent tool(?:\.\s+It is|,)\s+not affiliated with or endorsed by AA, NA, AAWS, or NAWS\./g,
    "Recovery Inventory is an independent tool.",
  );
}

function plaintext(html: string) {
  // Strip markup first, then decode entities as text for React and metadata.
  const escaped = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return independentBlogWording(escaped.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ")).trim();
}

function utcDate(value: string) {
  const date = new Date(`${value}Z`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function normalizePost(record: z.infer<typeof postSummary>) {
  const slug = blogSlug(record.slug);
  const published = utcDate(record.date_gmt);
  const updated = utcDate(record.modified_gmt);
  const title = plaintext(record.title.rendered);
  if (!slug || !published || !title) return null;
  return { slug, published, updated: updated ?? published, title, excerpt: plaintext(record.excerpt.rendered) };
}

export type BlogPostSummary = NonNullable<ReturnType<typeof normalizePost>>;
export type BlogPost = BlogPostSummary & {
  html: string;
  featuredImage?: { url: string; alt: string; width?: number; height?: number };
};

export function safeBlogHtml(html: string) {
  const sanitized = sanitizeHtml(html, {
    allowedTags: ["p", "br", "hr", "h2", "h3", "h4", "h5", "h6", "strong", "em", "b", "i", "s", "ul", "ol", "li", "a", "blockquote", "pre", "code", "figure", "figcaption", "img", "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td"],
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt", "width", "height", "loading", "decoding", "referrerpolicy"], ol: ["start"], th: ["scope", "colspan", "rowspan"], td: ["colspan", "rowspan"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    allowProtocolRelative: false,
    textFilter: independentBlogWording,
    transformTags: {
      h1: "h2",
      img: (_tag, attributes) => ({
        tagName: "img",
        attribs: { ...attributes, loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" },
      }),
    },
  });

  // Tables have no permitted attributes, so the sanitized opening tag is always <table>.
  return sanitized
    .replaceAll("<table>", '<div class="blog-table-scroll" tabindex="0"><table>')
    .replaceAll("</table>", "</table></div>");
}

const summaryFields = "slug,status,date_gmt,modified_gmt,title,excerpt,content.protected";

export const blogList = cache(async (language: Language, page: number) => {
  const category = (await blogCategories())[language];
  if (!category) return { posts: [], totalPages: 0 };
  const { records, totalPages } = await wordpressRecords("posts", {
    categories: String(category), status: "publish", orderby: "date", order: "desc",
    per_page: String(pageSize), page: String(page), _fields: summaryFields,
  });
  const posts = records.flatMap(record => {
    const parsed = postSummary.safeParse(record);
    const post = parsed.success ? normalizePost(parsed.data) : null;
    return post ? [post] : [];
  });
  return { posts, totalPages };
});

export const getBlogPost = cache(async (language: Language, routeSlug: string): Promise<BlogPost | null> => {
  const slug = blogSlug(routeSlug);
  if (!slug) return null;
  const category = (await blogCategories())[language];
  if (!category) return null;
  const { records } = await wordpressRecords("posts", {
    categories: String(category), status: "publish", slug: encodeURIComponent(slug).toLowerCase(),
    per_page: "1", _embed: "wp:featuredmedia", _fields: `${summaryFields},content.rendered,_links,_embedded`,
  });
  const parsed = fullPost.safeParse(records[0]);
  if (!parsed.success) return null;
  const post = normalizePost(parsed.data);
  if (post?.slug !== slug) return null;
  const media = featuredImageSchema.safeParse(parsed.data._embedded?.["wp:featuredmedia"]?.[0]);
  return {
    ...post,
    html: safeBlogHtml(parsed.data.content.rendered),
    featuredImage: media.success ? { url: media.data.source_url, alt: media.data.alt_text ?? "", ...media.data.media_details } : undefined,
  };
});

export async function blogSitemapEntries() {
  const categories = await blogCategories();
  const entries = await Promise.all(languages.map(async language => {
    const category = categories[language];
    if (!category) return [];
    const posts: { path: string; updated?: string }[] = [];
    let page = 1;
    let lastPage = 1;
    while (page <= lastPage) {
      const { records, totalPages } = await wordpressRecords("posts", {
        categories: String(category), status: "publish", orderby: "id", order: "asc",
        per_page: String(sitemapPageSize), page: String(page), _fields: "slug,status,date_gmt,modified_gmt,content.protected",
      });
      for (const record of records) {
        const parsed = postIdentity.safeParse(record);
        if (!parsed.success) continue;
        const slug = blogSlug(parsed.data.slug);
        if (slug) posts.push({ path: blogPath(language, slug), updated: utcDate(parsed.data.modified_gmt) ?? undefined });
      }
      lastPage = totalPages;
      page += 1;
    }
    return posts.length ? [{ path: blogPath(language) }, ...posts] : [];
  }));
  return entries.flat();
}
