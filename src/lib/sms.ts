import { createHash, createHmac, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, smsMessages } from "@/db/schema";
import { DEFAULT_COUNTRY, normalizePhone } from "@/lib/phone";
import { isOptedOut } from "@/lib/sms-optout";
export { contractorLeadSms, customerLeadConfirmationSms, googleReviewSms, SMS_MAX_LENGTH, toGsm7 } from "@/lib/sms-copy";

const SEVEN_SMS_URL = "https://gateway.seven.io/api/sms";

export const SMS_PROVIDER = "seven.io";

/** Seven.io vrne "100", ko je sporočilo sprejeto. Vse ostalo je napaka. */
const SEVEN_SUCCESS = "100";

const SEVEN_ERRORS: Record<string, string> = {
  "101": "Pošiljanje ni uspelo za vsaj enega prejemnika.",
  "201": "Neveljaven pošiljatelj.",
  "202": "Neveljavna telefonska številka prejemnika.",
  "301": "Manjka prejemnik.",
  "305": "Neveljavno besedilo sporočila.",
  "401": "Besedilo je predolgo.",
  "402": "Enako sporočilo je bilo poslano v zadnjih 180 sekundah.",
  "403": "Dnevna omejitev za tega prejemnika je dosežena.",
  "500": "Na računu seven.io ni dovolj dobroimetja.",
  "600": "Napaka pri pošiljanju.",
  "900": "Napačen API ključ za seven.io.",
  "901": "Podpis zahtevka ni veljaven. Preveri SEVEN_SIGNING_SECRET.",
  "902": "API ključ nima dostopa do pošiljanja SMS.",
  "903": "IP naslov ni na seznamu dovoljenih.",
};

type SevenSendResponse = {
  /** Ob uspehu koda kot niz ("100"), ob zavrnjenem zahtevku boolean false. */
  success?: string | boolean;
  /** Prisotno samo pri zavrnjenih zahtevkih, npr. 901 = neveljaven podpis. */
  code?: number;
  message?: string;
  total_price?: number;
  messages?: {
    id?: string;
    price?: number;
    success?: boolean;
    error?: string | null;
    error_text?: string | null;
  }[];
};

/**
 * Če ima API ključ v seven.io vklopljeno podpisovanje, zavrne vsak nepodpisan
 * zahtevek s kodo 901. Podpis je HMAC-SHA256 (hex) niza:
 * timestamp \n nonce \n metoda \n URL \n MD5(telo).
 */
function signingHeaders(url: string, body: string): Record<string, string> {
  const secret = process.env.SEVEN_SIGNING_SECRET;
  if (!secret) return {};

  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomBytes(16).toString("hex");
  const stringToSign = [timestamp, nonce, "POST", url, createHash("md5").update(body).digest("hex")].join("\n");

  return {
    "X-Signature": createHmac("sha256", secret).update(stringToSign).digest("hex"),
    "X-Timestamp": timestamp,
    "X-Nonce": nonce,
  };
}

/** Sporocila, ki jih odjava ne sme ustaviti, ni. STOP pomeni STOP za vse. */
export type SendSmsResult = { status: "sent" | "blocked" };

function sevenError(payload: SevenSendResponse | null, httpStatus: number, rawBody: string) {
  const message = payload?.messages?.[0];

  // Zavrnjen zahtevek: { success: false, code: 901, message: "Nonce is invalid" }
  if (payload?.code) {
    const code = String(payload.code);
    return SEVEN_ERRORS[code] ?? `Seven.io je vrnil kodo ${code}: ${payload.message ?? "brez opisa"}.`;
  }

  const code = typeof payload?.success === "string" ? payload.success : undefined;
  if (code && code !== SEVEN_SUCCESS) {
    return SEVEN_ERRORS[code] ?? `Seven.io je vrnil kodo ${code}.`;
  }

  if (message?.error_text || message?.error) {
    return message.error_text || `Seven.io je vrnil napako ${message.error}.`;
  }

  // Brez JSON odgovora shranimo surovo telo, sicer je napaka nediagnosticirana.
  const detail = rawBody.trim().slice(0, 200);
  return detail
    ? `Seven.io je vrnil status ${httpStatus}: ${detail}`
    : `Seven.io je vrnil status ${httpStatus} brez odgovora.`;
}

/**
 * Preveri odjavo in vrne drzavo podjetja, po kateri normaliziramo stevilko.
 *
 * Preverjanje je namenoma tukaj in ne pri klicateljih: vsaka nova pot
 * posiljanja ga tako dobi samodejno. Ce bi bilo pri klicateljih, bi ga nekdo
 * enkrat pozabil, in to je natanko tista napaka, ki se meri na sporocilo.
 */
async function resolveSendContext(messageId: string, phone: string) {
  const [row] = await db
    .select({ companyId: smsMessages.companyId, country: companies.country })
    .from(smsMessages)
    .leftJoin(companies, eq(companies.id, smsMessages.companyId))
    .where(eq(smsMessages.id, messageId))
    .limit(1);

  const country = row?.country ?? DEFAULT_COUNTRY;
  const blocked = row?.companyId ? await isOptedOut(row.companyId, phone, country) : false;

  return { country, blocked };
}

export async function sendSms(messageId: string, phone: string, message: string): Promise<SendSmsResult> {
  const apiKey = process.env.SEVEN_API_KEY;

  if (!apiKey) {
    throw new Error("Okoljska spremenljivka SEVEN_API_KEY ni nastavljena.");
  }

  const { country, blocked } = await resolveSendContext(messageId, phone);

  if (blocked) {
    // Odjava ni napaka pri posiljanju, zato je ne belezimo kot failed:
    // sicer bi v dnevniku izgledala kot tehnicna tezava, ki jo je treba resiti.
    await db
      .update(smsMessages)
      .set({
        status: "blocked",
        provider: SMS_PROVIDER,
        errorMessage: "Prejemnik je odjavljen od SMS sporočil (STOP).",
      })
      .where(eq(smsMessages.id, messageId));

    return { status: "blocked" };
  }

  const body = JSON.stringify({
    to: normalizePhone(phone, country),
    text: message,
    from: process.env.SEVEN_SMS_FROM || undefined,
    // Naš ID sporočila potujemo naprej, da ga vidimo v seven.io dnevniku.
    foreign_id: messageId,
  });

  try {
    const response = await fetch(SEVEN_SMS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Api-Key": apiKey,
        ...signingHeaders(SEVEN_SMS_URL, body),
      },
      body,
    });

    const rawBody = await response.text();

    let payload: SevenSendResponse | null = null;
    try {
      payload = JSON.parse(rawBody) as SevenSendResponse;
    } catch {
      payload = null;
    }

    const sent = payload?.messages?.[0];

    if (!response.ok || payload?.success !== SEVEN_SUCCESS || sent?.success === false) {
      throw new Error(sevenError(payload, response.status, rawBody));
    }

    await db
      .update(smsMessages)
      .set({
        status: "sent",
        provider: SMS_PROVIDER,
        providerMessageId: sent?.id ?? null,
        cost: sent?.price != null ? String(sent.price) : null,
        sentAt: new Date(),
        errorMessage: null,
      })
      .where(eq(smsMessages.id, messageId));

    return { status: "sent" };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Pošiljanje SMS-a ni uspelo.";

    await db
      .update(smsMessages)
      .set({ status: "failed", provider: SMS_PROVIDER, errorMessage })
      .where(eq(smsMessages.id, messageId));

    throw error;
  }
}
