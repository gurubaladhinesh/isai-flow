import { getPrimaryGenre, isNonHinduDevotional } from "@/src/lib/categories";
import { isDefinitelyTamil, type Station } from "@/src/lib/station";
import { isInsecureOnly } from "@/src/lib/stream";

/** A stretch of the day, and the kinds of station that suit it. */
export interface DayPart {
  id: "dawn" | "morning" | "afternoon" | "evening" | "night";
  label: string;
  hours: string;
  title: string;
  /** First hour of the part, 0-23; it lasts until the next part starts. */
  startHour: number;
  /** Genre slugs, best fit first. */
  genres: string[];
  background: string;
  foreground: string;
  /** Colours of the sun (or moon), from its bright side to its edge. */
  light: { center: string; edge: string };
}

export type DayPartId = DayPart["id"];

export const DAY_PARTS: DayPart[] = [
  {
    id: "dawn",
    label: "Dawn",
    hours: "4 to 7 am",
    title: "Bakthi and Carnatic to begin the day",
    startHour: 4,
    genres: ["devotional", "carnatic"],
    background: "#f6d9c4",
    foreground: "#3b2116",
    light: { center: "#ffb15c", edge: "#d4501a" },
  },
  {
    id: "morning",
    label: "Morning",
    hours: "7 to 11 am",
    title: "FM hosts and news for the way to work",
    startHour: 7,
    genres: ["fm", "news"],
    background: "#cfe8f1",
    foreground: "#10303d",
    light: { center: "#ffd04a", edge: "#e07a00" },
  },
  {
    id: "afternoon",
    label: "Afternoon",
    hours: "11 am to 4 pm",
    title: "Film songs to get through the afternoon",
    startHour: 11,
    genres: ["film"],
    background: "#f7e39a",
    foreground: "#352a00",
    light: { center: "#ffb62e", edge: "#d65f00" },
  },
  {
    id: "evening",
    label: "Evening",
    hours: "4 to 8 pm",
    title: "Hits and laughs for the way home",
    startHour: 16,
    genres: ["fm", "film", "comedy"],
    background: "#a63d23",
    foreground: "#fff3ea",
    light: { center: "#fff0a3", edge: "#ffab38" },
  },
  {
    id: "night",
    label: "Night",
    hours: "8 pm to 4 am",
    title: "Old melodies for late at night",
    startHour: 20,
    genres: ["retro", "carnatic"],
    background: "#17233f",
    foreground: "#eef2ff",
    light: { center: "#fffbe8", edge: "#d9cda3" },
  },
];

/** The part of the day an hour (0-23) falls in. */
export function getDayPartId(hour: number): DayPartId {
  let current: DayPartId = "night"; // Runs past midnight, until dawn.
  for (const part of DAY_PARTS) {
    if (hour >= part.startHour) current = part.id;
  }
  return current;
}

const SUNRISE = 4 * 60;
const SUNSET = 20 * 60;
const DAY_MINUTES = 24 * 60;

/**
 * How far across the sky the sun (4 am to 8 pm) or the moon (8 pm to 4 am)
 * is at a time of day, in minutes since midnight: 0 rising, 1 setting.
 */
export function getSkyProgress(minutes: number, isNight: boolean): number {
  const start = isNight ? SUNSET : SUNRISE;
  const length = isNight ? DAY_MINUTES - (SUNSET - SUNRISE) : SUNSET - SUNRISE;
  const elapsed = (minutes - start + DAY_MINUTES) % DAY_MINUTES;
  return Math.min(1, elapsed / length);
}

/** The middle of a part of the day, in minutes since midnight. */
export function getMiddleMinutes(part: DayPart): number {
  const next = DAY_PARTS[(DAY_PARTS.indexOf(part) + 1) % DAY_PARTS.length];
  const start = part.startHour * 60;
  const length = (next.startHour * 60 - start + DAY_MINUTES) % DAY_MINUTES;
  return (start + length / 2) % DAY_MINUTES;
}

export const PICK_COUNT = 6;

/**
 * The stations to suggest, taking turns between the part's genres and most
 * played first (`stations` is in that order). Only certainly Tamil stations
 * are suggested, and none with only http links, which browsers usually block
 * on a secure site. When the genres run short, or no part is given, the most
 * played stations fill the rest.
 *
 * Dawn opens with Hindu devotional stations, then Carnatic. Those of other
 * religions are only used when these run short, and come last.
 */
export function pickStations(
  stations: Station[],
  part: DayPart | null,
  limit = PICK_COUNT,
): Station[] {
  const tamil = stations.filter(
    (station) => isDefinitelyTamil(station) && !isInsecureOnly(station),
  );
  const isDevotional = part?.genres.includes("devotional") ?? false;
  const others = isDevotional ? tamil.filter(isNonHinduDevotional) : [];
  const lists = (part?.genres ?? []).map((slug) =>
    tamil.filter(
      (station) =>
        getPrimaryGenre(station)?.slug === slug && !others.includes(station),
    ),
  );
  const picks: Station[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let turn = 0; turn < longest && picks.length < limit; turn += 1) {
    for (const list of lists) {
      if (list[turn] && picks.length < limit) picks.push(list[turn]);
    }
  }
  for (const station of [...others, ...tamil]) {
    if (picks.length >= limit) break;
    if (!picks.includes(station)) picks.push(station);
  }
  if (!isDevotional) return picks;

  const rank = (station: Station) => {
    if (others.includes(station)) return 3;
    const list = lists.findIndex((items) => items.includes(station));
    return list === -1 ? 2 : list;
  };
  return picks.sort((a, b) => rank(a) - rank(b));
}
