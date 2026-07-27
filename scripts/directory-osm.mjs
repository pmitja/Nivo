/**
 * Iz slovenskega OpenStreetMap PBF izvlečka pripravi CSV za directory:import.
 *
 * Prenos dnevnega izvlečka (API ključ ni potreben):
 *   curl -L https://download.geofabrik.de/europe/slovenia-latest.osm.pbf \
 *     -o /tmp/slovenia-latest.osm.pbf
 *
 * Pretvorba:
 *   npm run directory:osm -- /tmp/slovenia-latest.osm.pbf /tmp/obrtio-osm.csv
 *
 * Vir: OpenStreetMap contributors, ODbL 1.0.
 * https://www.openstreetmap.org/copyright
 */
import { createReadStream, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import parseOsm from "osm-pbf-parser";

const [, , inputArgument, outputArgument = "/tmp/obrtio-osm.csv"] = process.argv;

if (!inputArgument) {
  console.error("Uporaba: npm run directory:osm -- vhod.osm.pbf [izhod.csv]");
  process.exit(1);
}

const input = resolve(inputArgument);
const output = resolve(outputArgument);

const tradeByCraft = new Map([
  ["electrician", "elektricar"],
  ["electrical", "elektricar"],
  ["plumber", "vodovodar"],
  ["roofer", "krovec"],
  ["hvac", "monter-klim"],
  ["builder", "gradbeno-podjetje"],
  ["construction", "gradbeno-podjetje"],
  ["tiler", "keramicar"],
  ["carpenter", "mizar"],
  ["joiner", "mizar"],
  ["cabinet_maker", "mizar"],
  ["furniture_maker", "mizar"],
  ["painter", "slikopleskar"],
  ["plasterer", "fasader"],
]);

const nameTradeRules = [
  { trade: "elektricar", pattern: /\b(elektro[\s-]?(inštal|instal)|električar|elektricar)\w*/i },
  { trade: "vodovodar", pattern: /\b(vodoinštal|vodoinstal|vodovodar)\w*/i },
  { trade: "krovec", pattern: /\b(krovstvo|krovec|strehe)\b/i },
  { trade: "fasader", pattern: /\b(fasaderstvo|fasader)\w*/i },
  { trade: "monter-klim", pattern: /\b(klimatizacij|klimatske naprave|hlajenje|prezračevanje|prezracevanje)\w*/i },
  { trade: "toplotne-crpalke", pattern: /\b(toplotne črpalke|toplotne crpalke)\b/i },
  { trade: "soncne-elektrarne", pattern: /\b(sončne elektrarne|soncne elektrarne|fotovoltaik|solarni sistemi)\w*/i },
  { trade: "gradbeno-podjetje", pattern: /\b(gradbeništvo|gradbenistvo|zidarstvo)\w*/i },
  { trade: "keramicar", pattern: /\b(keramičarstvo|keramicarstvo|keramičar|keramicar)\w*/i },
  { trade: "mizar", pattern: /\b(mizarstvo|mizar)\w*/i },
  { trade: "slikopleskar", pattern: /\b(slikopleskarstvo|slikopleskar|pleskarstvo)\w*/i },
];

function inferTradeFromName(tags) {
  const name = tags.name?.trim();
  if (!name) return undefined;
  // Dejavnost v nazivu še ne pomeni, da gre za izvajalca (npr. fakulteta ali
  // trgovski center). Te organizacije niso primerne za imenik povpraševanj.
  if (/\b(fakulteta|univerza|šola|sola|muzej|center tehnike)\b/i.test(name)) return undefined;
  return nameTradeRules.find((rule) => rule.pattern.test(name))?.trade;
}

function firstValue(value) {
  return value?.split(/[;,]/).map((part) => part.trim()).find(Boolean) ?? "";
}

function cleanEmail(value) {
  const email = firstValue(value).toLowerCase().replace(/^mailto:/, "");
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : "";
}

function cleanPhone(value) {
  const phone = firstValue(value);
  return /\d{6}/.test(phone.replace(/\D/g, "")) ? phone : "";
}

function cleanWebsite(value) {
  const website = firstValue(value);
  return website.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

function csv(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

const candidates = new Map();
const craftCounts = new Map();
let relevantElements = 0;

const parser = parseOsm();
createReadStream(input).pipe(parser);

parser.on("data", (items) => {
  for (const item of items) {
    const tags = item.tags ?? {};
    const craftValues = String(tags.craft ?? "").split(";").map((value) => value.trim());
    const trade =
      craftValues.map((craft) => tradeByCraft.get(craft)).find(Boolean) ??
      inferTradeFromName(tags);
    if (!trade) continue;

    relevantElements += 1;
    craftCounts.set(trade, (craftCounts.get(trade) ?? 0) + 1);

    const name = tags.name?.trim();
    const city = (tags["addr:city"] ?? tags["addr:place"] ?? tags["addr:municipality"])?.trim();
    const postcode = tags["addr:postcode"]?.trim();
    const country = tags["addr:country"]?.trim().toUpperCase();
    const email = cleanEmail(tags.email ?? tags["contact:email"]);
    const phone = cleanPhone(tags.phone ?? tags["contact:phone"]);
    const domain = cleanWebsite(tags.website ?? tags["contact:website"]);

    // Geofabrikova meja lahko vsebuje nekaj objektov tik čez državno mejo.
    if (country && country !== "SI") continue;
    if (postcode && !/^\d{4}$/.test(postcode)) continue;
    if (/^\+(?:39|43|385)\b/.test(phone.replace(/\s+/g, ""))) continue;
    if (!name || !city || (!email && !phone)) continue;

    const street = tags["addr:street"]?.trim() ?? "";
    const houseNumber = tags["addr:housenumber"]?.trim() ?? "";
    const address = [street, houseNumber].filter(Boolean).join(" ");
    const sourceId = `${item.type}/${item.id}`;
    const key = `${name.toLocaleLowerCase("sl")}|${city.toLocaleLowerCase("sl")}|${trade}`;
    const candidate = {
      name,
      trade,
      city,
      email,
      phone,
      domain,
      address,
      registrationNumber: "",
      notes: `Vir: OpenStreetMap contributors (ODbL 1.0); ${sourceId}`,
    };

    const existing = candidates.get(key);
    if (!existing || Number(Boolean(email)) + Number(Boolean(phone)) > Number(Boolean(existing.email)) + Number(Boolean(existing.phone))) {
      candidates.set(key, candidate);
    }
  }
});

parser.on("error", (error) => {
  console.error("Branje OSM izvlečka ni uspelo:", error);
  process.exitCode = 1;
});

parser.on("end", () => {
  const rows = [...candidates.values()].sort(
    (a, b) => a.trade.localeCompare(b.trade) || a.city.localeCompare(b.city, "sl") || a.name.localeCompare(b.name, "sl"),
  );
  const header = ["name", "trade", "city", "email", "phone", "domain", "address", "registration_number", "notes"];
  const body = rows.map((row) => [
    row.name,
    row.trade,
    row.city,
    row.email,
    row.phone,
    row.domain,
    row.address,
    row.registrationNumber,
    row.notes,
  ].map(csv).join(","));

  writeFileSync(output, `${header.join(",")}\n${body.join("\n")}\n`, "utf8");

  const readyByTrade = Object.fromEntries(
    rows.reduce((counts, row) => counts.set(row.trade, (counts.get(row.trade) ?? 0) + 1), new Map()),
  );
  console.log(JSON.stringify({
    input,
    output,
    relevantElements,
    ready: rows.length,
    readyByTrade,
    observedByTrade: Object.fromEntries(craftCounts),
  }, null, 2));
});
