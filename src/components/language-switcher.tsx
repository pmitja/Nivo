"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { localeHref } from "@/lib/locale-routes";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  locale,
  englishHref,
  slovenianHref,
  className,
}: {
  locale: "en" | "sl";
  englishHref?: string;
  slovenianHref?: string;
  className?: string;
}) {
  const pathname = usePathname() ?? "/";

  return (
    <div
      className={cn("inline-flex items-center rounded-full border border-[#E3E0EC] bg-white p-1 shadow-sm", className)}
      aria-label="Language"
    >
      <Link
        href={englishHref ?? localeHref(pathname, "en")}
        lang="en"
        hrefLang="en"
        aria-current={locale === "en" ? "page" : undefined}
        className={cn(
          "flex min-h-8 min-w-10 items-center justify-center rounded-full px-2 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6A5AE0]/20",
          locale === "en" ? "bg-[#16151D] text-white" : "text-[#696572] hover:text-[#16151D]",
        )}
      >
        EN
      </Link>
      <Link
        href={slovenianHref ?? localeHref(pathname, "sl")}
        lang="sl"
        hrefLang="sl"
        aria-current={locale === "sl" ? "page" : undefined}
        className={cn(
          "flex min-h-8 min-w-10 items-center justify-center rounded-full px-2 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6A5AE0]/20",
          locale === "sl" ? "bg-[#16151D] text-white" : "text-[#696572] hover:text-[#16151D]",
        )}
      >
        SL
      </Link>
    </div>
  );
}
