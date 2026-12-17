import type { Station } from "@/src/lib/station";

/**
 * Stream URLs to try, in order: the resolved URL, then the original.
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
    const url = raw?.trim();
    if (!url) continue;
    if (/^http:\/\//i.test(url)) {
      candidates.push(url.replace(/^http:/i, "https:"));
      if (!pageIsSecure) candidates.push(url);
    } else {
      candidates.push(url);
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
