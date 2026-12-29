import {
  getStationDisplayName,
  isDefinitelyTamil,
  normalizeText,
  type Station,
} from "@/src/lib/station";

/**
 * Genre and location pages are built from the whole catalogue. Most Radio
 * Browser stations have no tags, so we also read the station name
 * ("tamil-amuthu-bakthi-radio" is devotional, "80s-tamil-hits" is retro).
 */

function stationHaystack(station: Station): string {
  return normalizeText(
    [station.name.replace(/[-_]+/g, " "), station.tags.replace(/,/g, " ")].join(
      " ",
    ),
  );
}

export interface Genre {
  slug: string;
  label: string;
  /** Short label for filter chips. */
  chip: string;
  pattern: RegExp;
  description: string;
  /** Page title (before the site name), worded the way people search. */
  seoTitle: string;
  /** Marks the genre's stations in the directory. */
  color: string;
  /** A light background that `color` is readable on. */
  tint: string;
}

export const GENRES: Genre[] = [
  {
    slug: "film",
    label: "Tamil Film Songs",
    seoTitle: "Tamil Film Songs Radio – Listen to Cinema Hits Live",
    chip: "Film songs",
    color: "#1f6f61",
    tint: "#d6f0ea",
    pattern:
      /film|cinema|kollywood|movie|hits|melod|songs|mellisai|melisai|ilaiyaraaja|ilayaraja|rahman|\barr\b|harris|chitra|viswanathan|\bmsv\b|mohan|superhit/,
    description:
      "Non-stop Kollywood hits, melodies and composer specials from Ilaiyaraaja, A. R. Rahman, M. S. Viswanathan and more.",
  },
  {
    slug: "fm",
    label: "FM Radio",
    seoTitle: "Tamil FM Radio Stations List – Listen Live Online",
    chip: "FM",
    color: "#2c5a86",
    tint: "#dbe7f3",
    pattern: /fm/,
    description:
      "Tamil FM channels with live hosts, film music and local programming.",
  },
  {
    slug: "retro",
    label: "Retro & Evergreen",
    seoTitle: "Old Tamil Songs Radio – Retro & Evergreen Hits Live",
    chip: "Retro",
    color: "#9c4f1b",
    tint: "#f8e3d0",
    pattern: /retro|evergreen|oldhits|old hits|\bold\b|\bclassics?\b|70s|80s|90s|viswanathan|\bmsv\b/,
    description:
      "Evergreen Tamil songs from the 70s, 80s and 90s — the classics your family still sings along to.",
  },
  {
    slug: "devotional",
    label: "Devotional",
    seoTitle: "Tamil Devotional Radio – Bakthi Songs Live Online",
    chip: "Devotional",
    color: "#765c00",
    tint: "#f6ebc4",
    pattern:
      /devotional|bhakti|bakthi|bhajan|aanmeega|spiritual|christian|catholic|gospel|worship|islam|quran|hindu|shaiva|shiva|religio|jehovah|thiruneri|dharisanam/,
    description:
      "Hindu, Christian and Islamic devotional stations — bhajans, slokas, hymns and spiritual talks in Tamil.",
  },
  {
    slug: "carnatic",
    label: "Carnatic & Classical",
    seoTitle: "Carnatic Music Radio – Tamil Classical Live Online",
    chip: "Carnatic",
    color: "#7a3f7d",
    tint: "#efdff0",
    pattern: /carnatic|classical|instrumental|ragam|raagam|\braga\b|veena|nadaswaram|kutcheri/,
    description:
      "Carnatic, classical and instrumental Tamil music — ragas, kritis and soothing instrumentals.",
  },
  {
    slug: "news",
    label: "News & Talk",
    seoTitle: "Tamil News Radio – Live News & Talk Stations",
    chip: "News",
    color: "#3f4a47",
    tint: "#e1e7e5",
    pattern: /news|talk|\bibc\b|current affairs|slbc/,
    description:
      "Tamil news, current affairs and talk radio from India, Sri Lanka and the diaspora.",
  },
  {
    slug: "comedy",
    label: "Comedy",
    seoTitle: "Tamil Comedy Radio – Listen Live Online",
    chip: "Comedy",
    color: "#a93341",
    tint: "#f8dcdf",
    pattern: /comedy|vadivelu|nagaichuvai/,
    description: "Tamil comedy radio — classic film comedy tracks and laughs all day.",
  },
];

export function getGenre(slug: string): Genre | undefined {
  return GENRES.find((genre) => genre.slug === slug);
}

export function stationMatchesGenre(station: Station, genre: Genre): boolean {
  return genre.pattern.test(stationHaystack(station));
}

/** Most telling genre first: "FM" fits half the catalogue, so it goes last. */
const PRIMARY_GENRE_ORDER = [
  "devotional",
  "carnatic",
  "comedy",
  "retro",
  "news",
  "film",
  "fm",
];

/** The one genre that describes a station best, if it matches any. */
export function getPrimaryGenre(station: Station): Genre | undefined {
  const matching = GENRES.filter((genre) => stationMatchesGenre(station, genre));
  return PRIMARY_GENRE_ORDER.map((slug) =>
    matching.find((genre) => genre.slug === slug),
  ).find((genre) => genre !== undefined);
}

/**
 * The stations next/previous should move through once `station` plays: those
 * of `stations` with the same primary genre, in the same order. Null when it
 * has no genre, or no other station shares it.
 */
