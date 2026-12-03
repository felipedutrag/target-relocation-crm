import { TargetLandingPage } from "@/components/landing/target-landing-page";
import type { LandingLocale } from "@/components/landing/landing-translations";
import { getLatestLandingPosts, getPublishedBlogIndex } from "@/lib/blog-queries";
import { SITE_URL } from "@/lib/site-url";
import { ORGANIZATION_ID, ORGANIZATION_LOGO, TARGET_AFFILIATIONS } from "@/lib/target-organization";

export async function PublicHome({ locale }: { locale: LandingLocale }) {
  const posts = locale === "pt"
    ? await getLatestLandingPosts(3)
    : (await getPublishedBlogIndex(locale)).slice(0, 3);
  const organization = {
    "@context": "https://schema.org",
    "@type": ["Organization", "ProfessionalService"],
    "@id": ORGANIZATION_ID,
    ...TARGET_AFFILIATIONS,
    name: "Target Relocation",
    url: SITE_URL + "/",
    logo: ORGANIZATION_LOGO,
    telephone: "+55-11-2594-6276",
    email: "comercial@targetrelocation.com.br",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Av. Adolfo Pinheiro, 2054, sala 404",
      addressLocality: "São Paulo",
      addressRegion: "SP",
      postalCode: "04734-003",
      addressCountry: "BR",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
      }} />
      <TargetLandingPage latestBlogPosts={posts} initialLocale={locale} localizedUrls />
    </>
  );
}
