import { eq } from "drizzle-orm";
import { db } from "@/db";
import { smsMessages } from "@/db/schema";
import { isValidSevenSignature } from "@/lib/seven-webhook";

/** Statusi seven.io, ki so končni. Vmesne (TRANSMITTED, ACCEPTED, BUFFERED) ignoriramo. */
const finalStatus = {
  DELIVERED: "delivered",
  NOTDELIVERED: "failed",
  EXPIRED: "failed",
  REJECTED: "failed",
  FAILED: "failed",
} as const;

const failureReason: Record<string, string> = {
  NOTDELIVERED: "Seven.io sporočila ni dostavil.",
  EXPIRED: "Sporočilo je poteklo pred dostavo.",
  REJECTED: "Operater je sporočilo zavrnil.",
  FAILED: "Napaka pri pošiljanju sporočila.",
};

type SevenDlrPayload = {
  webhook_event?: string;
  data?: { msg_id?: string | number; status?: string };
};

/**
 * Seven.io webhook lahko pošlje JSON telo (metoda JSON) ali form-encoded polja (metoda POST).
 * Podpiramo obe obliki, da nastavitev v seven.io nadzorni plošči ne more zlomiti dostave.
 */
function parseDlr(rawBody: string, contentType: string | null): { msgId?: string; status?: string } {
  if (contentType?.includes("application/x-www-form-urlencoded")) {
    const form = new URLSearchParams(rawBody);
    return {
      msgId: form.get("msg_id") ?? form.get("id") ?? undefined,
      status: form.get("status") ?? undefined,
    };
  }

  const payload = JSON.parse(rawBody) as SevenDlrPayload;
  return {
    msgId: payload.data?.msg_id != null ? String(payload.data.msg_id) : undefined,
    status: payload.data?.status,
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
    path: "/api/webhooks/seven",
    configuredUrl: process.env.SEVEN_WEBHOOK_URL,
  });

  if (!validSignature) {
    return new Response("Neveljaven podpis.", { status: 403 });
  }

  const { msgId, status: sevenStatus } = parseDlr(rawBody, request.headers.get("content-type"));
  const normalized = sevenStatus?.toUpperCase();
  const status = finalStatus[normalized as keyof typeof finalStatus];

  if (!msgId || !status) {
    return new Response(null, { status: 204 });
  }

  await db
    .update(smsMessages)
    .set({
      status,
      errorMessage: status === "failed" ? (failureReason[normalized!] ?? "Sporočilo ni bilo dostavljeno.") : null,
    })
    .where(eq(smsMessages.providerMessageId, msgId));

  return new Response(null, { status: 204 });
}
