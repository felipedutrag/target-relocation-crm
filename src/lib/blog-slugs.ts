const worldCupSlugs = {
  slug: "copa-do-mundo-2026-visto-eua-canada-mexico",
  en_slug: "world-cup-2026-visa-usa-canada-mexico",
  es_slug: "copa-mundial-2026-visa-eeuu-canada-mexico",
};
const worldCupLegacySlug = "elementor-4185";

export function storedBlogSlugs(slug: string): string[] {
  return Object.values(worldCupSlugs).includes(slug) ? [slug, worldCupLegacySlug] : [slug];
}

export type BlogSlugFields = {
  slug: string;
  en_slug?: string | null;
  es_slug?: string | null;
  canonical_path?: string | null;
  wp_post_id?: number | null;
};

export function publicBlogSlugs<T extends BlogSlugFields>(row: T) {
  if (row.slug !== worldCupLegacySlug) return row;
  return {
    ...row,
    ...worldCupSlugs,
    canonical_path: `/${worldCupSlugs.slug}`,
    en_slug: row.en_slug && row.en_slug !== worldCupLegacySlug ? row.en_slug : worldCupSlugs.en_slug,
    es_slug: row.es_slug && row.es_slug !== worldCupLegacySlug ? row.es_slug : worldCupSlugs.es_slug,
  };
}

export function getPtCanonicalPath(row: BlogSlugFields): string {
  const canonical = row.canonical_path?.trim();
  if (canonical && /^\/(?:blog\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(canonical)) return canonical;
  return row.wp_post_id ? `/${row.slug}` : `/blog/${row.slug}`;
}

export function getLocalizedHref(row: BlogSlugFields, locale: "pt" | "en" | "es"): string {
  if (locale === "en") return `/en/${row.en_slug || row.slug}`;
  if (locale === "es") return `/es/${row.es_slug || row.slug}`;
  return getPtCanonicalPath(row);
}

export function blogSlugHistory(current: BlogSlugFields, updated: BlogSlugFields, previous: unknown) {
  const history: Record<string, true> = { ...(previous && typeof previous === "object" && !Array.isArray(previous) ? previous : {}) };
  if (current.slug !== updated.slug) {
    history[`/${current.slug}`] = true;
    history[`/blog/${current.slug}`] = true;
  }
  for (const locale of ["en", "es"] as const) {
    const oldPath = getLocalizedHref(current, locale);
    if (oldPath !== getLocalizedHref(updated, locale)) history[oldPath] = true;
  }
  return history;
}
