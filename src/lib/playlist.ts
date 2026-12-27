import { getStationDisplayName, type Station } from "@/src/lib/station";
import { fixStreamUrl } from "@/src/lib/stream";

export const PLAYLIST_PATH = "/tamil-radio-stations.m3u";
export const STREAM_LINKS_PATH = "/tamil-fm-radio-stream-links";

/** The address a player should open for this station, if any. */
export function getStreamUrl(station: Station): string {
  return fixStreamUrl(station.url_resolved || station.url);
}

function clean(text: string) {
  return text.replace(/[\r\n]+/g, " ").trim();
}

/**
 * An extended M3U playlist of the stations, which VLC, most media players
 * and many TV and car apps can open.
 */
export function buildM3uPlaylist(stations: Station[]): string {
  const lines = ["#EXTM3U", "#PLAYLIST:Tamil radio stations – Isai Flow"];
  for (const station of stations) {
    const url = getStreamUrl(station);
    if (!/^https?:\/\//i.test(url)) continue;
    const place = station.state || station.country;
    const title = clean(
      `${getStationDisplayName(station.name)}${place ? ` (${place})` : ""}`,
    );
    const logo = /^https:\/\//i.test(station.favicon)
      ? ` tvg-logo="${clean(station.favicon).replace(/"/g, "")}"`
      : "";
    const group = station.country
      ? ` group-title="${clean(station.country).replace(/"/g, "")}"`
      : "";
    lines.push(`#EXTINF:-1${logo}${group},${title}`, clean(url));
  }
  return `${lines.join("\n")}\n`;
}
