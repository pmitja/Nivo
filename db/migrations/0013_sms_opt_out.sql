-- Odjava od SMS sporočil (STOP) — velja za vse države, ne samo za ZDA.

-- Sporočilo, ki ga nismo poslali zaradi odjave, ni tehnična napaka.
-- Ločen status, da v dnevniku ne izgleda kot težava, ki jo je treba reševati.
ALTER TYPE "sms_status" ADD VALUE IF NOT EXISTS 'blocked';

DO $$ BEGIN
  CREATE TYPE "sms_opt_out_source" AS ENUM ('sms_keyword', 'manual', 'import');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Trajni interni do-not-call seznam. Namenoma brez povezave na customers:
-- odjava mora preživeti brisanje in ponoven uvoz kontakta.
CREATE TABLE IF NOT EXISTS "sms_opt_outs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "phone" text NOT NULL,
  "keyword" text,
  "source" "sms_opt_out_source" NOT NULL DEFAULT 'sms_keyword',
  "opted_out_at" timestamp with time zone NOT NULL DEFAULT now(),
  "opted_in_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "sms_opt_outs_company_phone_key" UNIQUE ("company_id", "phone")
);

CREATE INDEX IF NOT EXISTS "sms_opt_outs_phone_idx" ON "sms_opt_outs" ("phone");

-- Dnevnik dohodnih sporočil: dokazilo, kdaj in s čim se je stranka odjavila.
CREATE TABLE IF NOT EXISTS "sms_inbound_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid REFERENCES "companies"("id") ON DELETE SET NULL,
  "phone" text NOT NULL,
  "system" text,
  "message" text NOT NULL,
  "intent" text,
  "provider_message_id" text,
  "received_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "sms_inbound_messages_phone_idx" ON "sms_inbound_messages" ("phone");
CREATE INDEX IF NOT EXISTS "sms_inbound_messages_received_at_idx" ON "sms_inbound_messages" ("received_at");

-- Obstoječe ročne odjave prenesemo v novi seznam, da ne izginejo.
INSERT INTO "sms_opt_outs" ("company_id", "phone", "source", "opted_out_at")
SELECT "company_id", "phone", 'manual', now()
FROM "customers"
WHERE "opt_out" = true
ON CONFLICT ("company_id", "phone") DO NOTHING;
