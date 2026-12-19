import { getStationDisplayName, type Station } from "@/src/lib/station";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Sends a Google Analytics event. Does nothing when Analytics isn't loaded
 * (no measurement ID, or blocked by the browser).
 */
export function trackEvent(
  name: string,
  params: Record<string, string | number> = {},
) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", name, params);
}

export function stationEventParams(station: Station) {
  return {
    station_id: station.stationuuid,
    station_name: getStationDisplayName(station.name),
    station_country: station.country || "Unknown",
  };
}

/**
 * Why a play attempt ended without audio, as sent with `station_play_error`.
 * - `http_only`: every stream link is plain http, which an https page blocks
 * - `timeout`: a link connected but sent no audio in time
 * - `unreachable`: the browser could not load or decode any link
 * - `hls_error`: hls.js could not play an HLS stream
 * - `autoplay_blocked`: the browser wanted another tap before playing
 * - `abandoned`: the listener paused or picked another station while connecting
 * - `left_page`: the listener left or hid the page while connecting
 */
export type PlayErrorReason =
  | "http_only"
  | "timeout"
  | "unreachable"
  | "hls_error"
  | "autoplay_blocked"
  | "abandoned"
  | "left_page";

/** Sorts the player's last failure message into a `PlayErrorReason`. */
export function classifyStreamFailure(
  failure: string,
  httpOnly: boolean,
): PlayErrorReason {
  if (httpOnly) return "http_only";
  if (failure === "timeout") return "timeout";
  if (failure.startsWith("hls")) return "hls_error";
  return "unreachable";
}

/** GA rejects event parameter values over 100 characters. */
export function eventDetail(text: string): string {
  return text.slice(0, 100);
}
