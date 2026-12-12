import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { isPublicSiteHost, publicSiteOrigin } from "@/lib/public-site";

/**
 * /robots.txt por host. No apex, buscadores e crawlers de IA (Googlebot,
 * Bingbot, OAI-SearchBot, GPTBot, Claude-SearchBot, ClaudeBot, PerplexityBot,
 * Google-Extended…) podem ler a landing e a política de privacidade. Em
 * subdomínios de tenant e ambientes não públicos, nada é indexável.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host");
  if (!isPublicSiteHost(host)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const origin = publicSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
