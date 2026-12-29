import type { MetadataRoute } from "next";
import { languages } from "@/lib/languages";
import {
  learningLanguageRoutes,
  publicLearningTopics,
} from "@/lib/public-learning";
import { SITE_URL } from "@/lib/site-metadata";
import { aboutLanguageRoutes } from "@/lib/about-content";
import { contactRoutes } from "@/lib/contact";
import { comparisonLanguageRoutes, comparisonReviewedDate, productComparisons } from "@/lib/product-comparisons";
import { step10AppRoutes } from "@/lib/step10-app-content";
import { siteMapRoutes } from "@/lib/site-map";
import { organizationsRoutes } from "@/lib/organizations-page";

export default function sitemap(): MetadataRoute.Sitemap {
  const corePages: MetadataRoute.Sitemap = [
    { url: SITE_URL + "/pricing", changeFrequency: "monthly", priority: 0.9 },
    {
      url: SITE_URL,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/demo`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/flip-side`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/privacy`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${SITE_URL}/terms`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  const hubRoutes = learningLanguageRoutes();
  const learningPages: MetadataRoute.Sitemap = languages.flatMap((language) => [
    {
      url: `${SITE_URL}${hubRoutes[language]}`,
      changeFrequency: "monthly" as const,
      priority: 0.75,
      alternates: {
        languages: {
          ...Object.fromEntries(languages.map(language => [language, `${SITE_URL}${hubRoutes[language]}`])),
          "x-default": `${SITE_URL}${hubRoutes.en}`,
        },
      },
    },
    ...publicLearningTopics.map((topic) => {
      const routes = learningLanguageRoutes(topic.slug);
      return {
        url: `${SITE_URL}${routes[language]}`,
        changeFrequency: "monthly" as const,
        priority: 0.65,
        alternates: {
          languages: {
            ...Object.fromEntries(languages.map(language => [language, `${SITE_URL}${routes[language]}`])),
            "x-default": `${SITE_URL}${routes.en}`,
          },
        },
      };
    }),
  ]);

  const aboutPages: MetadataRoute.Sitemap = languages.map((language) => ({
    url: `${SITE_URL}${aboutLanguageRoutes[language]}`,
    changeFrequency: "monthly",
    priority: 0.5,
    alternates: {
      languages: {
        ...Object.fromEntries(languages.map(language => [language, `${SITE_URL}${aboutLanguageRoutes[language]}`])),
        "x-default": `${SITE_URL}${aboutLanguageRoutes.en}`,
      },
    },
  }));

  const comparisonPages: MetadataRoute.Sitemap = languages.flatMap(language => [undefined, ...productComparisons.map(item => item.slug)].map(slug => {
    const routes = comparisonLanguageRoutes(slug);
    return {
      url: `${SITE_URL}${routes[language]}`,
      lastModified: comparisonReviewedDate,
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: { languages: {
        ...Object.fromEntries(languages.map(language => [language, `${SITE_URL}${routes[language]}`])),
        "x-default": `${SITE_URL}${routes.en}`,
      } },
    };
  }));

  const step10AppPages: MetadataRoute.Sitemap = languages.map(language => ({
    url: `${SITE_URL}${step10AppRoutes[language]}`, changeFrequency: "monthly", priority: 0.75,
    alternates: { languages: Object.fromEntries(Object.entries({ ...step10AppRoutes, "x-default": step10AppRoutes.en }).map(([key, path]) => [key, `${SITE_URL}${path}`])) },
  }));
  const contactPages: MetadataRoute.Sitemap = languages.map((language) => ({
    url: `${SITE_URL}${contactRoutes[language]}`,
    changeFrequency: "yearly",
    priority: 0.4,
    alternates: {
      languages: Object.fromEntries(Object.entries({ ...contactRoutes, "x-default": contactRoutes.en }).map(([key, path]) => [key, `${SITE_URL}${path}`])),
    },
  }));
  const organizationsPages: MetadataRoute.Sitemap = languages.map((language) => ({
    url: `${SITE_URL}${organizationsRoutes[language]}`,
    changeFrequency: "monthly",
    priority: 0.8,
    alternates: {
      languages: Object.fromEntries(Object.entries({ ...organizationsRoutes, "x-default": organizationsRoutes.en }).map(([key, path]) => [key, `${SITE_URL}${path}`])),
    },
  }));
  const siteMapPages: MetadataRoute.Sitemap = languages.map((language) => ({
    url: `${SITE_URL}${siteMapRoutes[language]}`,
    changeFrequency: "monthly",
    priority: 0.3,
    alternates: {
      languages: Object.fromEntries(Object.entries({ ...siteMapRoutes, "x-default": siteMapRoutes.en }).map(([key, path]) => [key, `${SITE_URL}${path}`])),
    },
  }));
  return [...corePages, ...learningPages, ...aboutPages, ...comparisonPages, ...step10AppPages, ...contactPages, ...organizationsPages, ...siteMapPages];
}
