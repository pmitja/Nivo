import { db } from "@/db";
import { smsInboundMessages } from "@/db/schema";
import { normalizeInboundSender } from "@/lib/phone";
import { isValidSevenSignature } from "@/lib/seven-webhook";
import {
  companiesThatMessaged,
  detectSmsIntent,
  optInToAllSenders,
  optOutFromAllSenders,
} from "@/lib/sms-optout";

type SevenMoPayload = {
  webhook_event?: string;
  data?: {
    id?: string | number;
    sender?: string;
    system?: string;
    text?: string;
    time?: string | number;
  };
};

/**
 * Seven.io poslje webhook kot JSON ali kot form-encoded polja, odvisno od
 * nastavitve v nadzorni plosci. Podpiramo obe obliki, da sprememba nastavitve
 * ne more tiho ustaviti odjav.
 */
function parseInbound(rawBody: string, contentType: string | null) {
  if (contentType?.includes("application/x-www-form-urlencoded")) {
    const form = new URLSearchParams(rawBody);
    return {
      id: form.get("id") ?? undefined,
      sender: form.get("sender") ?? form.get("from") ?? undefined,
      system: form.get("system") ?? form.get("to") ?? undefined,
      text: form.get("text") ?? form.get("message") ?? undefined,
    };
  }

  const payload = JSON.parse(rawBody) as SevenMoPayload;
  return {
    id: payload.data?.id != null ? String(payload.data.id) : undefined,
    sender: payload.data?.sender,
    system: payload.data?.system,
    text: payload.data?.text,
  };
}

export async function POST(request: Request) {
  const secret = process.env.SEVEN_SIGNING_SECRET;
  if (!secret) {
    return new Response("Webhook ni nastavljen.", { status: 500 });
  }

  const rawBody = await request.text();
  const validSignature = isValidSevenSignature({
    rawBody,
    request,
    secret,
    path: "/api/webhooks/seven/inbound",
    configuredUrl: process.env.SEVEN_INBOUND_WEBHOOK_URL,
  });

  if (!validSignature) {
    return new Response("Neveljaven podpis.", { status: 403 });
  }

  let inbound;
  try {
    inbound = parseInbound(rawBody, request.headers.get("content-type"));
  } catch {
    return new Response("Telo zahtevka ni razumljivo.", { status: 400 });
  }

  const phone = normalizeInboundSender(inbound.sender ?? "");
  const text = inbound.text ?? "";

  if (!phone || !text) {
    return new Response(null, { status: 204 });
  }

  const intent = detectSmsIntent(text);
  const companyIds = await companiesThatMessaged(phone);

  // Dnevnik pisemo tudi za sporocila brez prepoznane kljucne besede: ce se
  // stranka kasneje pritozi, moramo videti, kaj je dejansko poslala.
  await db.insert(smsInboundMessages).values({
    companyId: companyIds[0] ?? null,
    phone,
    system: inbound.system ?? null,
    message: text,
    intent,
    providerMessageId: inbound.id ?? null,
  });

  if (intent === "stop") {
    await optOutFromAllSenders({ phone, keyword: text.trim().slice(0, 40), source: "sms_keyword" });
  }

  if (intent === "start") {
    await optInToAllSenders(phone);
  }

  // HELP obravnavamo kot dnevniski zapis. Samodejnega odgovora ne posiljamo,
  // ker bi sel z istega sender ID-ja tudi tistim, ki so se ravnokar odjavili.

  return new Response(null, { status: 204 });
}
