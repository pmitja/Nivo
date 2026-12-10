import { and, eq, inArray } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { companies, directoryListings, type Company } from "@/db/schema";
import { englishTradeSlugs } from "@/lib/trade-slugs";

export type Trade = {
  slug: string;
  plural: string;
  singular: string;
  searchPhrase: string;
  icon: string;
  intro: string;
  keywords: string[];
};

export const trades: Trade[] = [
  {
    slug: "elektricar",
    plural: "Električarji",
    singular: "električar",
    searchPhrase: "električarja",
    icon: "/directory/elektricar-transparent.webp",
    intro: "Elektroinštalacije, priklopi, meritve in odprava napak.",
    keywords: ["elektri", "elektro"],
  },
  {
    slug: "vodovodar",
    plural: "Vodovodarji",
    singular: "vodovodar",
    searchPhrase: "vodovodarja",
    icon: "/directory/vodovodar-transparent.webp",
    intro: "Vodovodne inštalacije, popravila, adaptacije kopalnic.",
    keywords: ["vodovod", "vodoinstal", "instalater", "instalacij"],
  },
  {
    slug: "krovec",
    plural: "Krovci",
    singular: "krovec",
    searchPhrase: "krovca",
    icon: "/directory/krovec-transparent.webp",
    intro: "Nove strehe, prekrivanje, popravila in kleparska dela.",
    keywords: ["krov", "streh", "klepar"],
  },
  {
    slug: "fasader",
    plural: "Fasaderji",
    singular: "fasader",
    searchPhrase: "fasaderja",
    icon: "/directory/fasader-transparent.webp",
    intro: "Izdelava in obnova fasad ter toplotnih izolacij.",
    keywords: ["fasad", "izolacij"],
  },
  {
    slug: "monter-klim",
    plural: "Monterji klim",
    singular: "monter klimatskih naprav",
    searchPhrase: "monterja klim",
    icon: "/directory/monter-klim-transparent.webp",
    intro: "Montaža, servis in vzdrževanje klimatskih naprav.",
    keywords: ["klim", "hvac", "hlajen", "prezrac", "prezrač"],
  },
  {
    slug: "toplotne-crpalke",
    plural: "Monterji toplotnih črpalk",
    singular: "monter toplotnih črpalk",
    searchPhrase: "monterja toplotnih črpalk",
    icon: "/directory/toplotne-crpalke-transparent.webp",
    intro: "Toplotne črpalke in sodobni ogrevalni sistemi.",
    keywords: ["toplotn", "crpalk", "ogrevan"],
  },
  {
    slug: "soncne-elektrarne",
    plural: "Monterji sončnih elektrarn",
    singular: "monter sončnih elektrarn",
    searchPhrase: "monterja sončnih elektrarn",
    icon: "/directory/soncne-elektrarne-transparent.webp",
    intro: "Sončne elektrarne, fotovoltaika in hranilniki energije.",
    keywords: ["soncn", "solar", "fotovolt", "elektrarn"],
  },
  {
    slug: "gradbeno-podjetje",
    plural: "Gradbena podjetja",
    singular: "gradbeno podjetje",
    searchPhrase: "gradbeno podjetje",
    icon: "/directory/gradbeno-podjetje-transparent.webp",
    intro: "Novogradnje, adaptacije in splošna gradbena dela.",
    keywords: ["gradb", "gradnj", "adaptacij"],
  },
  {
    slug: "keramicar",
    plural: "Keramičarji",
    singular: "keramičar",
    searchPhrase: "keramičarja",
    icon: "/directory/keramicar-transparent.webp",
    intro: "Polaganje keramike, ploščic in kamna.",
    keywords: ["kerami", "plosc", "polaganje"],
  },
  {
    slug: "mizar",
    plural: "Mizarji",
    singular: "mizar",
    searchPhrase: "mizarja",
    icon: "/directory/mizar-transparent.webp",
    intro: "Pohištvo po meri, kuhinje in mizarska dela.",
    keywords: ["mizar", "pohistv", "les"],
  },
  {
    slug: "slikopleskar",
    plural: "Slikopleskarji",
    singular: "slikopleskar",
    searchPhrase: "slikopleskarja",
    icon: "/directory/slikopleskar-transparent.webp",
    intro: "Pleskanje, gladke stene in dekorativni ometi.",
    keywords: ["pleskar", "slikoplesk", "barvan"],
  },
];

export function getTrade(slug: string): Trade | undefined {
  return trades.find((trade) => trade.slug === slug);
}

export function getEnglishTradeSlug(trade: Trade) {
  return englishTradeSlugs[trade.slug] ?? trade.slug;
}

export function getTradeByEnglishSlug(slug: string): Trade | undefined {
  return trades.find((trade) => getEnglishTradeSlug(trade) === slug);
}

