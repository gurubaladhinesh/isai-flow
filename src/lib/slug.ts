import type { Station } from "./station";

const FILLER_WORDS = new Set(["live", "online", "hd", "mhz", "kbps"]);

/**
 * The short URL name for a station: English letters and digits only, without
 * its frequency or filler words ("Hello FM 106.4" → "hello-fm"). Empty when
 * the name has no English letters or digits.
 */
export function createShortSlug(name: string): string {
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/\b\d{2,3}[.-]\d\b/g, " ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const short = words
    .filter((word) => !FILLER_WORDS.has(word) && !/^\d{3,4}$/.test(word))
    .join("-");
  // "Live FM" and "OLI 968" would be left with too little to go by.
  return (short.length < 4 ? words.join("-") : short)
    .slice(0, 60)
    .replace(/-$/, "");
}

/** The name part of the older URLs, which began with the station's ID. */
function createSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-\u0B80-\u0BFF]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

/**
 * A station's page. Stations without a short URL (outside the Tamil list, or
 * favourites saved in a browser before short URLs) use the older form with
 * the ID, which redirects to the short one when there is one.
 */
export function getStationUrl(
  station: Pick<Station, "stationuuid" | "name" | "slug">,
): string {
  if (station.slug) return `/station/${station.slug}`;
  const slug = createSlug(station.name);
  return `/station/${station.stationuuid}${slug ? `-${slug}` : ""}`;
}

const STATION_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * The station ID at the start of an older station URL, or null for a short
 * one. e.g. "96144e01-...-c81-radio-mirchi" → "96144e01-...-c81"
 */
export function extractStationId(param: string): string | null {
  return param.match(STATION_ID)?.[0].toLowerCase() ?? null;
}

/**
 * The readable station name kept in an older URL after the ID, e.g.
 * "96144e01-...-c81-radio-mirchi" → "radio mirchi". Empty when there is none.
 */
export function extractStationSlugName(param: string): string {
  const id = extractStationId(param);
  if (!id) return "";
  let rest = param.slice(id.length);
  try {
    rest = decodeURIComponent(rest);
  } catch {
    // Keep the raw text if it isn't valid percent-encoding.
  }
  return rest.replace(/[-_]+/g, " ").trim();
}
