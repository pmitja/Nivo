"use server";

import { headers } from "next/headers";
import { enforceRateLimits, getClientIdentifier } from "@/lib/form-spam-protection";
import { optOutFromAllSenders, resolveEnteredPhone } from "@/lib/sms-optout";

export type UnsubscribeState = { ok: boolean; message: string } | null;

/**
 * Odjava vedno vrne enak odgovor, ne glede na to, ali smo stevilko nasli.
 * Sicer bi stran postala orodje za preverjanje, katera stevilka je pri nas
 * v bazi.
 */
const CONFIRMATION = "Če je ta številka pri nas v sistemu, je odjavljena. Sporočil ne boste več prejemali.";

export async function unsubscribeAction(
  _prevState: UnsubscribeState,
  formData: FormData,
): Promise<UnsubscribeState> {
  const input = String(formData.get("phone") ?? "");
  const phone = resolveEnteredPhone(input);

  if (!phone || phone.replace(/\D/g, "").length < 8) {
    return { ok: false, message: "Vnesite veljavno telefonsko številko." };
  }

  const identifier = getClientIdentifier(await headers());
  const limit = await enforceRateLimits([
    { scope: "unsubscribe:ip", identifier, limit: 10, windowMs: 60 * 60 * 1000 },
    { scope: "unsubscribe:phone", identifier: phone, limit: 5, windowMs: 60 * 60 * 1000 },
  ]);

  if (!limit.allowed) {
    return { ok: false, message: "Preveč poskusov. Poskusite znova čez nekaj minut." };
  }

  // Odjava je varna smer: tudi ce jo sprozi nekdo drug, nikogar ne izpostavi.
  // Ponovne prijave tukaj namenoma ne ponujamo.
  await optOutFromAllSenders({ phone, keyword: "spletna odjava", source: "manual" });

  return { ok: true, message: CONFIRMATION };
}
