import type { MetadataRoute } from "next";
import { getPublishedBlogIndex } from "@/lib/blog-queries";

export const dynamic = "force-dynamic";

import { SITE_URL } from "@/lib/site-url";
import { HOME_LANGUAGES } from "@/lib/home-metadata";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPublishedBlogIndex("pt");
  const now = new Date();

  const baseEntries: MetadataRoute.Sitemap = [
    ...["/", "/en", "/es"].map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 1.0,
      alternates: { languages: HOME_LANGUAGES },
    })),
    ...["/blog", "/en/blog", "/es/blog"].map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.9,
      alternates: {
        languages: {
          "pt-BR": `${SITE_URL}/blog`,
          "en-US": `${SITE_URL}/en/blog`,
          "es-MX": `${SITE_URL}/es/blog`,
          "x-default": `${SITE_URL}/blog`,
        },
      },
    })),
  ];

  const articleEntries: MetadataRoute.Sitemap = [];
  for (const p of posts) {
    const ptUrl = `${SITE_URL}${p.canonical_path || `/${p.slug}`}`;
    const enUrl = `${SITE_URL}/en/${p.en_slug || p.slug}`;
    const esUrl = `${SITE_URL}/es/${p.es_slug || p.slug}`;
    const lastMod = p.updated_at ? new Date(p.updated_at) : now;

    const hasEn = p.has_en_translation;
    const hasEs = p.has_es_translation;

    const languages: Record<string, string> = { "pt-BR": ptUrl, "x-default": ptUrl };
    if (hasEn) languages["en-US"] = enUrl;
    if (hasEs) languages["es-MX"] = esUrl;

    articleEntries.push({
      url: ptUrl,
      lastModified: lastMod,
      changeFrequency: "weekly",
      priority: 0.8,
      alternates: { languages },
    });

    if (hasEn) {
      articleEntries.push({
        url: enUrl,
        lastModified: lastMod,
        changeFrequency: "weekly",
        priority: 0.75,
        alternates: { languages },
      });
    }

    if (hasEs) {
      articleEntries.push({
        url: esUrl,
        lastModified: lastMod,
        changeFrequency: "weekly",
        priority: 0.75,
        alternates: { languages },
      });
    }
  }

  return [...baseEntries, ...articleEntries];
}
