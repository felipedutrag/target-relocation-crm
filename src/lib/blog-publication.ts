import { revalidateTag } from "next/cache";
import { hasLocaleTranslation, type BlogTranslationBlock } from "@/lib/blog-queries";
import { extractTranslatedFaq, htmlText } from "@/lib/blog-faq";
import { MIN_PUBLISH_WORDS } from "@/lib/editorial-guardrails";

export function refreshPublishedBlog() {
  revalidateTag("blog-posts", { expire: 0 });
}

const completeSentence = /[.!?][”’"')]*$/u;
const marker = /\[\s*(?:imagem|image|imagen)\b|\[\s*(?:\.{3}|…)\s*\]/iu;
const linkChip = /^(?:www\.?|portal de imigração|immigration portal|portal de inmigración)(?:\s*\d+)?$/iu;
const numberedLabel = /^(?:\d{1,2}[.)]|[A-Z][.)])\s+/u;
const allCaps = /^(?:[\p{Lu}\p{M}\p{N}()./&-]+\s+)+[\p{Lu}\p{M}\p{N}()./&-]+:?$/u;
const joinedSentences = /\p{Ll}{2,}[.!?][“"']?\p{Lu}\p{Ll}{2,}/u;

type Article = {
  title?: string | null;
  question_headline?: string | null;
  direct_answer?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  content_html?: string | null;
  content_markdown?: string | null;
  faq_schema_json?: unknown;
  translations_json?: Partial<Record<"en" | "es", BlogTranslationBlock>> | null;
  wp_post_id?: number | null;
};

function paragraphText(value: string) {
  return htmlText(value.replace(/!?(?:\[([^\]\n]+)\]\([^)]+\))/g, "$1")
    .replace(/https?:\/\/[^\s<>)]+/gi, "").replace(/\*\*/g, ""));
}

function findArtifacts(source: string): string | null {
  if (marker.test(source)) return "Remova marcadores de imagem e reticências de preenchimento.";
  if (/^\s*#\s+|<h1\b/im.test(source)) return "Use H2 e H3 dentro do corpo. O título da página já usa H1.";
  const lines = source.replace(/<\/?(?:p|h[2-6]|li|div|br)\b[^>]*>/gi, "\n").split(/\r?\n/);
  const headings = [
    ...Array.from(source.matchAll(/^\s*#{2,6}\s+(.+)$/gm), match => match[1]),
    ...Array.from(source.matchAll(/<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/gi), match => match[1]),
  ].map(paragraphText);
  if (headings.some(text => numberedLabel.test(text) || allCaps.test(text))) {
    return "Reescreva os cabeçalhos sem rótulos numerados ou em caixa alta.";
  }
  for (const rawLine of lines) {
    const line = paragraphText(rawLine);
    if (allCaps.test(line) || (/^\s*\*\*.+\*\*\s*$/.test(rawLine) && numberedLabel.test(line))) {
      return "Reescreva os rótulos numerados ou em caixa alta.";
    }
    if (linkChip.test(line)) return "Substitua os chips de link soltos por links em frases com contexto.";
    if (joinedSentences.test(line)) return "Inclua um espaço entre as frases.";
  }
  return null;
}

export function blogPublicationError(post: Article, words: number): string | null {
  if (words < MIN_PUBLISH_WORDS) {
    return `O artigo possui ${words} palavras. O mínimo é ${MIN_PUBLISH_WORDS}.`;
  }

  const source = post.content_html || post.content_markdown || "";
  const artifact = findArtifacts([post.direct_answer, source].filter(Boolean).join("\n"));
  if (artifact) return artifact;
  if (post.wp_post_id) return null;

  const check = (article: Article, locale: "pt" | "en" | "es") => {
    const title = (article.seo_title || "").trim();
    const description = (article.seo_description || "").trim();
    const answer = paragraphText(article.direct_answer || "");
    const sentences = [...new Intl.Segmenter(locale, { granularity: "sentence" }).segment(answer)];
    if (sentences.length < 2 || sentences.length > 3 || !completeSentence.test(answer) || /(?:\.{3}|…)\s*$/u.test(answer)) {
      return "Escreva a resposta direta em duas ou três frases completas.";
    }
    if (!title || title.length > 60) return "O título SEO deve ter até 60 caracteres.";
    if (!description || description.length > 160 || !completeSentence.test(description) || /(?:\.{3}|…)\s*$/u.test(description)) {
      return "A meta description deve ter até 160 caracteres e terminar com uma frase completa.";
    }
    const faq = locale === "pt" ? article.faq_schema_json : extractTranslatedFaq(article.content_html || "", locale);
    if (!Array.isArray(faq) || faq.length < 3 || faq.length > 5 || faq.some(entry =>
      typeof entry?.question !== "string" || !entry.question.trim() ||
      typeof entry?.answer !== "string" || !entry.answer.trim())) {
      return "Inclua três a cinco perguntas e respostas no FAQ.";
    }
    return findArtifacts([title, description, answer, article.content_html || article.content_markdown].filter(Boolean).join("\n"));
  };

  const ptIssue = check(post, "pt");
  if (ptIssue) return ptIssue;
  for (const locale of ["en", "es"] as const) {
    const translation = post.translations_json?.[locale];
    if (!translation || !hasLocaleTranslation(post.translations_json, locale, [post.title, post.question_headline])) {
      return "Complete as traduções em inglês e espanhol antes de publicar.";
    }
    const issue = check(translation, locale);
    if (issue) return `${locale.toUpperCase()} — ${issue}`;
  }
  return null;
}
