// Radio Browser runs several mirrors. We try them in order so one server
// being down does not take the site down with it. Safe for client code.
export const RADIO_BROWSER_HOSTS = [
  "de1.api.radio-browser.info",
  "de2.api.radio-browser.info",
  "fi1.api.radio-browser.info",
  "all.api.radio-browser.info",
];

/**
 * Tells Radio Browser a station was played, from the listener's browser.
 * Radio Browser counts one play per station per IP per day, so this must
 * not go through our server (all listeners would share its IP). This is
 * how its popularity ranking, which we sort by, stays accurate.
 */
export async function reportStationPlay(stationuuid: string): Promise<void> {
  for (const host of RADIO_BROWSER_HOSTS) {
    try {
      const response = await fetch(
        `https://${host}/json/url/${encodeURIComponent(stationuuid)}`,
        { keepalive: true },
      );
      if (response.ok) return;
    } catch {
      // try the next mirror
    }
  }
}
