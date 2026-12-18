import { loadTranslations, translateForLanguage } from "@/lib/localization";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { blogCopy } from "@/lib/blog-copy";
import { dateTimeFormat, isRtlLanguage, languageLocale, languageRoutes, type Language } from "@/lib/languages";
import { createPrivatePageMetadata, createPublicPageMetadata } from "@/lib/site-metadata";
import { blogList, blogPageNumber, blogPath, getBlogPost } from "@/lib/wordpress-blog";
import { LocaleBoundary } from "./language-provider";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export type BlogSearchParams = Promise<{ page?: string | string[] }>;

function pageHref(language: Language, page: number) {
  const path = blogPath(language);
  return page > 1 ? `${path}?page=${page}` as const : path;
}

export async function blogIndexMetadata(language: Language, searchParams: BlogSearchParams): Promise<Metadata> {
  const page = blogPageNumber((await searchParams).page);
  const { posts } = await blogList(language, page).catch(() => ({ posts: [] }));
  const copy = blogCopy[language];
  const options = { title: copy.title, description: copy.intro, path: pageHref(language, page) };
  return posts.length ? createPublicPageMetadata(options) : createPrivatePageMetadata(options);
}

export async function blogArticleMetadata(language: Language, slug: string): Promise<Metadata> {
  const article = await getBlogPost(language, slug);
  if (!article) notFound();
  const metadata = createPublicPageMetadata({ title: article.title, description: article.excerpt.slice(0, 200) || blogCopy[language].intro, path: blogPath(language, article.slug) });
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: article.published,
      modifiedTime: article.updated,
      ...(article.featuredImage && { images: [article.featuredImage] }),
    },
  };
}

function ArticleDate({ language, date }: { language: Language; date: string }) {
  return <time dateTime={date}>{dateTimeFormat(languageLocale(language), { dateStyle: "long", timeZone: "UTC" }).format(new Date(date))}</time>;
}

async function BlogFrame({ language, children }: { language: Language; children: React.ReactNode }) {
  return (
    <LocaleBoundary language={language} dictionary={await loadTranslations(language)}>
      <main className="inner-page public-learning-page blog-page" lang={language} dir={isRtlLanguage(language) ? "rtl" : "ltr"}>
        <SiteHeader language={language} languageRoutes={languageRoutes("/blog")} />
        {children}
        <SiteFooter language={language} />
      </main>
    </LocaleBoundary>
  );
}

export async function BlogIndex({ language, searchParams }: { language: Language; searchParams: BlogSearchParams }) {
  const page = blogPageNumber((await searchParams).page);
  const result = await blogList(language, page).catch(() => null);
  const { posts, totalPages } = result ?? { posts: [], totalPages: 0 };
  if (result && page > 1 && !posts.length) notFound();
  if (!result) await loadTranslations(language);
  const copy = blogCopy[language];
  return (
    <BlogFrame language={language}>
      <section className="public-learning-hero blog-index-hero">
        <div className="public-learning-hero-copy"><h1>{copy.title}</h1><p>{copy.intro}</p></div>
      </section>
      <section className="public-learning-library" aria-label={copy.title}>
        {!result ? (
          <p role="status">
            <a href={pageHref(language, page)}>{translateForLanguage(language, "Something went wrong. Please try again.", "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.")}</a>
          </p>
        ) : posts.length ? (
          <div className="public-learning-card-grid">
            {posts.map(post => (
              <article className="public-learning-card blog-card" key={post.slug}>
                <ArticleDate language={language} date={post.published} />
                <h2><a href={blogPath(language, post.slug)}>{post.title}</a></h2>
                {post.excerpt && <p>{post.excerpt}</p>}
              </article>
            ))}
          </div>
        ) : <p>{copy.empty}</p>}
        {totalPages > 1 && (
          <nav className="blog-page-navigation" aria-label={copy.title}>
            {page > 1 && <a href={pageHref(language, page - 1)} rel="prev">{copy.previous}</a>}
            {page < totalPages && <a href={pageHref(language, page + 1)} rel="next">{copy.next}</a>}
          </nav>
        )}
      </section>
    </BlogFrame>
  );
}

export async function BlogArticle({ language, slug }: { language: Language; slug: string }) {
  const article = await getBlogPost(language, slug);
  if (!article) notFound();
  await loadTranslations(language);
  const cover = article.featuredImage;
  return (
    <BlogFrame language={language}>
      <article className="public-learning-article" data-analytics-blog-post={article.slug}>
        <header className="public-learning-article-hero">
          <a className="public-learning-back" href={blogPath(language)}>{blogCopy[language].title}</a>
          <h1>{article.title}</h1>
          <p><ArticleDate language={language} date={article.published} /></p>
        </header>
        {cover && !article.html.includes(cover.url) && (
          // eslint-disable-next-line @next/next/no-img-element -- WordPress hosts the original image.
          <img className="blog-featured-image" src={cover.url} alt={cover.alt} width={cover.width} height={cover.height} decoding="async" referrerPolicy="no-referrer" />
        )}
        <div className="blog-article-content" dangerouslySetInnerHTML={{ __html: article.html }} />
      <div className="about-story-actions article-actions"><a className="button button-outline" href={"/demo?lang="+language}>{translateForLanguage(language,"Demo","نسخه نمایشی")}</a><a className="button button-primary" href={"/join?lang="+language}>{translateForLanguage(language,"Try it free","رایگان امتحان کنید")}</a></div>
      </article>
    </BlogFrame>
  );
}
