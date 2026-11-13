/**
 * Reads United's award results from a file saved in an ordinary browser and
 * prints every option with its miles, taxes and cash price:
 *
 *   npm run united:read -- <file> [--rate 0.016] [--passengers 1] [--json | --csv]
 *
 * <file> is one of:
 *  - a HAR file: open United's award results in Chrome with DevTools open on
 *    the Network tab (reload the page if it was already open), then use
 *    "Export HAR" (the download arrow). Chrome's standard export leaves out
 *    cookies and sign-in headers; keep the file private anyway and delete it
 *    when done.
 *  - one answer saved as .json (Network → FetchFlights → Response, copied).
 *  - a folder of answers, e.g. one under .worker-data/captures.
 *
 * Only flight data is printed, never anything else the file holds. --json
 * prints the options as Milepost stores them, --csv a table for a
 * spreadsheet. The cash price uses --rate (default 0.016 per mile, taxes
 * added), not the team's pricing rules.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { readUnitedAnswers, type UnitedReading } from "../src/core/airlines/united-results";
import { priceWithRule } from "../src/core/pricing/compute-cash";
import type { AwardOption, PriceRule } from "../src/core/types";

const DEFAULT_RATE = 0.016;
const MAX_PASSENGERS = 9;
const MAX_LISTED_ANSWERS = 25;
const MAX_SAMPLE_CHARS = 3_000;
const UNITED_HOST = /(^|\.)united\.com$/i;

interface Answer {
  /** Where the answer came from: the address path in a HAR, or a file name. */
  source: string;
  payload: unknown;
}

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function harEntries(value: unknown): Fields[] | null {
  if (!isFields(value) || !isFields(value.log) || !Array.isArray(value.log.entries)) return null;
  return value.log.entries.filter(isFields);
}

/** United's JSON answers inside a HAR file; everything else in it is ignored. */
function answersFromHar(entries: Fields[]): Answer[] {
  const answers: Answer[] = [];
  for (const entry of entries) {
    const request = isFields(entry.request) ? entry.request : {};
    const response = isFields(entry.response) ? entry.response : {};
    const content = isFields(response.content) ? response.content : {};
    if (typeof request.url !== "string" || typeof content.text !== "string") continue;
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      continue;
    }
    if (!UNITED_HOST.test(url.hostname)) continue;
    const text =
      content.encoding === "base64"
        ? Buffer.from(content.text, "base64").toString("utf8")
        : content.text;
    const payload = parseJson(text);
    if (payload !== undefined) answers.push({ source: url.pathname, payload });
  }
  return answers;
}

async function readAnswers(path: string): Promise<Answer[]> {
  if ((await stat(path)).isDirectory()) {
    const names = (await readdir(path)).filter((name) => name.endsWith(".json")).sort();
    const answers: Answer[] = [];
    for (const name of names) {
      const payload = parseJson(await readFile(join(path, name), "utf8"));
      if (payload !== undefined) answers.push({ source: name, payload });
    }
    return answers;
  }
  const parsed = parseJson(await readFile(path, "utf8"));
  if (parsed === undefined) throw new Error(`${basename(path)} is not a HAR or JSON file.`);
  const entries = harEntries(parsed);
  return entries ? answersFromHar(entries) : [{ source: basename(path), payload: parsed }];
}

function sample(value: unknown): string {
  const text = JSON.stringify(value, null, 2);
  return text.length > MAX_SAMPLE_CHARS ? `${text.slice(0, MAX_SAMPLE_CHARS)}\n…` : text;
}

function listAnswers(answers: Answer[]): void {
  const sized = answers
    .map((answer) => ({ ...answer, size: JSON.stringify(answer.payload).length }))
    .sort((a, b) => b.size - a.size)
    .slice(0, MAX_LISTED_ANSWERS);
  for (const answer of sized) {
    console.error(`  ${answer.source}  (${Math.ceil(answer.size / 1024)} kB)`);
  }
}

function cashRule(rate: number): PriceRule {
  const epoch = new Date(0).toISOString();
  return {
    id: "united-read",
    lineageId: "united-read",
    airlineId: "united",
    match: { type: "default" },
    ratePerMile: rate,
    addTaxes: true,
    rounding: 0.01,
    currency: "USD",
    effectiveFrom: epoch,
    supersededAt: null,
    createdBy: "united-read",
    createdAt: epoch,
  };
}

/** The cash price for all passengers, or null when the rate hides it. */
function cashFor(option: AwardOption, rule: PriceRule, passengers: number) {
  const cash = priceWithRule(
    {
      miles: option.miles,
      taxes: option.taxes,
      taxesCurrency: option.taxesCurrency,
      passengers,
    },
    rule,
  );
  return cash.status === "priced" ? cash : null;
}

/** "2026-12-13T06:00" → "2026-12-13 06:00"; only the time when it is the same day as `day`. */
function shortTime(time: string, day?: string): string {
  const [date, clock] = time.split("T");
  return date === day ? clock : `${date} ${clock}`;
}

