import {
  getStationDisplayName,
  normalizeText,
  type Station,
} from "@/src/lib/station";

export interface DirectoryGroup {
  /** "#", "A" to "Z", or "அ" for names in Tamil and other scripts. */
  letter: string;
  stations: Station[];
}

export const OTHER_SCRIPTS = "அ";

// A fixed locale, so the server and every browser sort the same way.
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

function getLetter(name: string): string {
  const first = normalizeText(name).match(/[\p{L}\p{N}]/u)?.[0] ?? "";
  if (/[a-z]/.test(first)) return first.toUpperCase();
  return first === "" || /\p{N}/u.test(first) ? "#" : OTHER_SCRIPTS;
}

function letterRank(letter: string): number {
  if (letter === "#") return 0;
  return letter === OTHER_SCRIPTS ? 2 : 1;
}

/** Stations by the first letter of their readable name: #, A to Z, then அ. */
export function groupStationsByLetter(stations: Station[]): DirectoryGroup[] {
  const groups = new Map<string, { name: string; station: Station }[]>();
  for (const station of stations) {
    const name = getStationDisplayName(station.name);
    const letter = getLetter(name);
    const group = groups.get(letter);
    if (group) group.push({ name, station });
    else groups.set(letter, [{ name, station }]);
  }
  return Array.from(groups, ([letter, entries]) => ({
    letter,
    stations: entries
      .sort((a, b) => collator.compare(a.name, b.name))
      .map((entry) => entry.station),
  })).sort(
    (a, b) =>
      letterRank(a.letter) - letterRank(b.letter) ||
      collator.compare(a.letter, b.letter),
  );
}
