import { toStation, type Station } from "@/src/lib/station";

let counter = 0;

/** A station with sensible defaults; override only what a test cares about. */
export function makeStation(overrides: Partial<Station> = {}): Station {
  counter += 1;
  return toStation({
    stationuuid: `station-${counter}`,
    name: `Station ${counter}`,
    url: `https://stream.example/${counter}.mp3`,
    url_resolved: `https://stream.example/${counter}.mp3`,
    country: "India",
    state: "Tamil Nadu",
    language: "tamil",
    ...overrides,
  });
}