/**
 * One row per option. The table shows "12,500" and "5.60 USD"; the CSV keeps
 * plain numbers with the currency in a column of its own, for a spreadsheet.
 */
function rows(
  options: AwardOption[],
  rule: PriceRule,
  passengers: number,
  forCsv: boolean,
): string[][] {
  return options.map((option) => {
    const cash = cashFor(option, rule, passengers);
    const taxesLeftOut = cash?.taxesLeftOut === "currency_mismatch" ? " (taxes not added)" : "";
    const cashCell = cash === null ? "" : cash.total.toFixed(2);
    return [
      shortTime(option.departsAt),
      shortTime(option.arrivesAt, option.departsAt.split("T")[0]),
      [option.origin, ...option.stopAirports, option.destination].join("-"),
      option.flightNumbers.join(" + "),
      option.operatingAirlines.join(", "),
      option.cabin,
      option.awardLabel ?? "",
      forCsv ? String(option.miles) : option.miles.toLocaleString("en-US"),
      forCsv ? String(option.taxes) : `${option.taxes.toFixed(2)} ${option.taxesCurrency}`,
      ...(forCsv ? [option.taxesCurrency] : []),
      option.seatsLeft === null ? "" : String(option.seatsLeft),
      forCsv || cash === null ? cashCell : `${cashCell} ${cash.currency}${taxesLeftOut}`,
    ];
  });
}

function headings(rate: number, passengers: number, forCsv: boolean): string[] {
  const who = passengers === 1 ? "" : ` x${passengers}`;
  return [
    "Departs",
    "Arrives",
    "Route",
    "Flights",
    "Operated by",
    "Cabin",
    "Award",
    "Miles",
    "Taxes",
    ...(forCsv ? ["Taxes currency"] : []),
    "Seats",
    forCsv ? `Cash USD @${rate}${who}` : `Cash @${rate}${who}`,
  ];
}

function printTable(table: string[][]): void {
  const widths = table[0].map((_, column) => Math.max(...table.map((row) => row[column].length)));
  for (const row of table) {
    console.log(
      row
        .map((cell, column) => cell.padEnd(widths[column]))
        .join("  ")
        .trimEnd(),
    );
  }
}

function csvCell(cell: string): string {
  return /[",\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

function explainUnread(reading: UnitedReading): void {
  if (reading.firstUnread === null) return;
  console.error(
    `\nLeft out ${reading.productCount - reading.options.length} of ${reading.productCount} ` +
      "fares whose miles, taxes or cabin could not be read. The first, as United wrote it:",
  );
  console.error(sample(reading.firstUnread));
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      rate: { type: "string" },
      passengers: { type: "string" },
      json: { type: "boolean" },
      csv: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  const usage =
    "npm run united:read -- <file.har | answer.json | folder> [--rate 0.016] [--passengers 1] [--json | --csv]";
  if (values.help || positionals.length !== 1) {
    console.log(usage);
    if (!values.help) process.exitCode = 1;
    return;
  }
  const rate = values.rate === undefined ? DEFAULT_RATE : Number(values.rate);
  const passengers = values.passengers === undefined ? 1 : Number(values.passengers);
  if (!Number.isFinite(rate) || rate < 0) throw new Error("--rate must be a number such as 0.016.");
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > MAX_PASSENGERS) {
    throw new Error(`--passengers must be a whole number from 1 to ${MAX_PASSENGERS}.`);
  }

  const answers = await readAnswers(positionals[0]);
  const reading = readUnitedAnswers(answers.map((answer) => answer.payload));

  if (!reading.recognized) {
    console.error(
      `No answer from United here holds United's flight list (${answers.length} read).`,
    );
    if (answers.length > 0) {
      console.error("These were in it, largest first:");
      listAnswers(answers);
    }
    console.error(
      "\nOpen DevTools on the Network tab before United's results load (or reload the results " +
        "page with it open), then save again.",
    );
    process.exitCode = 1;
    return;
  }
  if (reading.productCount > 0 && reading.options.length === 0) {
    console.error(
      `Found United's flight list (${reading.flightCount} flights, ${reading.productCount} fares) ` +
        "but could not read any fare. United's format differs from what the reader expects " +
        "(src/core/airlines/united-results.ts).",
    );
    explainUnread(reading);
    process.exitCode = 1;
    return;
  }

  if (values.json) {
    console.log(JSON.stringify(reading.options, null, 2));
  } else {
    const rule = cashRule(rate);
    const forCsv = values.csv === true;
    const table = [
      headings(rate, passengers, forCsv),
      ...rows(reading.options, rule, passengers, forCsv),
    ];
    if (forCsv) {
      for (const row of table) console.log(row.map(csvCell).join(","));
    } else {
      console.log(
        `\n${reading.options.length} award options on ${reading.flightCount} flights ` +
          "(miles and taxes per passenger):\n",
      );
      printTable(table);
    }
  }
  explainUnread(reading);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
