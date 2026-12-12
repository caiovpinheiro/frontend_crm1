import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { isPublicSiteHost, publicSiteOrigin } from "@/lib/public-site";

/** /sitemap.xml: só no apex público; nos demais hosts sai vazio. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host");
  if (!isPublicSiteHost(host)) return [];
  const origin = publicSiteOrigin();
  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/politica-de-privacidade`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
