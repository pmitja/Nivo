/**
 * Uvoz izvajalcev v javni imenik na /izvajalci.
 *
 * Zagon:  npm run directory:import -- pot/do/datoteke.csv
 *         npm run directory:import -- pot/do/datoteke.csv --dry-run
 *         npm run directory:import -- pot/do/datoteke.csv --status draft
 *
 * Pričakovani stolpci (glava je obvezna, vrstni red ni pomemben):
 *   name                 obvezno   naziv podjetja
 *   trade                obvezno   slug panoge (elektricar, vodovodar, krovec, ...)
 *   city                 obvezno   kraj
 *   email ali phone       obvezno   vsaj en neposredni kontakt
 *   domain, address, registration_number, notes          neobvezno
 *
 * Ponoven uvoz iste datoteke je varen: zapisi se ujemajo po matični številki,
 * sicer po naziv+kraj. Zapisi, ki so bili odstranjeni na zahtevo izvajalca
 * (status 'removed'), se NIKOLI ne vrnejo nazaj v objavo.
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { directoryListings } from "@/db/schema";
import { getTrade, slugifyCity } from "@/lib/directory";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const dryRun = args.includes("--dry-run");
const statusIndex = args.indexOf("--status");
const status = statusIndex >= 0 ? args[statusIndex + 1] : "published";

if (!file) {
  console.error("Uporaba: npm run directory:import -- datoteka.csv [--dry-run] [--status draft|published]");
  process.exit(1);
}

if (status !== "published" && status !== "draft") {
  console.error(`Neveljaven --status: ${status}. Dovoljeno: published, draft.`);
  process.exit(1);
}

/** Minimalen CSV parser: podpira narekovaje, podvojene narekovaje in prelome vrstic v poljih. */
function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];

    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      // \r\n štejemo kot en prelom.
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

const rows = parseCsv(readFileSync(file, "utf8"));
if (rows.length < 2) {
  console.error("Datoteka nima podatkov (pričakujem glavo in vsaj eno vrstico).");
  process.exit(1);
}

const header = rows[0].map((column) => column.trim().toLowerCase().replace(/\s+/g, "_"));
const records = rows.slice(1).map((row) => {
  const record: Record<string, string> = {};
  header.forEach((column, index) => {
    record[column] = (row[index] ?? "").trim();
  });
  return record;
});

/** Domena brez sheme in poti — na kartici jo prikažemo enotno. */
function cleanDomain(value: string): string | null {
  const trimmed = value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return trimmed || null;
}

function cleanEmail(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) ? trimmed : null;
}

let created = 0;
let updated = 0;
let skippedRemoved = 0;
const problems: string[] = [];

for (const [index, record] of records.entries()) {
  const line = index + 2;
  const name = record.name;
  const tradeSlug = record.trade;
  const city = record.city;
  const email = cleanEmail(record.email ?? "");
  const phone = record.phone?.trim() || null;

  if (!name || !tradeSlug || !city) {
    problems.push(`vrstica ${line}: manjka name, trade ali city`);
    continue;
  }
  if (!getTrade(tradeSlug)) {
    problems.push(`vrstica ${line}: neznana panoga "${tradeSlug}"`);
    continue;
  }
  if (!email && !phone) {
    problems.push(`vrstica ${line}: manjka neposredni kontakt (email ali phone)`);
    continue;
  }

  const registrationNumber = record.registration_number?.trim() || null;
  const values = {
    name,
    tradeSlug,
    city,
    citySlug: slugifyCity(city),
    country: "SI",
    address: record.address?.trim() || null,
    email,
    phone,
    domain: cleanDomain(record.domain ?? ""),
    registrationNumber,
    source: "import" as const,
    internalNotes: record.notes?.trim() || null,
  };

  // Ujemanje z obstoječim zapisom: matična je stabilna, naziv in kraj sta zasilna varianta.
  const existing = registrationNumber
    ? await db
        .select({ id: directoryListings.id, status: directoryListings.status })
        .from(directoryListings)
        .where(eq(directoryListings.registrationNumber, registrationNumber))
        .limit(1)
    : await db
        .select({ id: directoryListings.id, status: directoryListings.status })
        .from(directoryListings)
        .where(
          and(
            eq(directoryListings.name, name),
            eq(directoryListings.citySlug, values.citySlug),
            isNull(directoryListings.registrationNumber),
          ),
        )
        .limit(1);

  const match = existing[0];

  if (match?.status === "removed") {
    // Izvajalec je zahteval odstranitev. Uvoz tega ne sme povoziti.
    skippedRemoved += 1;
    continue;
  }

  if (dryRun) {
    if (match) updated += 1;
    else created += 1;
    continue;
  }

  if (match) {
    await db
      .update(directoryListings)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(directoryListings.id, match.id));
    updated += 1;
  } else {
    await db.insert(directoryListings).values({ ...values, status });
    created += 1;
  }
}

console.log(`\n${dryRun ? "SUHI TEK — nič ni zapisano v bazo" : "Uvoz končan"}`);
console.log(`  novi zapisi:      ${created}`);
console.log(`  posodobljeni:     ${updated}`);
console.log(`  preskočeni (odstranjeni na zahtevo): ${skippedRemoved}`);
console.log(`  napake:           ${problems.length}`);

if (problems.length) {
  console.log("\nNeuvožene vrstice:");
  for (const problem of problems.slice(0, 50)) console.log(`  - ${problem}`);
  if (problems.length > 50) console.log(`  ... in še ${problems.length - 50}`);
}

process.exit(0);
