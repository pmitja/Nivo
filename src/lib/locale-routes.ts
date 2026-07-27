import { englishTradeSlugs, slovenianTradeSlugs } from "@/lib/trade-slugs";

export type Locale = "sl" | "en";

/** Slovenian path → English path. Slovenian is the primary locale and lives at
 * the root; English is mirrored under /en. */
const pathPairs: Array<[sl: string, en: string]> = [
  ["/", "/en"],
  ["/storitve", "/en/services"],
  ["/kako-deluje", "/en/how-it-works"],
  ["/cenik", "/en/pricing"],
  ["/kontakt", "/en/contact"],
  ["/izvajalci", "/en/contractors"],
];

const slToEn = new Map(pathPairs);
const enToSl = new Map(pathPairs.map(([sl, en]) => [en, sl]));

function normalize(pathname: string): string {
  const [path] = pathname.split(/[?#]/);
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

/**
 * The equivalent of `pathname` in `locale`. Pages that exist in only one
 * language fall back to that language's home page, so the switcher never
 * points at a 404. City-level directory pages have no English counterpart and
 * fall back to the English trade page.
 */
export function localeHref(pathname: string, locale: Locale): string {
  const path = normalize(pathname);
  const isEnglish = path === "/en" || path.startsWith("/en/");

  if (locale === "en") {
    if (isEnglish) return path;

    const mapped = slToEn.get(path);
    if (mapped) return mapped;

    const trade = path.match(/^\/izvajalci\/([^/]+)/)?.[1];
    const englishTrade = trade ? englishTradeSlugs[trade] : undefined;
    if (englishTrade) return `/en/contractors/${englishTrade}`;

    return "/en";
  }

  if (!isEnglish) return path;

  const mapped = enToSl.get(path);
  if (mapped) return mapped;

  const trade = path.match(/^\/en\/contractors\/([^/]+)/)?.[1];
  const slovenianTrade = trade ? slovenianTradeSlugs[trade] : undefined;
  if (slovenianTrade) return `/izvajalci/${slovenianTrade}`;

  return "/";
}
