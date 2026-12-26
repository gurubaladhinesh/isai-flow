/**
 * Brings src/data/stations.json up to date with Radio Browser and prints what
 * changed. Run by .github/workflows/stations.yml every week, or by hand:
 *   node scripts/update-stations.mts
 */
import { readFile, writeFile } from "node:fs/promises";
import { RADIO_BROWSER_HOSTS } from "../src/lib/radio-browser-hosts.ts";
import {
  updateSavedStations,
  type SavedStation,
} from "../src/lib/saved-stations.ts";
import { findTamilStations } from "../src/lib/tamil-stations.ts";

const FILE = new URL("../src/data/stations.json", import.meta.url);

async function request(path: string): Promise<Response> {
  let lastError: unknown;
  for (const host of RADIO_BROWSER_HOSTS) {
    try {
      const response = await fetch(`https://${host}${path}`, {
        headers: { "User-Agent": "isai-flow/1.0 (https://www.isaiflow.in)" },
        signal: AbortSignal.timeout(20_000),
      });
      if (response.ok) return response;
      lastError = new Error(`${host} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const saved = JSON.parse(await readFile(FILE, "utf8")) as SavedStation[];
const listed = await findTamilStations(request);

// A short answer means Radio Browser has a problem, not that they closed.
if (listed.length < saved.length * 0.7) {
  throw new Error(
    `Radio Browser lists only ${listed.length} stations (${saved.length} saved); nothing changed.`,
  );
}

const { stations, notes } = updateSavedStations(listed, saved);
await writeFile(FILE, `${JSON.stringify(stations, null, 2)}\n`);
console.log(notes.map((note) => `- ${note}`).join("\n") || "Nothing changed.");
