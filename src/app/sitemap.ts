import type { MetadataRoute } from "next";

import {
  companyProfilePath,
  getDirectoryCompanies,
  siteUrl,
  trades,
} from "@/lib/directory";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/storitve`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/kako-deluje`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/cenik`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/kontakt`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/en`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/en/services`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/en/how-it-works`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/en/pricing`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/en/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/en/contractors`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/spletna-stran-za-obrtnike`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/spletna-stran-za-krovce`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/izvajalci`, changeFrequency: "weekly", priority: 0.9 },
  ];

  const all = await getDirectoryCompanies().catch(() => []);
  const tradePages: MetadataRoute.Sitemap = trades.map((trade) => ({
    url: `${siteUrl}/izvajalci/${trade.slug}`,
    changeFrequency: "weekly",
    priority: 0.9,
  }));
  const seen = new Set<string>();
  const cityPages: MetadataRoute.Sitemap = [];
  for (const company of all) {
    const path = `/izvajalci/${company.trade.slug}/${company.citySlug}`;
    if (!seen.has(path)) {
      seen.add(path);
      cityPages.push({ url: `${siteUrl}${path}`, changeFrequency: "weekly", priority: 0.8 });
    }
  }
  const companyPages: MetadataRoute.Sitemap = all.map((company) => ({
    url: `${siteUrl}${companyProfilePath(company)}`,
    lastModified: company.updatedAt,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...staticPages, ...tradePages, ...cityPages, ...companyPages];
}
