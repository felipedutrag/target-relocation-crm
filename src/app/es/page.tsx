import { PublicHome } from "@/components/landing/public-home";
import { getHomeMetadata } from "@/lib/home-metadata";

export const revalidate = 300;
export const metadata = getHomeMetadata("es");

export default function HomePage() {
  return <PublicHome locale="es" />;
}
