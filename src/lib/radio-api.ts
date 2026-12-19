import { unstable_cache } from "next/cache";
import {
  isBlockedStation,
  toStation,
  type RawStation,
  type Station,
} from "@/src/lib/station";
import { RADIO_BROWSER_HOSTS } from "@/src/lib/radio-browser-hosts";

export type { Station } from "@/src/lib/station";

const REQUEST_TIMEOUT_MS = 8000;
const USER_AGENT = "isai-flow/1.0 (https://www.isaiflow.in)";

/**
 * Fetches a Radio Browser path from the first mirror that answers.
 * `path` starts with `/json/...`.
 */
async function radioBrowserFetch(path: string): Promise<Response> {
  let lastError: unknown = null;

  for (const host of RADIO_BROWSER_HOSTS) {
    try {
      const response = await fetch(`https://${host}${path}`, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: 3600 },
      });

      // 4xx means the request itself is wrong; another mirror won't help.
      if (response.ok || (response.status >= 400 && response.status < 500)) {
        return response;
      }
      lastError = new Error(`${host} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Radio Browser mirrors failed");
}

export const ALL_TAMIL_STATIONS_LIMIT = 1000;

async function searchStations(query: Record<string, string>) {
  const params = new URLSearchParams({
    ...query,
    limit: String(ALL_TAMIL_STATIONS_LIMIT),
    offset: "0",
    order: "clickcount",
    hidebroken: "true",
    reverse: "true",
  });
  const response = await radioBrowserFetch(
    `/json/stations/search?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch stations: ${response.status}`);
  }
  return (await response.json()) as RawStation[];
}

const TAMIL_NAME = /tamil|தமிழ்/i;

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

async function fetchAllTamilStations(): Promise<Station[]> {
  const byLanguage = await searchStations({ language: "tamil" });
  // The extra searches only add stations: if one fails, keep the rest.
  const extras = await Promise.allSettled([
    searchStations({ tag: "tamil" }),
    searchStations({ name: "tamil" }),
    searchStations({ name: "தமிழ்" }),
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
  for (const result of extras) {
    if (result.status !== "fulfilled") continue;
    result.value.map(toStation).filter(isLikelyTamil).forEach(add);
  }

  return Array.from(uniqueById.values()).sort(
    (a, b) => b.clickcount - a.clickcount,
  );
}

/**
 * The whole Tamil catalogue (about 200 stations), most played first.
 * One cached request backs the home page, search, genre and location pages,
 * related stations and the sitemap.
 */
export const getAllTamilStations = unstable_cache(
  fetchAllTamilStations,
  ["tamil-stations-catalogue-v4"],
  { revalidate: 3600 },
);

export async function getTamilStations(
  options: { offset?: number; limit?: number } = {},
): Promise<Station[]> {
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.max(1, options.limit ?? 32);
  const stations = await getAllTamilStations();
  return stations.slice(offset, offset + limit);
}

/**
 * Fetches a single station by its UUID. Stations that are not in the Tamil
 * catalogue still resolve, so links shared earlier keep working. Returns
 * null only when the directory says the station doesn't exist; a failed
 * request throws, so a cached page isn't replaced by a "removed" one.
 * A blocked station (see isBlockedStation) is returned as it is: callers
 * decide what to show for it.
 */
export async function getStationById(uuid: string): Promise<Station | null> {
  const catalogue = await getAllTamilStations().catch(() => [] as Station[]);
  const cached = catalogue.find((station) => station.stationuuid === uuid);
  if (cached) return cached;

  const response = await radioBrowserFetch(
    `/json/stations/byuuid/${encodeURIComponent(uuid)}`,
  );
  if (response.status >= 400 && response.status < 500) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch station: ${response.status}`);
  }

  const data = (await response.json()) as RawStation[];
  return data.length > 0 ? toStation(data[0]) : null;
}

/**
 * Stations whose name contains `name`, from the whole directory (not only
 * the Tamil catalogue). Used to find where a removed station went.
 */
export async function searchStationsByName(name: string): Promise<Station[]> {
  const params = new URLSearchParams({
    name,
    limit: "50",
    hidebroken: "true",
    order: "clickcount",
    reverse: "true",
  });
  const response = await radioBrowserFetch(
    `/json/stations/search?${params.toString()}`,
  );
  if (!response.ok) return [];
  return ((await response.json()) as RawStation[])
    .map(toStation)
    .filter((station) => !isBlockedStation(station));
}
