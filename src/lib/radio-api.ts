import { unstable_cache } from "next/cache";
import { toStation, type RawStation, type Station } from "@/src/lib/station";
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

async function fetchAllTamilStations(): Promise<Station[]> {
  const params = new URLSearchParams({
    language: "tamil",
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

  const data = (await response.json()) as RawStation[];
  const uniqueById = new Map<string, Station>();
  for (const raw of data) {
    const station = toStation(raw);
    if (station.stationuuid && !uniqueById.has(station.stationuuid)) {
      uniqueById.set(station.stationuuid, station);
    }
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
  ["tamil-stations-catalogue-v2"],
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
 * catalogue still resolve, so links shared earlier keep working.
 */
export async function getStationById(uuid: string): Promise<Station | null> {
  const catalogue = await getAllTamilStations().catch(() => [] as Station[]);
  const cached = catalogue.find((station) => station.stationuuid === uuid);
  if (cached) return cached;

  try {
    const response = await radioBrowserFetch(
      `/json/stations/byuuid/${encodeURIComponent(uuid)}`,
    );
    if (!response.ok) {
      console.error(`Failed to fetch station: ${response.status}`);
      return null;
    }

    const data = (await response.json()) as RawStation[];
    return data.length > 0 ? toStation(data[0]) : null;
  } catch (error) {
    console.error("Error fetching station:", error);
    return null;
  }
}
