import { getPrimaryGenre } from "@/src/lib/categories";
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
  /** The sun (or moon), placed in the 440 x 180 sky drawing. */
  sun: { color: string; x: number; y: number };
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
    sun: { color: "#c9501c", x: 36, y: 135 },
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
    sun: { color: "#d97a00", x: 108, y: 36 },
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
    sun: { color: "#c25a00", x: 220, y: 10 },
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
    sun: { color: "#ffc46b", x: 372, y: 66 },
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
    sun: { color: "#f3e9c6", x: 404, y: 135 },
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

export const PICK_COUNT = 6;

/**
 * The stations to suggest, taking turns between the part's genres and most
 * played first (`stations` is in that order). Only certainly Tamil stations
 * are suggested, and none with only http links, which browsers usually block
 * on a secure site. When the genres run short, or no part is given, the most
 * played stations fill the rest.
 */
export function pickStations(
  stations: Station[],
  part: DayPart | null,
  limit = PICK_COUNT,
): Station[] {
  const tamil = stations.filter(
    (station) => isDefinitelyTamil(station) && !isInsecureOnly(station),
  );
  const lists = (part?.genres ?? []).map((slug) =>
    tamil.filter((station) => getPrimaryGenre(station)?.slug === slug),
  );
  const picks: Station[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let turn = 0; turn < longest && picks.length < limit; turn += 1) {
    for (const list of lists) {
      if (list[turn] && picks.length < limit) picks.push(list[turn]);
    }
  }
  for (const station of tamil) {
    if (picks.length >= limit) break;
    if (!picks.includes(station)) picks.push(station);
  }
  return picks;
}
