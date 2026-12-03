import { SITE_URL } from "@/lib/site-url";

export const ORGANIZATION_ID = SITE_URL + "/#organization";
export const ORGANIZATION_LOGO = SITE_URL + "/target-logo.png";
export const KLAUS_ROLE = "Diretor Comercial, Target Relocation";
const klausLinkedIn = process.env.TARGET_KLAUS_LINKEDIN_URL;

export const KLAUS_PERSON = {
  "@type": "Person",
  name: "Klaus Duailibi",
  jobTitle: KLAUS_ROLE,
  ...(klausLinkedIn ? { url: klausLinkedIn, sameAs: [klausLinkedIn] } : {}),
};

export function articleAuthor(name: string, role: string) {
  if (name !== KLAUS_PERSON.name) return { "@type": "Person", name, jobTitle: role };
  const legacyRole = !role || /^(?:Equipe Target Relocation|Target Relocation|Diretor\s*[•–-]\s*Target Relocation)$/i.test(role.trim());
  return { ...KLAUS_PERSON, jobTitle: legacyRole ? KLAUS_ROLE : role };
}

export const TARGET_AFFILIATIONS = {
  description: "Consultoria brasileira de imigração corporativa e relocation para multinacionais.",
  foundingDate: "2011-11-24",
  areaServed: [
    { "@type": "Country", name: "Brasil" },
    { "@type": "Place", name: "América Latina" },
  ],
  founder: [
    KLAUS_PERSON,
    { "@type": "Person", name: "Gisele Mitidiero", jobTitle: "Diretora de Operações, Target Relocation" },
  ],
  memberOf: {
    "@type": "Organization",
    name: "EuRA — European Relocation Association",
    url: "https://www.eura-relocation.com/",
  },
  knowsAbout: ["Imigração corporativa", "Vistos de trabalho", "Autorização de residência", "Relocation", "Global mobility"],
  sameAs: [
    "https://www.linkedin.com/company/targetrelocation",
    process.env.TARGET_INSTAGRAM_URL,
    process.env.TARGET_EURA_PROFILE_URL,
  ].filter(Boolean),
};
