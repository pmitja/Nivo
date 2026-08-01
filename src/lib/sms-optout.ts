/**
 * Odjava od SMS sporocil (STOP).
 *
 * Operaterji in zakonodaja zahtevajo, da prejemnik z odgovorom lahko ustavi
 * sporocila in da to velja takoj. V ZDA je to TCPA (kazen se meri na sporocilo),
 * v EU pa GDPR oziroma pravica do ugovora. Zato odjave ne obravnavamo kot
 * nastavitev kontakta, ampak kot trajen zapis, ki prezivi brisanje kontakta.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { customers, smsMessages, smsOptOuts } from "@/db/schema";
import {
  DEFAULT_COUNTRY,
  internationalPhoneVariants,
  normalizeInboundSender,
  normalizePhone,
  phoneVariants,
} from "@/lib/phone";

export type SmsIntent = "stop" | "start" | "help";

/**
 * Kljucne besede za odjavo. Poleg obveznih angleskih (CTIA) pokrivamo se
 * slovenske in nemske, ker prejemnik napise tisto, kar razume, operater pa
 * prepozna samo del teh. Kar ne ujame operater, moramo ujeti mi.
 */
const STOP_KEYWORDS = new Set([
  "STOP",
  "STOPALL",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
  "REVOKE",
  "OPTOUT",
  "OPT-OUT",
  "ODJAVA",
  "ODJAVI",
  "ODJAVI ME",
  "PREKINI",
  "STOPP",
  "ABMELDEN",
]);

/** Ponovna prijava. Namenoma ozek nabor: prijave nikoli ne ugibamo. */
const START_KEYWORDS = new Set(["START", "UNSTOP", "YES", "PRIJAVA", "ANMELDEN"]);

const HELP_KEYWORDS = new Set(["HELP", "INFO", "POMOC", "HILFE"]);

/** Odstrani locila in sumnike, da "Odjavi, prosim." se vedno ujame na ODJAVI. */
function canonicalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Prepozna namen dohodnega sporocila.
 *
 * Pri odjavi smo namerno prizanesljivi (ujamemo tudi prvo besedo daljsega
 * sporocila), pri ponovni prijavi pa strogi (zahtevamo tocno ujemanje), ker je
 * napacna odjava nesreca, napacna vnovicna prijava pa krsitev.
 */
export function detectSmsIntent(text: string): SmsIntent | null {
  const canonical = canonicalize(text);
  if (!canonical) return null;

  if (STOP_KEYWORDS.has(canonical)) return "stop";
  if (START_KEYWORDS.has(canonical)) return "start";
  if (HELP_KEYWORDS.has(canonical)) return "help";

  const firstWord = canonical.split(" ")[0];
  if (STOP_KEYWORDS.has(firstWord)) return "stop";
  if (HELP_KEYWORDS.has(firstWord)) return "help";

  return null;
}

/** Ali je stevilka pri tem podjetju odjavljena. Stevilko normaliziramo sami. */
export async function isOptedOut(companyId: string, phone: string, country?: string) {
  const normalized = normalizePhone(phone, country);
  if (!normalized) return false;

  const [row] = await db
    .select({ optedInAt: smsOptOuts.optedInAt })
    .from(smsOptOuts)
    .where(and(eq(smsOptOuts.companyId, companyId), eq(smsOptOuts.phone, normalized)))
    .limit(1);

  return Boolean(row) && row.optedInAt === null;
}

/**
 * Zabelezi odjavo in jo preslika na kontakt, da jo dashboard prikaze.
 * Ce zapis ze obstaja (prejsnja odjava, nato prijava, zdaj spet odjava),
 * ga posodobimo namesto da bi ustvarili dvojnik.
 */
