import { eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/db";
import { directoryContactClicks, directoryListings } from "@/db/schema";
import { inquiryMailtoUrl } from "@/lib/directory";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

/**
 * Vmesni korak med kartico v imeniku in izvajalčevim neposrednim kontaktom.
 *
 * Zakaj ne kar mailto:/tel: v HTML: (1) potrebujemo pošten števec kontaktnih
 * klikov po kanalu, ne da bi beležili podatke obiskovalca,
 * (2) e-pošta ostane skrita pred spam boti, ki pobirajo mailto: povezave.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [listing] = await db
    .select({
      id: directoryListings.id,
      email: directoryListings.email,
      phone: directoryListings.phone,
      country: directoryListings.country,
      status: directoryListings.status,
    })
    .from(directoryListings)
    .where(eq(directoryListings.id, id))
    .limit(1);

  if (!listing || listing.status !== "published") {
    return NextResponse.redirect(new URL("/izvajalci", request.url), 307);
  }

  const requestedMethod = request.nextUrl.searchParams.get("method");
  const email = listing.email?.trim() || null;
  const phone = listing.phone ? normalizePhone(listing.phone, listing.country) : null;
  const method =
    requestedMethod === "phone" && phone
      ? "phone"
      : email
        ? "email"
        : phone
          ? "phone"
          : null;
  const target =
    method === "phone" && phone
      ? `tel:${phone}`
      : method === "email" && email
        ? inquiryMailtoUrl(email)
        : null;

  if (!method || !target) {
    return NextResponse.redirect(new URL("/izvajalci", request.url), 307);
  }

  // Beleženje ne sme preprečiti stika: če baza zataji, uporabnika vseeno spustimo naprej.
  try {
    await Promise.all([
      db.insert(directoryContactClicks).values({
        listingId: listing.id,
        method,
      }),
      db
        .update(directoryListings)
        .set({ contactClicks: sql`${directoryListings.contactClicks} + 1`, lastContactAt: new Date() })
        .where(eq(directoryListings.id, listing.id)),
    ]);
  } catch (error) {
    console.error("Beleženje kontaktnega klika iz imenika ni uspelo", error);
  }

  return NextResponse.redirect(target, {
    status: 307,
    // Preusmeritve na mailto/tel ne sme predpomniti niti brskalnik niti CDN,
    // sicer naslednji klik nikoli ne pride do nas in števec obstane.
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
