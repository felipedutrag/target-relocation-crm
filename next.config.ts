import type { NextConfig } from "next";
import { LEGACY_REDIRECTS } from "./src/lib/legacy-redirects";
import { CONSOLIDATED_BLOG_REDIRECTS } from "./src/lib/consolidated-blog-redirects";

const CANONICAL = "https://targetrelocation.com.br";
const RAILWAY_HOST = "target-relocation-crm-production.up.railway.app";

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  serverExternalPackages: ["node:sqlite"],
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [400, 640, 750, 828, 1080, 1200],
    imageSizes: [64, 128, 256, 384, 400],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "vjusbszsrfigogalwdbg.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      // www -> dominio canonico (consolida SEO)
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.targetrelocation.com.br" }],
        destination: `${CANONICAL}/:path*`,
        permanent: true,
      },
      // Dominio do Railway -> dominio canonico (APIs MCP/OAuth continuam acessiveis)
      {
        source: "/:path((?!api/|oauth/|\\.well-known/|_next/).*)",
        has: [{ type: "host", value: RAILWAY_HOST }],
        destination: `${CANONICAL}/:path`,
        permanent: true,
      },
      ...CONSOLIDATED_BLOG_REDIRECTS.map(([source, destination]) => ({ source, destination, statusCode: 301 })),
      ...LEGACY_REDIRECTS.map(({ source, destination }) => ({ source, destination, statusCode: 301 })),
    ];
  },
  async headers() {
    return [
      // Nunca indexar o dominio tecnico do Railway
      {
        source: "/:path*",
        has: [{ type: "host", value: RAILWAY_HOST }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;