export function getGenreQueue(
  station: Station,
  stations: Station[],
): Station[] | null {
  const genre = getPrimaryGenre(station);
  if (!genre) return null;
  const queue = stations.filter(
    (item) =>
      item.stationuuid === station.stationuuid ||
      getPrimaryGenre(item) === genre,
  );
  if (!queue.some((item) => item.stationuuid === station.stationuuid)) {
    queue.unshift(station);
  }
  return queue.length > 1 ? queue : null;
}

// The last three Christian ones are stations whose listing doesn't say so; their
// streams do.
const FAITH_PATTERNS = {
  Christian:
    /christ|catholic|church|gospel|jesus|yesu|jehovah|bible|god'?s blessing|healer radio|sweety fm/,
  Islamic: /islam|muslim|quran/,
};
const OTHER_FAITHS_PATTERN = /buddh|sikh|gurbani|\bjain/;

export type Faith = keyof typeof FAITH_PATTERNS;

/** For search, so that "christian" finds stations that don't say it. */
export function getFaith(station: Station): Faith | undefined {
  const haystack = stationHaystack(station);
  return (Object.keys(FAITH_PATTERNS) as Faith[]).find((faith) =>
    FAITH_PATTERNS[faith].test(haystack),
  );
}

/** A religious station of a religion other than Hinduism. */
export function isNonHinduReligious(station: Station): boolean {
  return (
    getFaith(station) !== undefined ||
    OTHER_FAITHS_PATTERN.test(stationHaystack(station))
  );
}

/**
 * Whether the app may choose this station by itself (Surprise me, shuffle,
 * the top of the home page). It must certainly be Tamil, and stations of
 * religions other than Hinduism only play when the listener picks them.
 */
export function canSuggest(station: Station): boolean {
  return isDefinitelyTamil(station) && !isNonHinduReligious(station);
}

export interface Location {
  slug: string;
  label: string;
  countries?: string[];
  states?: string[];
  /** Matched against the station name and tags. */
  pattern?: RegExp;
  /** Page title (before the site name); defaults to one built from label. */
  seoTitle?: string;
}

const TAMIL_NADU_PLACES =
  /tamil ?nadu|chennai|madras|madurai|kodai|nagercoil|tirunelveli|nellai|tuticorin|thoothukudi|coimbatore|covai|trichy|tiruchi|pollachi|karur|kovilpatti|sivakasi|pudugai|pudukkottai|salem|erode|vellore|thanjavur/;

export const LOCATIONS: Location[] = [
  {
    slug: "tamil-nadu",
    label: "Tamil Nadu",
    states: ["tamil nadu"],
    pattern: TAMIL_NADU_PLACES,
  },
  {
    slug: "chennai",
    label: "Chennai",
    states: ["chennai"],
    pattern: /chennai|madras/,
    seoTitle: "Chennai FM Radio Stations – Tamil FM List, Listen Live",
  },
  { slug: "india", label: "India", countries: ["india"] },
  {
    slug: "sri-lanka",
    label: "Sri Lanka",
    countries: ["sri lanka"],
    pattern: /jaffna|colombo|vavuniya|srilanka radio/,
  },
  { slug: "canada", label: "Canada", countries: ["canada"], pattern: /toronto|canada/ },
  {
    slug: "singapore",
    label: "Singapore",
    countries: ["singapore"],
    pattern: /singapore/,
  },
  {
    slug: "malaysia",
    label: "Malaysia",
    countries: ["malaysia"],
    pattern: /malaysia|kuala lumpur/,
  },
];

export function getLocation(slug: string): Location | undefined {
  return LOCATIONS.find((location) => location.slug === slug);
}

export function stationMatchesLocation(
  station: Station,
  location: Location,
): boolean {
  const country = normalizeText(station.country);
  const state = normalizeText(station.state);
  if (location.countries?.includes(country)) return true;
  if (location.states?.includes(state)) return true;
  return location.pattern ? location.pattern.test(stationHaystack(station)) : false;
}

export function filterByGenre(stations: Station[], genre: Genre): Station[] {
  return stations.filter((station) => stationMatchesGenre(station, genre));
}

export function filterByLocation(
  stations: Station[],
  location: Location,
): Station[] {
  return stations.filter((station) => stationMatchesLocation(station, location));
}

/** Countries with at least one station, most stations first. */
export function getCountries(stations: Station[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const station of stations) {
    if (!station.country) continue;
    counts.set(station.country, (counts.get(station.country) ?? 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}

/**
 * Stations similar to `station`: same genre first, then same country,
 * then the most played. Never includes the station itself.
 */
export function getRelatedStations(
  station: Station,
  catalogue: Station[],
  limit = 6,
): Station[] {
  const others = catalogue.filter(
    (item) => item.stationuuid !== station.stationuuid,
  );
  const picked = new Map<string, Station>();
  const add = (list: Station[]) => {
    for (const item of list) {
      if (picked.size >= limit) return;
      picked.set(item.stationuuid, item);
    }
  };

  const genres = GENRES.filter((genre) => stationMatchesGenre(station, genre));
  for (const genre of genres) add(filterByGenre(others, genre));
  if (station.country) {
    add(others.filter((item) => item.country === station.country));
  }
  add(others);
  return Array.from(picked.values()).slice(0, limit);
}

export function getLocationSeoTitle(location: Location): string {
  return (
    location.seoTitle ??
    `Tamil FM Radio Stations in ${location.label} – Listen Live`
  );
}

/** "A, B and C": the first few station names, for page descriptions. */
export function listStationNames(stations: Station[], max = 3): string {
  const names = stations
    .slice(0, max)
    .map((station) => getStationDisplayName(station.name));
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
