import type { Station } from "@/src/lib/station";

/**
 * A link to the front page of a Shoutcast server ("https://host:8006/") gives
 * browsers its status page; "/;" asks for the audio. Other links are returned
 * unchanged.
 */
export function fixStreamUrl(url: string): string {
  const frontPage = /^(https?:\/\/[^/?#]+)\/?$/i.exec(url.trim());
  return frontPage ? `${frontPage[1]}/;` : url;
}

/**
 * Stream URLs to try, in order: the resolved URL, then the original.
 * A front-page link is kept after its fixed version, as a server that isn't
 * Shoutcast may play audio there.
 * On an https page a plain-http stream is blocked, so its https version is
 * tried instead (many hosts serve both); http itself is kept only for
 * local http pages.
 */
export function getStreamCandidates(
  station: Station,
  pageIsSecure = true,
): string[] {
  const candidates: string[] = [];
  for (const raw of [station.url_resolved, station.url]) {
    const link = raw?.trim();
    if (!link) continue;
    for (const url of new Set([fixStreamUrl(link), link])) {
      if (/^http:\/\//i.test(url)) {
        candidates.push(url.replace(/^http:/i, "https:"));
        if (!pageIsSecure) candidates.push(url);
      } else {
        candidates.push(url);
      }
    }
  }
  return Array.from(new Set(candidates));
}

/** HLS (.m3u8) streams need hls.js outside Safari. */
export function isHlsStream(url: string, station: Station): boolean {
  return station.hls === 1 || /\.m3u8($|[?#])/i.test(url);
}

/**
 * True when every stream URL is plain http. Browsers block (or try to
 * upgrade) http audio on an https page, so these often cannot play.
 */
export function isInsecureOnly(station: Station): boolean {
  const urls = [station.url_resolved, station.url].filter(Boolean);
  return (
    urls.length > 0 && urls.every((url) => url.toLowerCase().startsWith("http:"))
  );
}

/**
 * The station's website, or "" when it has none. Some directory entries put
 * the stream itself there, which must not be shown.
 */
export function getStationWebsite(station: Station): string {
  if (!/^https?:\/\//i.test(station.homepage)) return "";
  const address = (url: string) =>
    url
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/[?#].*$/, "")
      .replace(/[/;]+$/, "");
  const website = address(station.homepage);
  return [station.url, station.url_resolved].some(
    (url) => address(url) === website,
  )
    ? ""
    : station.homepage;
}

/**
 * Rough mobile data an hour of listening uses, e.g. "~58 MB/hr" for
 * 128 kbps; null when the bitrate is unknown.
 */
export function formatDataPerHour(bitrateKbps: number): string | null {
  if (!Number.isFinite(bitrateKbps) || bitrateKbps <= 0) return null;
  // kbps × 3600 s ÷ 8 bits per byte ÷ 1000 kB per MB.
  const megabytes = (bitrateKbps * 3600) / 8 / 1000;
  return `~${Math.max(1, Math.round(megabytes))} MB/hr`;
}

/** Streams at or below this bitrate count as "low data" (~29 MB/hr or less). */
export const LOW_DATA_MAX_KBPS = 64;

/** True for stations whose known bitrate is at most LOW_DATA_MAX_KBPS. */
export function isLowDataStation(station: Station): boolean {
  return station.bitrate > 0 && station.bitrate <= LOW_DATA_MAX_KBPS;
}

/** "128 kbps · ~58 MB/hr", or null when the bitrate is unknown. */
export function formatStreamCost(bitrateKbps: number): string | null {
  const perHour = formatDataPerHour(bitrateKbps);
  return perHour ? `${bitrateKbps} kbps · ${perHour}` : null;
}
