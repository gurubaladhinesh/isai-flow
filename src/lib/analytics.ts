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
