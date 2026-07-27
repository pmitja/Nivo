/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  companyContactUrl,
  companyPhoneUrl,
  companyProfilePath,
  companyWebsiteUrl,
  type DirectoryCompany,
} from "@/lib/directory";

export function CompanyCard({ company, locale = "sl" }: { company: DirectoryCompany; locale?: "sl" | "en" }) {
  const website = companyWebsiteUrl(company);
  const english = locale === "en";
  const isClient = company.kind === "client";
  const phoneUrl = companyPhoneUrl(company);
  const profilePath = companyProfilePath(company);
  const primaryActionIsPhone = !isClient && !company.email && Boolean(company.phone);

  return (
    <article className="group flex flex-col rounded-[20px] border border-[#ECEAF3] bg-white p-6 shadow-[0_2px_10px_rgba(20,19,29,.04)] transition-all duration-200 hover:-translate-y-1 hover:border-[#D8D2F0] hover:shadow-[0_18px_44px_rgba(20,19,29,.10)]">
      <div className="flex items-start gap-4">
        {company.logoUrl ? (
          <img
            src={company.logoUrl}
            alt={english ? `${company.name} logo` : `Logotip podjetja ${company.name}`}
            width={52}
            height={52}
            className="h-[52px] w-[52px] shrink-0 rounded-[14px] border border-[#ECEAF3] bg-white object-contain p-1.5"
          />
        ) : (
          <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] bg-[#EFEBFF] text-xl font-extrabold text-[#6A5AE0]">
            {company.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-[17px] font-extrabold leading-snug tracking-[-.01em]">
            {english ? (
              company.name
            ) : (
              <Link
                href={profilePath}
                className="text-[#17151F] no-underline transition-colors hover:text-[#6654DB]"
              >
                {company.name}
              </Link>
            )}
          </h3>
          <div className="mt-1 text-[13.5px] font-semibold text-[#6A5AE0]">{company.industry}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 text-[14px] text-[#54515E]">
        <div className="flex items-center gap-2">
          <MapPin size={15} className="shrink-0 text-[#9A97A5]" />
          {company.city} {english ? "and nearby" : "in okolica"}
        </div>
        {company.phone && phoneUrl ? (
          <a href={phoneUrl} rel={isClient ? undefined : "nofollow"} className="flex min-h-11 items-center gap-2 font-semibold text-[#16151D] no-underline hover:text-[#6A5AE0]">
            <Phone size={15} className="shrink-0 text-[#9A97A5]" />
            {company.phone}
          </a>
        ) : null}
        {isClient ? (
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2F8F5B]">
            <Zap size={14} className="shrink-0" />
            {english ? "Instant notification — replies fast" : "Takojšnje obvestilo — odgovori hitro"}
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#F1EFF7] pt-5">
        {isClient ? (
          <Button asChild size="sm" className="flex-1">
            <Link href={companyContactUrl(company)}>{english ? "Send inquiry" : "Pošlji povpraševanje"}</Link>
          </Button>
        ) : (
          // Javni profil: sledena preusmeritev na e-pošto ali telefonski klic.
          // rel=nofollow prepreči, da bi iskalniki napihovali števec kontaktov.
          <Button asChild size="sm" className="min-h-11 flex-1">
            <a href={companyContactUrl(company)} rel="nofollow">
              {primaryActionIsPhone
                ? english
                  ? "Call"
                  : "Pokliči"
                : english
                  ? "Send inquiry"
                  : "Pošlji povpraševanje"}
            </a>
          </Button>
        )}
        {website ? (
          <Button asChild size="sm" variant="secondary" className="flex-1">
            <a href={website} target="_blank" rel="noopener noreferrer nofollow">
              {english ? "Website" : "Spletna stran"} <ArrowUpRight size={15} />
            </a>
          </Button>
        ) : null}
      </div>
    </article>
  );
}
