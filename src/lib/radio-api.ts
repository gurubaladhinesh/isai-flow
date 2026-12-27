import { unstable_cache } from "next/cache";
import savedStations from "@/src/data/stations.json";
import {
  applySavedStations,
  savedToStation,
  type SavedStation,
} from "@/src/lib/saved-stations";
import { findTamilStations } from "@/src/lib/tamil-stations";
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

export const SAVED_STATIONS: SavedStation[] = savedStations;

const getListedStations = unstable_cache(
  () => findTamilStations(radioBrowserFetch),
  ["tamil-stations-catalogue-v4"],
  { revalidate: 3600 },
);

/**
 * The whole Tamil catalogue (about 200 stations), most played first.
 * One cached request backs the home page, search, genre and location pages,
 * related stations and the sitemap.
 */
export async function getAllTamilStations(): Promise<Station[]> {
  // Outside the cache, so a deploy with a new saved list applies at once.
  return applySavedStations(await getListedStations(), SAVED_STATIONS);
}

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
 * The station behind a short URL, or null when there is none. One in the
 * saved list always resolves: if Radio Browser has dropped it or is down, it
 * comes back as it was saved. The URL of a duplicate gives the station it was
 * combined into, whose slug differs.
 */
export async function getStationBySlug(slug: string): Promise<Station | null> {
  const saved = SAVED_STATIONS.find(
    (line) => line.slug === slug || line.oldSlugs?.includes(slug),
  );
  if (!saved) {
    // Not caught: a failed request must not turn a new station into a 404.
    const catalogue = await getAllTamilStations();
    return catalogue.find((station) => station.slug === slug) ?? null;
  }

  const catalogue = await getAllTamilStations().catch(() => [] as Station[]);
  const listed = catalogue.find((station) => station.slug === saved.slug);
  if (listed) return listed;

  // Radio Browser leaves stations it finds broken out of the list.
  const station = await getStationById(saved.ids[0]).catch(() => null);
  return station
    ? { ...station, slug: saved.slug, name: saved.name }
    : savedToStation(saved);
}

/** The short URL name for an ID in an older URL, or null if it has none. */
export async function getSlugById(uuid: string): Promise<string | null> {
  const saved = SAVED_STATIONS.find((line) => line.ids.includes(uuid));
  if (saved) return saved.slug;
  const catalogue = await getAllTamilStations().catch(() => [] as Station[]);
  return (
    catalogue.find((station) => station.stationuuid === uuid)?.slug ?? null
  );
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
