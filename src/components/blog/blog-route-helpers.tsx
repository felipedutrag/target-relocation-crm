import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BlogSiteChrome } from "@/components/blog/blog-site-chrome";
import { BlogListClient } from "@/components/blog/blog-list-client";
import { BlogArticleView } from "@/components/blog/blog-article-view";
import {
  getPublishedBlogIndex,
  getPublishedPostBySlug,
  type BlogLocale,
} from "@/lib/blog-queries";

import { SITE_URL } from "@/lib/site-url";
import { ORGANIZATION_LOGO } from "@/lib/target-organization";

const INDEX_COPY: Record<
  BlogLocale,
  {
    badge: string;
    heading: string;
    subheading: string;
    seoTitle: string;
    seoDescription: string;
  }
> = {
  pt: {
    badge: "Imigração Corporativa & Global Mobility",
    heading: "Guias técnicos e artigos para decisões de RH e mobilidade internacional.",
    subheading:
      "Acervo completo de artigos sobre vistos de trabalho (RN 02/2017, RN 03/2017, RN 11/2017), Residência Mercosul, Ministério do Trabalho (MTE), Polícia Federal, Relocation no Brasil e vistos corporativos globais.",
    seoTitle: "Blog & Guias Técnicos de Imigração Corporativa | Target Relocation",
    seoDescription:
      "Artigos e guias técnicos sobre vistos de trabalho no Brasil, Residência Mercosul, MTE, Polícia Federal e Global Mobility assinados pela Target Relocation.",
  },
  en: {
    badge: "Corporate Immigration & Global Mobility",
    heading: "Technical guides for HR and Global Mobility decisions in Brazil and the Americas.",
    subheading:
      "Complete library covering work visas, Mercosur residency, Ministry of Labor (MTE), Federal Police (RNM), executive relocation in Brazil, and cross-border immigration compliance.",
    seoTitle: "Corporate Immigration & Global Mobility Blog | Target Relocation",
    seoDescription:
      "Technical guides for multinationals covering Brazilian work visas, Mercosur residency, Federal Police registration, and executive relocation.",
  },
  es: {
    badge: "Inmigración Corporativa y Movilidad Global",
    heading: "Guías técnicas para decisiones de RRHH y movilidad ejecutiva en Brasil y América.",
    subheading:
      "Biblioteca completa de artículos sobre visas de trabajo, Residencia Mercosur, Ministerio de Trabajo (MTE), Policía Federal y traslado corporativo de ejecutivos.",
    seoTitle: "Blog Técnico de Inmigración Corporativa y Movilidad | Target Relocation",
    seoDescription:
      "Artículos técnicos para empresas multinacionales sobre visas de trabajo en Brasil, Residencia Mercosur, MTE y traslado de ejecutivos.",
  },
};

export function getIndexMetadata(locale: BlogLocale): Metadata {
  const c = INDEX_COPY[locale];
  const path = locale === "en" ? "/en/blog" : locale === "es" ? "/es/blog" : "/blog";
  const social = { title: c.seoTitle, description: c.seoDescription };
  return {
    title: c.seoTitle,
    description: c.seoDescription,
    openGraph: {
      ...social,
      type: "website",
      siteName: "Target Relocation",
      url: SITE_URL + path,
      images: [{ url: ORGANIZATION_LOGO, alt: "Target Relocation" }],
    },
    twitter: { ...social, card: "summary_large_image", images: [ORGANIZATION_LOGO] },
    alternates: {
      canonical: `${SITE_URL}${path}`,
      languages: {
        "pt-BR": `${SITE_URL}/blog`,
        "en-US": `${SITE_URL}/en/blog`,
        "es": `${SITE_URL}/es/blog`,
        "x-default": `${SITE_URL}/blog`,
      },
    },
  };
}

export async function renderBlogIndexPage(locale: BlogLocale) {
  const posts = await getPublishedBlogIndex(locale);
  const c = INDEX_COPY[locale];

  return (
    <BlogSiteChrome
      locale={locale}
      alternateHrefs={{ pt: "/blog", en: "/en/blog", es: "/es/blog" }}
    >
      <section className="border-b border-zinc-200/80 bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-4">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] sm:text-xs font-medium text-zinc-700">
            <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" />
            <span className="truncate">{c.badge}</span>
          </div>
          <h1 className="max-w-3xl text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-950 leading-snug">
            {c.heading}
          </h1>
          <p className="max-w-2xl text-xs sm:text-[13px] leading-relaxed text-zinc-600">{c.subheading}</p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <BlogListClient posts={posts} locale={locale} />
      </main>
    </BlogSiteChrome>
  );
}

export async function buildArticleMetadata(slug: string, locale: BlogLocale): Promise<Metadata> {
  const found = await getPublishedPostBySlug(slug, locale);
  if (!found) {
    return { title: "Artigo não encontrado | Target Relocation" };
  }
  const { post } = found;
  const ptPath = post.canonical_path || `/${post.slug}`;
  const enPath = `/en/${post.en_slug || post.slug}`;
  const esPath = `/es/${post.es_slug || post.slug}`;

  const hasEn = post.has_en_translation;
  const hasEs = post.has_es_translation;
  const isUntranslatedLocale =
    (locale === "en" && !hasEn) || (locale === "es" && !hasEs);

  // Untranslated EN/ES URLs must canonicalize to the PT version and stay out of hreflang
  const canonicalPath = isUntranslatedLocale
    ? ptPath
    : locale === "en"
      ? enPath
      : locale === "es"
        ? esPath
        : ptPath;

  const languages: Record<string, string> = {
    "pt-BR": `${SITE_URL}${ptPath}`,
    "x-default": `${SITE_URL}${ptPath}`,
  };
  if (hasEn) {
    languages["en-US"] = `${SITE_URL}${enPath}`;
  }
  if (hasEs) {
    languages["es"] = `${SITE_URL}${esPath}`;
  }

  const includeHreflang = !isUntranslatedLocale;

  return {
    title: post.seo_title || post.title,
    description: post.seo_description || post.direct_answer.slice(0, 158),
    ...(isUntranslatedLocale ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: `${SITE_URL}${canonicalPath}`,
      ...(includeHreflang ? { languages } : {}),
    },
    openGraph: {
      title: post.seo_title || post.title,
      description: post.seo_description || post.direct_answer.slice(0, 158),
      type: "article",
      url: `${SITE_URL}${canonicalPath}`,
      publishedTime: post.published_at || undefined,
      modifiedTime: post.updated_at,
      images: post.featured_image_url ? [{ url: post.featured_image_url, alt: post.featured_image_alt || post.title }] : undefined,
    },
    twitter: {
      card: post.featured_image_url ? "summary_large_image" : "summary",
      title: post.seo_title || post.title,
      description: post.seo_description || post.direct_answer.slice(0, 158),
      images: post.featured_image_url ? [post.featured_image_url] : undefined,
    },
  };
}

export async function renderArticlePage(slug: string, locale: BlogLocale) {
  const found = await getPublishedPostBySlug(slug, locale);
  if (!found) {
    notFound();
  }
  if ((locale === "en" && !found.post.has_en_translation) ||
      (locale === "es" && !found.post.has_es_translation)) {
    permanentRedirect(found.post.canonical_path);
  }
  return <BlogArticleView post={found.post} related={found.related} locale={locale} />;
}
