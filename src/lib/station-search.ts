import { getFaith } from "@/src/lib/categories";
import {
  getStationDisplayName,
  normalizeText,
  type Station,
} from "@/src/lib/station";

/**
 * True when every word of the query appears in the station's name,
 * readable name, place, tags or religion. Accents are ignored.
 */
export function stationMatchesQuery(station: Station, query: string): boolean {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;

  const haystack = normalizeText(
    [
      station.name,
      getStationDisplayName(station.name),
      station.country,
      station.state,
      station.tags,
      station.language,
      getFaith(station),
    ]
      .filter(Boolean)
      .join(" "),
  );

  return words.every((word) => haystack.includes(word));
}
