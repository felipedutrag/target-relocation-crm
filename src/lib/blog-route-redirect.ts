import { hasLocaleTranslation } from "@/lib/blog-queries";
import {
  getLocalizedHref, getPtCanonicalPath, publicBlogSlugs, storedBlogSlugs,
} from "@/lib/blog-slugs";
import { createPublicClient } from "@/lib/supabase/server";

const reserved = new Set([
  "blog", "en", "es", "crm", "login", "obrigado", "privacy-policy", "politica-de-privacidade",
  "pagina-b2b-cloned-3393", "seu-visto-para-os-eua", "seu-visto-para-os-eua-cloned-negocios",
]);

export async function getBlogRedirect(path: string): Promise<string | null> {
  const match = /^\/(?:(blog|en|es)\/)?([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
  if (!match || reserved.has(match[2])) return null;
  const [, prefix, slug] = match;
  const locale = prefix === "en" || prefix === "es" ? prefix : "pt";
  const slugs = storedBlogSlugs(slug);

  try {
    const supabase = createPublicClient();
    const columns = "slug, en_slug, es_slug, canonical_path, wp_post_id, title, question_headline, translations_json";
    const posts = () => supabase.from("blog_posts").select(columns).eq("status", "published");
    const exact = locale === "pt"
      ? posts().in("slug", slugs)
      : posts().or(`slug.in.(${slugs.join(",")}),${locale}_slug.in.(${slugs.join(",")})`);
    const { data: candidates, error } = await exact.limit(5);
    if (error) return null;
    let row = candidates?.find(post => locale !== "pt" && post[`${locale}_slug`] === slug)
      || candidates?.find(post => post.slug === slug)
      || candidates?.at(0);

    if (!row) {
      const { data } = await posts()
        .contains("translations_json", { _slug_history: { [path]: true } })
        .order("updated_at", { ascending: false }).limit(1).maybeSingle();
      row = data ?? undefined;
    }
    if (!row) return null;

    const post = publicBlogSlugs(row);
    const pt = getPtCanonicalPath(post);
    const translated = locale !== "pt" && hasLocaleTranslation(post.translations_json, locale, [post.title, post.question_headline]);
    const destination = translated ? getLocalizedHref(post, locale) : pt;
    return destination !== path && /^\/(?:(?:blog|en|es)\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(destination)
      ? destination
      : null;
  } catch {
    return null;
  }
}
