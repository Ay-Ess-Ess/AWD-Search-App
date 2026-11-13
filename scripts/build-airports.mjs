#!/usr/bin/env node
/**
 * Builds the airport list behind the From / To autocomplete.
 *
 * It downloads the public-domain OurAirports list, keeps the airports that
 * have scheduled passenger flights and an IATA code, and writes them to
 * src/core/airports/airports.data.json as small tuples:
 *
 *   [code, name, city, countryCode, isLarge]
 *   ["EWR","Newark Liberty International Airport","Newark","US",1]
 *
 * Run it by hand when the list needs a refresh:
 *
 *   node scripts/build-airports.mjs
 *
 * It needs Node 20 or newer and no packages.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv";
const OUTPUT_FILE = fileURLToPath(
  new URL("../src/core/airports/airports.data.json", import.meta.url),
);

// The request names the tool only. It must never carry personal information.
const USER_AGENT = "airport-data-build";

const KEPT_TYPES = new Set(["large_airport", "medium_airport"]);
const IATA_CODE = /^[A-Z]{3}$/;

// Airports that were given a new IATA code while the old one is still in
// everyday use (old searches, saved flights, some airline pages). OurAirports
// lists only the new code, so the old code is written as a second entry that
// points at the same airport. To avoid inventing data, an alias is only added
// when the OurAirports row itself mentions the old code in its keywords.
const FORMER_CODES = [
  // Chișinău, Moldova: KIV was replaced by RMO in 2024.
  { formerCode: "KIV", currentCode: "RMO" },
];

// The city a traveller types for a well-known airport, where the source names
// the suburb the airport stands in ("Ferno (VA)" for Milan Malpensa, "Narita"
// for Tokyo Narita, "Dulles" for Washington Dulles). Hand-kept on purpose and
// limited to major airports: add a line when a label looks wrong in the
// From / To fields.
const CITY_NAMES = {
  ATH: "Athens",
  BGY: "Milan",
  BRU: "Brussels",
  CAN: "Guangzhou",
  CDG: "Paris",
  DWC: "Dubai",
  EDI: "Edinburgh",
  EZE: "Buenos Aires",
  FRA: "Frankfurt",
  GIG: "Rio de Janeiro",
  HEL: "Helsinki",
  HNL: "Honolulu",
  IAD: "Washington",
  KIV: "Chișinău",
  KUL: "Kuala Lumpur",
  LIN: "Milan",
  LTN: "London",
  MAN: "Manchester",
  MCT: "Muscat",
  MXP: "Milan",
  NRT: "Tokyo",
  ORY: "Paris",
  OSL: "Oslo",
  OTP: "Bucharest",
  PVG: "Shanghai",
  RMO: "Chișinău",
  SAW: "Istanbul",
  SHA: "Shanghai",
  STN: "London",
  SYD: "Sydney",
  TPE: "Taipei",
  TSA: "Taipei",
  WMI: "Warsaw",
};

/**
 * Splits CSV text into rows of fields.
 *
 * A simple split on commas and line breaks would be wrong: a quoted field may
 * contain commas, line breaks and quotes (written as two quotes in a row).
 * So the text is read one character at a time, remembering whether we are
 * inside a quoted field.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let insideQuotes = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (insideQuotes) {
      if (char !== '"') {
        field += char;
      } else if (text[index + 1] === '"') {
        // Two quotes in a row inside a quoted field mean one literal quote.
        field += '"';
        index += 1;
      } else {
        insideQuotes = false;
      }
      continue;
    }

    if (char === '"') {
      insideQuotes = true;
    } else if (char === ",") {
      endField();
    } else if (char === "\n") {
      endRow();
    } else if (char !== "\r") {
      // "\r" is skipped so Windows line endings (\r\n) end a row only once.
      field += char;
    }
  }

  // The last row has no line break after it when the file does not end with one.
  if (field !== "" || row.length > 0) endRow();
  return rows;
}

/** Finds a column by its name in the header row, so a reordered file still works. */
function columnIndex(header, name) {
  const index = header.indexOf(name);
  if (index === -1) throw new Error(`The airports file has no "${name}" column.`);
  return index;
}

/**
 * Cleans a text field for display. The source has a few names with stray
 * spaces ("Amravati  Airport"), which would show up in the autocomplete.
 */
function tidyText(value) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/** Turns the parsed CSV rows into the tuples we keep, one per airport code. */
function selectAirports(rows) {
  const [header, ...dataRows] = rows;
  const typeColumn = columnIndex(header, "type");
  const nameColumn = columnIndex(header, "name");
  const countryColumn = columnIndex(header, "iso_country");
  const cityColumn = columnIndex(header, "municipality");
  const scheduledColumn = columnIndex(header, "scheduled_service");
  const codeColumn = columnIndex(header, "iata_code");
  const keywordsColumn = columnIndex(header, "keywords");

  const tuplesByCode = new Map();
  const keywordsByCode = new Map();

  for (const row of dataRows) {
    const type = row[typeColumn];
    const code = row[codeColumn] ?? "";
    if (!KEPT_TYPES.has(type)) continue;
    if (row[scheduledColumn] !== "yes") continue;
    if (!IATA_CODE.test(code)) continue;

    const isLarge = type === "large_airport" ? 1 : 0;
    const existing = tuplesByCode.get(code);
    // The source occasionally lists one code twice. Keep the first row, unless
    // the later one is the large airport: that is the one travellers mean.
    if (existing !== undefined && (existing[4] === 1 || isLarge === 0)) continue;

    const name = tidyText(row[nameColumn]);
    const city = CITY_NAMES[code] ?? tidyText(row[cityColumn]);
    const country = tidyText(row[countryColumn]);
    tuplesByCode.set(code, [code, name, city, country, isLarge]);
    keywordsByCode.set(code, row[keywordsColumn] ?? "");
  }

  for (const { formerCode, currentCode } of FORMER_CODES) {
    // The source lists the old code as an airport of its own: nothing to add.
    if (tuplesByCode.has(formerCode)) continue;

    const current = tuplesByCode.get(currentCode);
    const keywords = (keywordsByCode.get(currentCode) ?? "").split(/[\s,]+/);
    if (current === undefined || !keywords.includes(formerCode)) {
      console.warn(
        `Skipped the former code ${formerCode}: the source no longer links it to ${currentCode}.`,
      );
      continue;
    }
    const city = CITY_NAMES[formerCode] ?? current[2];
    tuplesByCode.set(formerCode, [formerCode, current[1], city, current[3], current[4]]);
  }

  // Codes are plain capital letters, so a simple comparison sorts them A to Z.
  return [...tuplesByCode.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/** One tuple per line: still compact, and a data refresh shows up as a readable diff. */
function toJson(tuples) {
  const lines = tuples.map((tuple) => JSON.stringify(tuple));
  return `[\n${lines.join(",\n")}\n]\n`;
}

async function main() {
  const response = await fetch(SOURCE_URL, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  }
  const csv = await response.text();

  const airports = selectAirports(parseCsv(csv));
  if (airports.length === 0) {
    throw new Error("No airports matched. The file layout may have changed.");
  }

  writeFileSync(OUTPUT_FILE, toJson(airports), "utf8");
  console.log(`Wrote ${airports.length} airports to ${OUTPUT_FILE}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
