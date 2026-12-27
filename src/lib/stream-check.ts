/** How long a check may take, waiting for the first data included. */
export const STREAM_CHECK_MS = 3_000;
// More audio than this in one check means it came faster than it plays: a
// connection that got as much would have started by now.
const FAST_AUDIO_SECONDS = 4;
// Even a very slow connection can get its first few kilobytes at once.
const FAST_MIN_BYTES = 32_000;
/** Assumed when Radio Browser doesn't know a station's bitrate. */
const DEFAULT_KBPS = 128;

/**
 * - `fast`: audio arrives faster than it plays
 * - `slow`: some audio arrives
 * - `none`: nothing arrives, or the station doesn't let the page look
 */
export type StreamCheckResult = "fast" | "slow" | "none";

/**
 * Finds out whether a station is sending audio, by reading a little of its
 * stream over a connection of its own. An <audio> element can't tell: until
 * it plays, Chrome reports the same for a slow station as for a silent one.
 */
export async function checkStream(
  url: string,
  bitrateKbps: number,
  signal: AbortSignal,
): Promise<StreamCheckResult> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal.aborted) stop();
  signal.addEventListener("abort", stop);
  const timeoutId = window.setTimeout(stop, STREAM_CHECK_MS);
  const bytesPerSecond = ((bitrateKbps || DEFAULT_KBPS) * 1000) / 8;
  const fastBytes = Math.max(
    FAST_MIN_BYTES,
    bytesPerSecond * FAST_AUDIO_SECONDS,
  );
  let bytes = 0;
  try {
    const response = await fetch(url, {
      // Also keeps Chrome from queueing this behind the player's request.
      cache: "no-store",
      credentials: "omit",
      signal: controller.signal,
    });
    const reader = response.ok ? response.body?.getReader() : undefined;
    while (reader) {
      const { done, value } = await reader.read();
      // A live stream doesn't end: this was an error page or the like.
      if (done) return "none";
      bytes += value.length;
      if (bytes >= fastBytes) return "fast";
    }
  } catch {
    // Out of time, refused, or not allowed (CORS): judged by what arrived.
  } finally {
    window.clearTimeout(timeoutId);
    signal.removeEventListener("abort", stop);
    // Closes the connection.
    stop();
  }
  return bytes > 0 ? "slow" : "none";
}
