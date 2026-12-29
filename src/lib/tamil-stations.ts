// Imports name the .ts file so that scripts/update-stations.mts can run this
// with plain Node.
import {
  TAMIL_NAME,
  isBlockedStation,
  toStation,
  type RawStation,
  type Station,
} from "./station.ts";

export const ALL_TAMIL_STATIONS_LIMIT = 1000;

/**
 * Stations for Tamil listeners that the searches miss, since Radio Browser
 * doesn't say they are Tamil.
 */
export const EXTRA_STATION_IDS = [
  "9cea9ca8-d69e-41fc-9031-9ebc751dcdf9", // Raaga FM, Malaysia
  "3bd6f9ec-b35c-498d-85fc-6368c811029f", // AIR Raagam, classical music
];

/**
 * Stations found by tag or name rather than language. Some popular Tamil
 * stations (Suryan FM, SLBC Tamil National Service) have no language set;
 * a "tamil" tag alone is not enough when the station says it broadcasts
 * in other languages (a Malayalam station tagged tamil, for example).
 */
function isLikelyTamil(station: Station) {
  const language = station.language.toLowerCase().trim();
  return (
    language === "" ||
    language.includes("tamil") ||
    TAMIL_NAME.test(station.name)
  );
}

/**
 * Every Tamil station in Radio Browser, most played first. `request` fetches
 * a Radio Browser path (starting with `/json/...`).
 */
export async function findTamilStations(
  request: (path: string) => Promise<Response>,
): Promise<Station[]> {
  async function search(query: Record<string, string>) {
    const params = new URLSearchParams({
      ...query,
      limit: String(ALL_TAMIL_STATIONS_LIMIT),
      offset: "0",
      order: "clickcount",
      hidebroken: "true",
      reverse: "true",
    });
    const response = await request(`/json/stations/search?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch stations: ${response.status}`);
    }
    return (await response.json()) as RawStation[];
  }

  async function getExtraStations() {
    const ids = EXTRA_STATION_IDS.join(",");
    const response = await request(`/json/stations/byuuid?uuids=${ids}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch stations: ${response.status}`);
    }
    return (await response.json()) as RawStation[];
  }

  const byLanguage = await search({ language: "tamil" });
  // The extra requests only add stations: if one fails, keep the rest.
  const [byId, ...extras] = await Promise.allSettled([
    getExtraStations(),
    search({ tag: "tamil" }),
    search({ name: "tamil" }),
    search({ name: "தமிழ்" }),
  ]);

  const uniqueById = new Map<string, Station>();
  const add = (station: Station) => {
    if (
      station.stationuuid &&
      !uniqueById.has(station.stationuuid) &&
      !isBlockedStation(station)
    ) {
      uniqueById.set(station.stationuuid, station);
    }
  };
  byLanguage.map(toStation).forEach(add);
  if (byId.status === "fulfilled") byId.value.map(toStation).forEach(add);
  for (const result of extras) {
    if (result.status !== "fulfilled") continue;
    result.value.map(toStation).filter(isLikelyTamil).forEach(add);
  }

  return Array.from(uniqueById.values()).sort(
    (a, b) => b.clickcount - a.clickcount,
  );
}
