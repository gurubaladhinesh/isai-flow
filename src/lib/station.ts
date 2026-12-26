/**
 * The station fields Isai Flow uses. Radio Browser returns ~40 fields per
 * station; we keep only these so page payloads and localStorage stay small.
 * This module is safe to import from client components.
 */
export interface Station {
  stationuuid: string;
  name: string;
  favicon: string;
  url: string;
  url_resolved: string;
  homepage: string;
  country: string;
  state: string;
  language: string;
  tags: string;
  codec: string;
  bitrate: number;
  hls: number;
  clickcount: number;
  /** The short name in its page's URL; missing outside the Tamil list. */
  slug?: string;
}

export type RawStation = Partial<Record<keyof Station, unknown>>;

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Keeps only the fields we use. Also accepts older, full records. */
export function toStation(raw: RawStation): Station {
  return {
    stationuuid: asString(raw.stationuuid),
    name: asString(raw.name).trim(),
    favicon: asString(raw.favicon).trim(),
    url: asString(raw.url).trim(),
    url_resolved: asString(raw.url_resolved).trim(),
    homepage: asString(raw.homepage).trim(),
    country: asString(raw.country).trim(),
    state: asString(raw.state).trim(),
    language: asString(raw.language).trim(),
    tags: asString(raw.tags).trim(),
    codec: asString(raw.codec).trim(),
    bitrate: asNumber(raw.bitrate),
    hls: asNumber(raw.hls),
    clickcount: asNumber(raw.clickcount),
    ...(typeof raw.slug === "string" && raw.slug ? { slug: raw.slug } : {}),
  };
}

/** Countries whose stations Isai Flow never lists or shows a page for. */
const BLOCKED_COUNTRIES = new Set(["pakistan"]);

/**
 * Stations kept off the site entirely: from a blocked country, or naming
 * one. Radio Browser lists some (a Pakistani pizza chain's stream) as Tamil
 * among many languages.
 */
export function isBlockedStation(
  station: Pick<Station, "country" | "name">,
): boolean {
  const country = station.country.toLowerCase().trim();
  if (BLOCKED_COUNTRIES.has(country)) return true;
  const name = station.name.toLowerCase();
  return [...BLOCKED_COUNTRIES].some((blocked) => name.includes(blocked));
}

export function isStationLike(value: unknown): value is RawStation {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as RawStation).stationuuid === "string" &&
    typeof (value as RawStation).name === "string"
  );
}

const UPPERCASE_WORDS = new Set(["fm", "am", "air", "hd", "tv", "ks", "msv", "jn", "ttr", "ibc", "trt", "slbc", "sl", "ar", "cir"]);

/** Typing mistakes in Radio Browser's names, checked against the station. */
const NAME_FIXES: Record<string, string> = {
  "akkini fi": "Akkini FM",
  "ait tirunelveli fm": "AIR Tirunelveli FM",
};

/**
 * Turns slug-like names from Radio Browser ("90s-tamil-melodies",
 * "Aanmeega_Sudar") into readable titles ("90s Tamil Melodies").
 * Names that already contain spaces are left as their owners wrote them.
 */
export function getStationDisplayName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return "Untitled Station";
  const fixed = NAME_FIXES[trimmed.toLowerCase()];
  if (fixed) return fixed;
  if (/\s/.test(trimmed) || !/[-_]/.test(trimmed)) return trimmed;

  return trimmed
    .replace(/(\d+)-(\d)(?=[-_]|$)/g, "$1.$2") // 89-4 → 89.4
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (UPPERCASE_WORDS.has(lower) || /^hd\d$/.test(lower)) {
        return word.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

export function parseStationTags(station: Pick<Station, "tags">): string[] {
  if (!station.tags) return [];
  return station.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/** "Tamil" in English or Tamil script, as it appears in station names. */
export const TAMIL_NAME = /tamil|தமிழ்/i;

/**
 * The language to show for a station. Radio Browser entries are filled in by
 * volunteers, and some Tamil stations outside Tamil Nadu carry the local
 * language instead ("english" for one in Maryland), so a station that calls
 * itself Tamil, or has no language set, is shown as Tamil.
 */
export function getStationLanguage(
  station: Pick<Station, "language" | "name">,
): string {
  const languages = station.language
    .split(",")
    .map((language) => language.trim())
    .filter(Boolean);
  const listsTamil = languages.some((language) => /tamil/i.test(language));
  if (languages.length === 0 || (!listsTamil && TAMIL_NAME.test(station.name))) {
    return "Tamil";
  }
  return languages
    .map((language) =>
      language.replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()),
    )
    .join(", ");
}

/**
 * Whether a station is certain to be a Tamil one, for "Surprise me". The
 * catalogue also lists stations with Tamil among several languages, which may
 * be playing something else. These count as certain: Tamil is the only
 * language listed, the station calls itself Tamil, it lists Tamil among others
 * and is in Tamil Nadu (FM Rainbow Chennai), or it lists no language but is
 * tagged Tamil.
 */
export function isDefinitelyTamil(
  station: Pick<Station, "language" | "name" | "tags" | "state">,
): boolean {
  if (TAMIL_NAME.test(station.name)) return true;
  const languages = station.language
    .split(",")
    .map((language) => language.trim())
    .filter(Boolean);
  if (languages.length === 0) return TAMIL_NAME.test(station.tags);
  // Radio Browser writes the state as "Tamil Nādu".
  const inTamilNadu = /^tamil ?nadu$/.test(normalizeText(station.state));
  return inTamilNadu
    ? languages.some((language) => TAMIL_NAME.test(language))
    : languages.every((language) => TAMIL_NAME.test(language));
}

const SHORT_COUNTRY_NAMES: Record<string, string> = {
  "The United Kingdom Of Great Britain And Northern Ireland": "UK",
};

/** The country as shown in chips and labels; Radio Browser's name can be long. */
export function getCountryLabel(country: string): string {
  return SHORT_COUNTRY_NAMES[country] ?? country;
}

/** Short place label for tiles and the player: state, else country. */
export function getStationPlace(station: Pick<Station, "state" | "country">): string {
  return station.state || getCountryLabel(station.country) || "Tamil";
}

/** Removes accents so "Tamil Nādu" matches "tamil nadu". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
