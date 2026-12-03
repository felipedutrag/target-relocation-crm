import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import { ORGANIZATION_LOGO } from "@/lib/target-organization";
import type { LandingLocale } from "@/components/landing/landing-translations";

export const HOME_PATHS = { pt: "/", en: "/en", es: "/es" } as const;

export const HOME_LANGUAGES = {
  "pt-BR": SITE_URL + "/",
  "en-US": SITE_URL + "/en",
  "es": SITE_URL + "/es",
  "x-default": SITE_URL + "/",
};

const descriptions = {
  pt: "Assessoria especializada em imigração corporativa, vistos de trabalho e relocation executivo para empresas.",
  en: "Corporate immigration, work visas and executive relocation services for companies in Brazil and the Americas.",
  es: "Servicios de inmigración corporativa, visas de trabajo y reubicación ejecutiva para empresas en Brasil y América.",
};

const titles = {
  pt: "Target Relocation | Imigração Corporativa e Relocation",
  en: "Target Relocation | Corporate Immigration and Relocation",
  es: "Target Relocation | Inmigración Corporativa y Reubicación",
};

export function getHomeMetadata(locale: LandingLocale): Metadata {
  return {
    title: titles[locale],
    description: descriptions[locale],
    alternates: { canonical: SITE_URL + HOME_PATHS[locale], languages: HOME_LANGUAGES },
    openGraph: {
      type: "website",
      siteName: "Target Relocation",
      title: titles[locale],
      description: descriptions[locale],
      url: SITE_URL + HOME_PATHS[locale],
      images: [{ url: ORGANIZATION_LOGO, alt: "Target Relocation" }],
    },
    twitter: {
      card: "summary_large_image",
      title: titles[locale],
      description: descriptions[locale],
      images: [ORGANIZATION_LOGO],
    },
  };
}
