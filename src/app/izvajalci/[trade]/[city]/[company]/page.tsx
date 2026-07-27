import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, MapPin, Phone, Zap } from "lucide-react";
import { notFound } from "next/navigation";

import { CompanyCard } from "@/components/directory/company-card";
import { ListingRemovalNote } from "@/components/directory/listing-removal-note";
import { JsonLd } from "@/components/json-ld";
import { PageShell } from "@/components/site-shell";
import { Button } from "@/components/ui/button";
import {
  companyContactUrl,
  companyJsonLd,
  companyPhoneUrl,
  companyProfilePath,
  companyWebsiteUrl,
  getCompanyProfileSlug,
  getDirectoryCompanies,
  getDirectoryCompanyProfile,
} from "@/lib/directory";
import { breadcrumbJsonLd, createMetadata } from "@/lib/seo";

export const revalidate = 3600;

type Params = { trade: string; city: string; company: string };

export async function generateStaticParams(): Promise<Params[]> {
  const companies = await getDirectoryCompanies().catch(() => []);
  return companies.map((company) => ({
    trade: company.trade.slug,
    city: company.citySlug,
    company: getCompanyProfileSlug(company),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { trade, city, company: companySlug } = await params;
  const company = await getDirectoryCompanyProfile(trade, city, companySlug);
  if (!company) return {};

  const title = `${company.name} — ${company.trade.singular}, ${company.city}`;
  const description = `${company.name}, ${company.city}. ${company.trade.intro} Preverite kontaktne podatke in pošljite povpraševanje neposredno izvajalcu.`;

  return createMetadata({
    title,
    description,
    path: companyProfilePath(company),
    keywords: [
      company.name,
      `${company.trade.singular} ${company.city}`,
      `${company.trade.plural.toLowerCase()} ${company.city}`,
    ],
  });
}

export default async function CompanyProfilePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { trade, city, company: companySlug } = await params;
  const company = await getDirectoryCompanyProfile(trade, city, companySlug);
  if (!company) notFound();

  const all = await getDirectoryCompanies();
  const related = all
    .filter(
      (candidate) =>
        candidate.id !== company.id &&
        candidate.trade.slug === company.trade.slug &&
        candidate.citySlug === company.citySlug,
    )
    .slice(0, 3);

  const website = companyWebsiteUrl(company);
  const phoneUrl = companyPhoneUrl(company);
  const isClient = company.kind === "client";
  const primaryActionIsPhone = !isClient && !company.email && Boolean(company.phone);
  const cityPath = `/izvajalci/${company.trade.slug}/${company.citySlug}`;

  return (
    <PageShell active="izvajalci">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Domov", path: "/" },
            { name: "Izvajalci", path: "/izvajalci" },
            { name: company.trade.plural, path: `/izvajalci/${company.trade.slug}` },
            { name: company.city, path: cityPath },
            { name: company.name, path: companyProfilePath(company) },
          ]),
          companyJsonLd(company),
        ]}
      />

      <main>
        <section className="bg-[linear-gradient(180deg,#F8F6FF_0%,#FFFFFF_100%)] px-5 pb-16 pt-16 md:px-8 md:pb-20 md:pt-24">
          <div className="mx-auto max-w-[900px]">
            <Link
              href={cityPath}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#6654DB] no-underline hover:underline"
            >
              <ArrowLeft size={16} />
              {company.trade.plural} — {company.city}
            </Link>

            <div className="mt-8 grid gap-8 rounded-[28px] border border-[#E8E4F1] bg-white p-7 shadow-[0_24px_70px_rgba(37,31,64,.09)] md:grid-cols-[1fr_280px] md:p-10">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[.08em] text-[#6654DB]">
                  {company.trade.singular} · {company.city}
                </div>
                <h1 className="mt-3 text-3xl font-extrabold tracking-[-.035em] text-[#17151F] md:text-5xl">
                  {company.name}
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-[#625E6B]">
                  {company.trade.intro} Obrnite se neposredno na izvajalca in opišite, kaj potrebujete.
                </p>

                <div className="mt-8 grid gap-3 text-[15px] text-[#4F4B58]">
                  <div className="flex items-start gap-3">
                    <MapPin size={18} className="mt-0.5 shrink-0 text-[#8E87A8]" />
                    <span>
                      {company.address ? `${company.address}, ` : ""}
                      {company.city}
                    </span>
                  </div>
                  {company.phone && phoneUrl ? (
                    <a
                      href={phoneUrl}
                      rel={isClient ? undefined : "nofollow"}
                      className="flex min-h-11 items-center gap-3 font-bold text-[#17151F] no-underline hover:text-[#6654DB]"
                    >
                      <Phone size={18} className="shrink-0 text-[#8E87A8]" />
                      {company.phone}
                    </a>
                  ) : null}
                  {isClient ? (
                    <div className="flex items-center gap-3 font-semibold text-[#2F8F5B]">
                      <Zap size={18} className="shrink-0" />
                      Takojšnje obvestilo — izvajalec odgovori hitro
                    </div>
                  ) : null}
                </div>
              </div>

              <aside className="flex flex-col justify-center rounded-[22px] border border-[#ECE8F4] bg-[#FAF9FE] p-5">
                <div className="text-sm font-extrabold text-[#25222C]">Stopite v stik</div>
                <p className="mt-2 text-sm leading-6 text-[#68636F]">
                  Povpraševanje pošljete neposredno izvajalcu.
                </p>
                <Button asChild className="mt-5 min-h-12 w-full">
                  {isClient ? (
                    <Link href={companyContactUrl(company)}>Pošlji povpraševanje</Link>
                  ) : (
                    <a href={companyContactUrl(company)} rel="nofollow">
                      {primaryActionIsPhone ? "Pokliči" : "Pošlji povpraševanje"}
                    </a>
                  )}
                </Button>
                {website ? (
                  <Button asChild variant="secondary" className="mt-2 min-h-12 w-full">
                    <a href={website} target="_blank" rel="noopener noreferrer nofollow">
                      Spletna stran <ArrowUpRight size={16} />
                    </a>
                  </Button>
                ) : null}
                <p className="mt-4 text-[11px] leading-5 text-[#918C99]">
                  Poslovni kontakt je objavljen iz javno dostopnih virov.
                </p>
              </aside>
            </div>
          </div>
        </section>

        {related.length > 0 ? (
          <section className="bg-white px-5 pb-20 md:px-8 md:pb-24">
            <div className="mx-auto max-w-[1100px]">
              <h2 className="text-2xl font-extrabold tracking-[-.025em] text-[#17151F]">
                Drugi {company.trade.plural.toLowerCase()} v kraju {company.city}
              </h2>
              <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((candidate) => (
                  <CompanyCard key={candidate.id} company={candidate} />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {company.kind === "listing" ? (
          <section className="bg-white px-5 pb-20 md:px-8">
            <div className="mx-auto max-w-[900px]">
              <ListingRemovalNote />
            </div>
          </section>
        ) : null}
      </main>
    </PageShell>
  );
}
