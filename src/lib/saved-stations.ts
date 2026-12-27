// Imports name the .ts file so that scripts/update-stations.mts can run this
// with plain Node.
import { createShortSlug } from "./slug.ts";
import {
  getStationDisplayName,
  normalizeText,
  toStation,
  type Station,
} from "./station.ts";
import { isInsecureOnly } from "./stream.ts";

/**
 * A line of src/data/stations.json, which fixes each station's URL and name
 * so that changes in Radio Browser can't. Never change or reuse a slug.
 */
export interface SavedStation {
  slug: string;
  name: string;
  /** Radio Browser IDs, the one to use first; older URLs contain these. */
  ids: string[];
  /**
   * Used when Radio Browser no longer has the station or is down, and when
   * this is https but Radio Browser has only http, which browsers block.
   */
  stream: string;
  /** The saved stream's kbps, if it differs from the listing's. */
  bitrate?: number;
  /** Shown even if the listing in use says otherwise. */
  country: string;
  state: string;
  /** URLs of duplicates combined into this station; they redirect here. */
  oldSlugs?: string[];
}

/** Whether the saved stream is https and the listing has only http. */
function hasSaferStream(saved: SavedStation, station: Station): boolean {
  return saved.stream.startsWith("https:") && isInsecureOnly(station);
}

function nameKey(name: string): string {
  return normalizeText(getStationDisplayName(name));
}

/** The station as saved, for when Radio Browser can't provide it. */
export function savedToStation(saved: SavedStation): Station {
  return toStation({
    stationuuid: saved.ids[0],
    name: saved.name,
    slug: saved.slug,
    url: saved.stream,
    url_resolved: saved.stream,
    bitrate: saved.bitrate,
    country: saved.country,
    state: saved.state,
  });
}

/**
 * Pairs Radio Browser's stations with their saved lines: by ID, or by name
 * when none of a line's IDs is listed (Radio Browser sometimes relists a
 * station under a new ID). `unsaved` holds the stations left over.
 */
export function matchSavedStations(
  listed: Station[],
  saved: SavedStation[],
): { matches: Map<SavedStation, Station>; unsaved: Station[] } {
  const byId = new Map(listed.map((station) => [station.stationuuid, station]));
  const savedIds = new Set(saved.flatMap((line) => line.ids));
  const unsaved = new Set(
    listed.filter((station) => !savedIds.has(station.stationuuid)),
  );

  const matches = new Map<SavedStation, Station>();
  for (const line of saved) {
    const id = line.ids.find((item) => byId.has(item));
    let station = id ? byId.get(id) : undefined;
    if (!station) {
      const key = nameKey(line.name);
      station = [...unsaved].find((item) => nameKey(item.name) === key);
      if (station) unsaved.delete(station);
    }
    if (station) matches.set(line, station);
  }
  return { matches, unsaved: [...unsaved] };
}

/** URL names for stations not in the saved list yet, by station ID. */
export function createSlugs(
  unsaved: Station[],
  saved: SavedStation[],
): Map<string, string> {
  const taken = new Set(
    saved.flatMap((line) => [line.slug, ...(line.oldSlugs ?? [])]),
  );
  const slugs = new Map<string, string>();
  // In ID order, so popularity can't swap the URLs of two namesakes.
  const ordered = [...unsaved].sort((a, b) =>
    a.stationuuid < b.stationuuid ? -1 : 1,
  );
  for (const station of ordered) {
    const short = createShortSlug(station.name);
    const slug =
      short && !taken.has(short)
        ? short
        : `${short || "radio"}-${station.stationuuid.slice(0, 8)}`;
    taken.add(slug);
    slugs.set(station.stationuuid, slug);
  }
  return slugs;
}

/**
 * Radio Browser's stations with their URLs and saved names and places, in
 * the same order. A station listed twice is kept once.
 */
export function applySavedStations(
  listed: Station[],
  saved: SavedStation[],
): Station[] {
  const { matches, unsaved } = matchSavedStations(listed, saved);
  const slugs = createSlugs(unsaved, saved);
  const named = new Map<string, Partial<Station>>();
  for (const [line, station] of matches) {
    named.set(station.stationuuid, {
      slug: line.slug,
      name: line.name,
      country: line.country || station.country,
      state: line.state || station.state,
      ...(hasSaferStream(line, station)
        ? {
            url_resolved: line.stream,
            bitrate: line.bitrate ?? station.bitrate,
          }
        : {}),
    });
  }
  for (const station of unsaved) {
    const slug = slugs.get(station.stationuuid);
    if (slug) named.set(station.stationuuid, { slug, name: station.name });
  }
  return listed.flatMap((station) => {
    const line = named.get(station.stationuuid);
    return line ? [{ ...station, ...line }] : [];
  });
}

/** The address to save: a playlist's own stream, since players need that. */
function streamToSave(station: Station): string {
  const isPlaylist = /pls|\.m3u($|\?)|m=pl/i.test(station.url);
  return (
    (isPlaylist ? station.url_resolved : station.url) ||
    station.url_resolved ||
    station.url
  );
}

/**
 * The saved list brought up to date with Radio Browser: new stations, new IDs
 * and new stream addresses. Existing URLs and names are never changed and no
 * line is removed; `notes` says what changed or needs a look.
 */
export function updateSavedStations(
  listed: Station[],
  saved: SavedStation[],
): { stations: SavedStation[]; notes: string[] } {
  const { matches, unsaved } = matchSavedStations(listed, saved);
  const notes: string[] = [];

  const stations = saved.map((line) => {
    const station = matches.get(line);
    if (!station) {
      notes.push(`Not listed now, kept: ${line.slug}`);
      return line;
    }
    const updated = { ...line };
    if (!line.ids.includes(station.stationuuid)) {
      updated.ids = [station.stationuuid, ...line.ids];
      notes.push(`New ID, matched by name: ${line.slug}`);
    } else if (
      nameKey(station.name).replace(/\s/g, "") !==
      nameKey(line.name).replace(/\s/g, "")
    ) {
      notes.push(
        `Renamed in Radio Browser, name kept: ${line.slug} is now "${station.name}"`,
      );
    }
    const stream = streamToSave(station);
    // A second listing's address must not replace the first one's.
    if (hasSaferStream(line, station)) {
      notes.push(`Listed with http only, https stream kept: ${line.slug}`);
    } else if (stream && stream !== line.stream && updated.ids[0] === station.stationuuid) {
      updated.stream = stream;
      notes.push(`New stream address: ${line.slug}`);
    }
    return updated;
  });

  const slugs = createSlugs(unsaved, saved);
  for (const station of unsaved) {
    const slug = slugs.get(station.stationuuid);
    if (!slug) continue;
    const stream = streamToSave(station);
    const twin = stations.find(
      (line) =>
        line.stream === stream || nameKey(line.name) === nameKey(station.name),
    );
    stations.push({
      slug,
      name: station.name,
      ids: [station.stationuuid],
      stream,
      country: station.country,
      state: station.state,
    });
    notes.push(
      `New station: ${slug} ("${station.name}")` +
        (twin ? ` – check: may be the same station as ${twin.slug}` : ""),
    );
  }

  stations.sort((a, b) => (a.slug < b.slug ? -1 : 1));
  return { stations, notes };
}