export async function recordOptOut(options: {
  companyId: string;
  phone: string;
  country?: string;
  keyword?: string | null;
  source?: "sms_keyword" | "manual" | "import";
}) {
  const normalized = normalizePhone(options.phone, options.country);
  if (!normalized) return;

  await db
    .insert(smsOptOuts)
    .values({
      companyId: options.companyId,
      phone: normalized,
      keyword: options.keyword ?? null,
      source: options.source ?? "sms_keyword",
      optedOutAt: new Date(),
      optedInAt: null,
    })
    .onConflictDoUpdate({
      target: [smsOptOuts.companyId, smsOptOuts.phone],
      set: { optedOutAt: new Date(), optedInAt: null, keyword: options.keyword ?? null },
    });

  await syncCustomerOptOut(options.companyId, options.phone, options.country, true);
}

/** Ponovna prijava. Soglasja za trzenje ne vrnemo — to mora stranka dati znova. */
export async function recordOptIn(options: {
  companyId: string;
  phone: string;
  country?: string;
}) {
  const normalized = normalizePhone(options.phone, options.country);
  if (!normalized) return;

  await db
    .update(smsOptOuts)
    .set({ optedInAt: new Date() })
    .where(and(eq(smsOptOuts.companyId, options.companyId), eq(smsOptOuts.phone, normalized)));

  await syncCustomerOptOut(options.companyId, options.phone, options.country, false);
}

/**
 * Stevilko, ki jo je nekdo vnesel rocno, razresi v E.164.
 *
 * Ce je zapisana mednarodno, jo tako tudi beremo. Sicer predpostavimo domaci
 * trg — brez tega bi ameriski stevilki dodali slovensko klicno kodo.
 */
export function resolveEnteredPhone(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith("+") || trimmed.replace(/\D/g, "").startsWith("00")) {
    return normalizeInboundSender(trimmed);
  }

  return normalizePhone(trimmed, DEFAULT_COUNTRY);
}

/**
 * Vsa podjetja posiljajo z istega posiljatelja, zato iz stevilke ne moremo
 * razbrati, na koga se odjava nanasa. Vrnemo vsa podjetja, ki so tej stevilki
 * kdaj pisala — prejemnik prav tako ne loci posiljateljev.
 */
export async function companiesThatMessaged(e164Phone: string) {
  const variants = internationalPhoneVariants(e164Phone);
  if (!variants.length) return [];

  const rows = await db
    .selectDistinct({ companyId: smsMessages.companyId })
    .from(smsMessages)
    .where(inArray(smsMessages.phone, variants));

  return rows.map((row) => row.companyId);
}

/** Odjava pri vseh podjetjih, ki so tej stevilki pisala. */
export async function optOutFromAllSenders(options: {
  phone: string;
  keyword?: string | null;
  source?: "sms_keyword" | "manual" | "import";
}) {
  const companyIds = await companiesThatMessaged(options.phone);

  await Promise.all(
    companyIds.map((companyId) =>
      recordOptOut({
        companyId,
        phone: options.phone,
        keyword: options.keyword ?? null,
        source: options.source ?? "sms_keyword",
      }),
    ),
  );

  return companyIds.length;
}

/** Ponovna prijava pri vseh podjetjih, ki so tej stevilki pisala. */
export async function optInToAllSenders(phone: string) {
  const companyIds = await companiesThatMessaged(phone);

  await Promise.all(companyIds.map((companyId) => recordOptIn({ companyId, phone })));

  return companyIds.length;
}

/**
 * Kontakti so lahko shranjeni v nacionalni obliki, zato jih iscemo po vseh
 * moznih zapisih iste stevilke, ne samo po normalizirani.
 */
async function syncCustomerOptOut(companyId: string, phone: string, country: string | undefined, optOut: boolean) {
  const variants = phoneVariants(phone, country);
  if (!variants.length) return;

  await db
    .update(customers)
    .set(optOut ? { optOut: true, marketingConsent: false } : { optOut: false })
    .where(and(eq(customers.companyId, companyId), inArray(customers.phone, variants)));
}
