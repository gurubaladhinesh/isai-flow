import { getStationDisplayName, normalizeText, type Station } from "@/src/lib/station";

// Words too common in station names to say two stations are alike.
const COMMON_WORDS = new Set([
  "fm", "am", "hd", "radio", "tamil", "live", "online", "the", "and", "of",
  "station", "music", "songs", "web",
]);

function distinctiveWords(name: string) {
  return normalizeText(name)
    .split(/[^a-z0-9\u0B80-\u0BFF]+/)
    .filter((word) => word.length >= 2 && !COMMON_WORDS.has(word));
}

/**
 * The word to search for when looking for a station by its old name: the
 * longest uncommon one, since site search needs every word to match.
 */
export function searchTermFor(name: string): string {
  const words = distinctiveWords(name);
  if (words.length === 0) return name;
  return words.reduce((longest, word) =>
    word.length > longest.length ? word : longest,
  );
}

/**
 * Stations whose names share words with `name` (for a station that is no
 * longer listed), followed by the most played stations, `limit` in all.
 */
export function findSimilarStations(
  name: string,
  catalogue: Station[],
  limit = 8,
): Station[] {
  const words = distinctiveWords(name);

  const scored = words.length
    ? catalogue
        .map((station) => {
          const haystack = normalizeText(
            [getStationDisplayName(station.name), station.tags, station.state]
              .filter(Boolean)
              .join(" "),
          );
          // Longer words are rarer, so they say more about a match.
          const score = words
            .filter((word) => haystack.includes(word))
            .reduce((total, word) => total + word.length, 0);
          return { station, score };
        })
        .filter((item) => item.score > 0)
        .sort(
          (a, b) =>
            b.score - a.score || b.station.clickcount - a.station.clickcount,
        )
        .map((item) => item.station)
    : [];

  const picked = new Map<string, Station>();
  for (const station of [...scored, ...catalogue]) {
    if (picked.size >= limit) break;
    picked.set(station.stationuuid, station);
  }
  return Array.from(picked.values());
}

/**
 * The station a removed one was most likely relisted as: Radio Browser
 * sometimes drops a station and adds it again under a new ID ("pirai-fm"
 * comes back as "SLBC Pirai FM"). Matches on the name's uncommon words:
 * a station with exactly those words wins (the most played, if several);
 * otherwise a single station whose name has all of them, as long as the old
 * name says enough to be sure. Returns null when there is no clear match,
 * so an old link is never sent to an unrelated station.
 */
export function findRelistedStation(
  oldName: string,
  candidates: Station[],
  oldId?: string,
): Station | null {
  const words = [...new Set(distinctiveWords(oldName))];
  if (words.length === 0) return null;

  const unique = new Map<string, Station>();
  for (const station of candidates) {
    if (station.stationuuid && station.stationuuid !== oldId) {
      unique.set(station.stationuuid, station);
    }
  }

  const exact: Station[] = [];
  const containing: Station[] = [];
  for (const station of unique.values()) {
    const own = new Set(distinctiveWords(station.name));
    if (!words.every((word) => own.has(word))) continue;
    if (own.size === words.length) exact.push(station);
    else containing.push(station);
  }

  if (exact.length > 0) {
    return exact.reduce((best, station) =>
      station.clickcount > best.clickcount ? station : best,
    );
  }
  const informative = words.join("").length >= 4;
  return informative && containing.length === 1 ? containing[0] : null;
}
