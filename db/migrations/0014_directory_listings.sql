-- Javni imenik izvajalcev na /izvajalci, napolnjen s podjetji, ki še niso naše stranke.
--
-- Zakaj ločena tabela in ne companies: companies je tabela najemnikov sistema.
-- Vsak zapis tam ima dashboard, SMS kvoto, plačila in uporabnike, na njem pa
-- visijo vsi multi-tenant izračuni in admin števci. Nekaj sto prospektov v tej
-- tabeli bi popačilo vse od "koliko strank imamo" do lead routinga.

DO $$ BEGIN
  CREATE TYPE "directory_listing_status" AS ENUM ('draft', 'published', 'removed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "directory_listing_source" AS ENUM ('ajpes', 'google', 'manual', 'import');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "directory_listings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "trade_slug" text NOT NULL,
  "city" text NOT NULL,
  "city_slug" text NOT NULL,
  "country" text NOT NULL DEFAULT 'SI',
  "address" text,
  "email" text,
  "phone" text,
  "domain" text,
  -- Matična številka iz PRS: edini stabilen ključ za ponoven uvoz.
  -- Podjetja se preimenujejo in selijo, matična ostane.
  "registration_number" text,
  "status" "directory_listing_status" NOT NULL DEFAULT 'published',
  "source" "directory_listing_source" NOT NULL DEFAULT 'import',
  "contact_clicks" integer NOT NULL DEFAULT 0,
  "last_contact_at" timestamp with time zone,
  -- Zahteva za odstranitev iz imenika (ugovor po GDPR). Zapisa ne brišemo,
  -- sicer bi ga naslednji uvoz iz AJPES-a tiho vrnil nazaj.
  "removed_at" timestamp with time zone,
  "internal_notes" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "directory_listings_registration_number_key" UNIQUE ("registration_number")
);

CREATE INDEX IF NOT EXISTS "directory_listings_trade_city_idx"
  ON "directory_listings" ("trade_slug", "city_slug");
CREATE INDEX IF NOT EXISTS "directory_listings_status_idx"
  ON "directory_listings" ("status");

-- Dnevnik klikov za neposreden stik. Klik še ne dokazuje poslanega sporočila
-- ali sprejetega klica, zato metriko namenoma hranimo kot kontaktni klik.
CREATE TABLE IF NOT EXISTS "directory_contact_clicks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "listing_id" uuid NOT NULL REFERENCES "directory_listings"("id") ON DELETE CASCADE,
  "method" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "directory_contact_clicks_listing_id_idx"
  ON "directory_contact_clicks" ("listing_id");
CREATE INDEX IF NOT EXISTS "directory_contact_clicks_created_at_idx"
  ON "directory_contact_clicks" ("created_at");