const DIACRITICS: Record<string, string> = { č: "c", š: "s", ž: "z", ć: "c", đ: "d" };

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[čšžćđ]/g, (ch) => DIACRITICS[ch] ?? ch)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function slugifyCity(city: string): string {
  return normalize(city.trim())
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function matchTrade(industry: string | null): Trade | undefined {
  if (!industry) return undefined;
  const normalized = normalize(industry);
  return trades.find((trade) => trade.keywords.some((keyword) => normalized.includes(keyword)));
}

export type DirectoryCompany = {
  /**
   * `client` je naročnik Obrtio — povpraševanje gre skozi naš obrazec in sproži obvestilo po e-pošti.
   * `listing` je izvajalec iz javnega imenika, ki še ni naša stranka — povpraševanje
   * gre po e-pošti neposredno njemu, mi ga samo preštejemo.
   */
  kind: "client" | "listing";
  id: string;
  name: string;
  city: string;
  citySlug: string;
  country: string;
  industry: string;
  phone: string | null;
  email: string | null;
  domain: string | null;
  address: string | null;
  logoUrl: string | null;
  updatedAt: Date;
  trade: Trade;
};

const VISIBLE_STATUSES: Company["status"][] = ["active"];

const getClientCompanies = cache(async (country = "SI"): Promise<DirectoryCompany[]> => {
  const rows = await db
    .select({
      id: companies.id,
      name: companies.name,
      city: companies.city,
      country: companies.country,
      industry: companies.industry,
      phone: companies.phone,
      email: companies.email,
      domain: companies.domain,
      address: companies.address,
      logoUrl: companies.logoUrl,
      updatedAt: companies.updatedAt,
    })
    .from(companies)
    .where(and(inArray(companies.status, VISIBLE_STATUSES), eq(companies.country, country.toUpperCase())))
    .orderBy(companies.name);

  return rows.flatMap((row) => {
    const trade = matchTrade(row.industry);
    if (!trade || !row.city?.trim()) return [];
    return [
      {
        kind: "client" as const,
        id: row.id,
        name: row.name,
        city: row.city.trim(),
        citySlug: slugifyCity(row.city),
        country: row.country,
        industry: row.industry!.trim(),
        phone: row.phone,
        email: row.email,
        domain: row.domain?.trim() || null,
        address: row.address?.trim() || null,
        logoUrl: row.logoUrl,
        updatedAt: row.updatedAt,
        trade,
      },
    ];
  });
});

const getPublishedListings = cache(async (country = "SI"): Promise<DirectoryCompany[]> => {
  const rows = await db
    .select({
      id: directoryListings.id,
      name: directoryListings.name,
      tradeSlug: directoryListings.tradeSlug,
      city: directoryListings.city,
      citySlug: directoryListings.citySlug,
      country: directoryListings.country,
      email: directoryListings.email,
      phone: directoryListings.phone,
      domain: directoryListings.domain,
      address: directoryListings.address,
      updatedAt: directoryListings.updatedAt,
    })
    .from(directoryListings)
    .where(
      and(
        eq(directoryListings.status, "published"),
        eq(directoryListings.country, country.toUpperCase()),
      ),
    )
    .orderBy(directoryListings.name);

  return rows.flatMap((row) => {
    const trade = getTrade(row.tradeSlug);
    const email = row.email?.trim() || null;
    const phone = row.phone?.trim() || null;
    // Javni profil mora imeti vsaj en uporaben neposredni kontakt. Izvajalci
    // brez spletne strani pogosto nimajo e-pošte, imajo pa javno telefonsko
    // številko — prav teh zapisov iz imenika ne smemo izločiti.
    if (!trade || (!email && !phone)) return [];
    return [
      {
        kind: "listing" as const,
        id: row.id,
        name: row.name,
        city: row.city.trim(),
        citySlug: row.citySlug,
        country: row.country,
        industry: trade.singular,
        phone,
        email,
        domain: row.domain?.trim() || null,
        address: row.address?.trim() || null,
        logoUrl: null,
        updatedAt: row.updatedAt,
        trade,
      },
    ];
  });
});

export const getDirectoryCompanies = cache(async (country = "SI"): Promise<DirectoryCompany[]> => {
  const [clients, listings] = await Promise.all([
    getClientCompanies(country),
    getPublishedListings(country).catch(() => [] as DirectoryCompany[]),
  ]);

  // Naročniki so vedno pred imenikom: pri njih povpraševanje pade v sistem
  // in sproži obvestilo po e-pošti, zato je zanje tudi odziv hitrejši.
  return [...clients, ...listings].sort(
    (a, b) =>
      Number(b.kind === "client") - Number(a.kind === "client") ||
      a.name.localeCompare(b.name, "sl"),
  );
});

export async function getCompaniesForTrade(tradeSlug: string, country = "SI"): Promise<DirectoryCompany[]> {
  const all = await getDirectoryCompanies(country);
  return all.filter((company) => company.trade.slug === tradeSlug);
}

export const getDirectoryCountries = cache(async (): Promise<string[]> => {
  const rows = await db
    .selectDistinct({ country: companies.country })
    .from(companies)
    .where(inArray(companies.status, VISIBLE_STATUSES))
    .orderBy(companies.country);
  return rows.map((row) => row.country).filter(Boolean);
});

export type CityGroup = { citySlug: string; city: string; companies: DirectoryCompany[] };

export function groupByCity(list: DirectoryCompany[]): CityGroup[] {
  const groups = new Map<string, CityGroup>();
  for (const company of list) {
    const group = groups.get(company.citySlug);
    if (group) {
      group.companies.push(company);
    } else {
      groups.set(company.citySlug, { citySlug: company.citySlug, city: company.city, companies: [company] });
    }
  }
  return [...groups.values()].sort((a, b) => b.companies.length - a.companies.length || a.city.localeCompare(b.city, "sl"));
}

export function companyWebsiteUrl(company: DirectoryCompany): string | null {
  if (!company.domain) return null;
  return company.domain.startsWith("http") ? company.domain : `https://${company.domain}`;
}

function slugifyCompanyName(name: string): string {
  return slugifyCity(name) || "izvajalec";
}

/**
 * Berljiv del imena + kratek del UUID-ja zagotavljata stabilen in enoličen
 * profilni URL tudi, ko imata dve podjetji enako ime.
 */
export function getCompanyProfileSlug(company: DirectoryCompany): string {
  return `${slugifyCompanyName(company.name)}-${company.id.replaceAll("-", "").slice(0, 8)}`;
}

export function companyProfilePath(company: DirectoryCompany): string {
  return `/izvajalci/${company.trade.slug}/${company.citySlug}/${getCompanyProfileSlug(company)}`;
}

export async function getDirectoryCompanyProfile(
  tradeSlug: string,
  citySlug: string,
  companySlug: string,
): Promise<DirectoryCompany | undefined> {
  const companies = await getCompaniesForTrade(tradeSlug);
  return companies.find(
    (company) =>
      company.citySlug === citySlug &&
      getCompanyProfileSlug(company) === companySlug,
  );
}

/**
 * LocalBusiness zapis za ItemList na straneh imenika. Telefona in spletne
 * strani pri zapisih iz imenika pogosto ni — praznih polj ne pošiljamo,
 * ker Google zavrne strukturirane podatke z null vrednostmi.
 */
export function companyJsonLd(company: DirectoryCompany) {
  const website = companyWebsiteUrl(company);
  return {
    "@type": "LocalBusiness",
    name: company.name,
    ...(company.phone ? { telephone: company.phone } : {}),
    address: {
      "@type": "PostalAddress",
      ...(company.address ? { streetAddress: company.address } : {}),
      addressLocality: company.city,
      addressCountry: company.country,
    },
    url: `${siteUrl}${companyProfilePath(company)}`,
    ...(website ? { sameAs: website } : {}),
  };
}

export function companyContactUrl(company: DirectoryCompany): string {
  // Naročnik dobi naš obrazec (povpraševanje pade v sistem in sproži obvestilo po e-pošti).
  // Javni profil dobi sledeno preusmeritev na mailto oziroma tel — tako
  // preštejemo kontaktne namere, e-pošta pa ni v HTML za spam bote.
  if (company.kind === "client") return `/obrazec/${company.id}`;
  return `/izvajalci/kontakt/${company.id}?method=${company.email ? "email" : "phone"}`;
}

export function companyPhoneUrl(company: DirectoryCompany): string | null {
  if (!company.phone) return null;
  if (company.kind === "listing") return `/izvajalci/kontakt/${company.id}?method=phone`;
  return `tel:${company.phone.replace(/\s+/g, "")}`;
}

/**
 * Zadeva je namenoma vedno enaka in vsebuje ime znamke: izvajalec v svojem
 * poštnem predalu takoj vidi, da je povpraševanje prišlo prek Obrtia.
 */
export const DIRECTORY_INQUIRY_SUBJECT = "Obrtio | Povpraševanje";

const INQUIRY_BODY = [
  "Pozdravljeni,",
  "",
  "vaše podjetje sem našel v imeniku izvajalcev Obrtio (obrtio.si).",
  "",
  "Kaj potrebujem:",
  "Lokacija:",
  "Želen termin:",
  "",
  "Prosim za ponudbo.",
  "",
  "Lep pozdrav,",
].join("\n");

export function inquiryMailtoUrl(email: string): string {
  const params = new URLSearchParams({ subject: DIRECTORY_INQUIRY_SUBJECT, body: INQUIRY_BODY });
  // Naslova ne kodiramo: "@" je v mailto veljaven znak, nekateri poštni
  // odjemalci pa %40 obravnavajo napačno. Presledke iz URLSearchParams
  // ("+") moramo popraviti, ker jih mailto ne razume.
  return `mailto:${email}?${params.toString().replace(/\+/g, "%20")}`;
}

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://www.obrtio.si";
