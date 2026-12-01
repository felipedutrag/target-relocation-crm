import type { Metadata } from "next";
import { buildArticleMetadata, renderArticlePage } from "@/components/blog/blog-route-helpers";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildArticleMetadata(slug, "pt");
}

export default async function RootSlugArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return renderArticlePage(slug, "pt");
}
