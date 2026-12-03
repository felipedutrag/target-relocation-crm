export type BlogFaq = Array<{ question: string; answer: string }>;

const htmlEntities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", aacute: "á", eacute: "é",
  iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", iquest: "¿", iexcl: "¡",
};

export function htmlText(value: string): string {
  return value.replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (!code.startsWith("#")) return htmlEntities[code.toLowerCase()] ?? entity;
    const hex = code[1].toLowerCase() === "x";
    const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
  }).replace(/\s+/g, " ").trim();
}

export function extractTranslatedFaq(html: string, locale: "en" | "es"): BlogFaq {
  const faqTitle = locale === "en" ? "frequently asked questions" : "preguntas frecuentes";
  const faq: BlogFaq = [];
  let inFaq = false;
  let question = "";
  for (const [, tag, content] of html.matchAll(/<(h2|h3|p)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const text = htmlText(content);
    switch (tag.toLowerCase()) {
      case "h2":
        inFaq = text.toLowerCase().replace(/\s*\(faq\)\s*:?$/i, "").replace(/:$/, "") === faqTitle;
        question = "";
        break;
      case "h3":
        if (inFaq) question = text;
        break;
      case "p":
        if (inFaq && question && text) {
          faq.push({ question, answer: text });
          question = "";
        }
        break;
    }
  }
  return faq;
}
