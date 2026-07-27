import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/directory";

// /izvajalci/kontakt je sledena preusmeritev na mailto — če jo iskalniki
// obiskujejo, se števec povpraševanj napolni s klici robotov.
const disallowedPaths = ["/admin", "/dashboard", "/api", "/izvajalci/kontakt"];

export default function robots(): MetadataRoute.Robots {
  return {
    host: siteUrl,
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowedPaths,
      },
      {
        userAgent: [
          "OAI-SearchBot",
          "ChatGPT-User",
          "GPTBot",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: "/",
        disallow: disallowedPaths,
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
