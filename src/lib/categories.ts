import { normalizeText, type Station } from "@/src/lib/station";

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
}

export const GENRES: Genre[] = [
  {
    slug: "film",
    label: "Tamil Film Songs",
    chip: "Film songs",
    pattern:
      /film|cinema|kollywood|movie|hits|melod|songs|mellisai|melisai|ilaiyaraaja|ilayaraja|rahman|\barr\b|harris|chitra|viswanathan|\bmsv\b|mohan|superhit/,
    description:
      "Non-stop Kollywood hits, melodies and composer specials from Ilaiyaraaja, A. R. Rahman, M. S. Viswanathan and more.",
  },
  {
    slug: "fm",
    label: "FM Radio",
    chip: "FM",
    pattern: /fm/,
    description:
      "Tamil FM channels with live hosts, film music and local programming.",
  },
  {
    slug: "retro",
    label: "Retro & Evergreen",
    chip: "Retro",
    pattern: /retro|evergreen|oldhits|old hits|\bold\b|\bclassics?\b|70s|80s|90s|viswanathan|\bmsv\b/,
    description:
      "Evergreen Tamil songs from the 70s, 80s and 90s — the classics your family still sings along to.",
  },
  {
    slug: "devotional",
    label: "Devotional",
    chip: "Devotional",
    pattern:
      /devotional|bhakti|bakthi|bhajan|aanmeega|spiritual|christian|catholic|gospel|worship|islam|quran|hindu|shaiva|shiva|religio|jehovah|thiruneri|dharisanam/,
    description:
      "Hindu, Christian and Islamic devotional stations — bhajans, slokas, hymns and spiritual talks in Tamil.",
  },
  {
    slug: "carnatic",
    label: "Carnatic & Classical",
    chip: "Carnatic",
    pattern: /carnatic|classical|instrumental|ragam|raaga|\braga\b|veena|nadaswaram|kutcheri/,
    description:
      "Carnatic, classical and instrumental Tamil music — ragas, kritis and soothing instrumentals.",
  },
  {
    slug: "news",
    label: "News & Talk",
    chip: "News",
    pattern: /news|talk|\bibc\b|current affairs|slbc/,
    description:
      "Tamil news, current affairs and talk radio from India, Sri Lanka and the diaspora.",
  },
  {
    slug: "comedy",
    label: "Comedy",
    chip: "Comedy",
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

export interface Location {
  slug: string;
  label: string;
  countries?: string[];
  states?: string[];
  /** Matched against the station name and tags. */
  pattern?: RegExp;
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
  { slug: "chennai", label: "Chennai", states: ["chennai"], pattern: /chennai|madras/ },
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
