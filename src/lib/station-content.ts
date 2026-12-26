import {
  getCountryLabel,
  getStationDisplayName,
  type Station,
} from "@/src/lib/station";
import { GENRES, stationMatchesGenre } from "@/src/lib/categories";
import { SITE_NAME } from "@/src/lib/site";
import { getStationFacts, getStationFactsTitle } from "@/src/lib/station-facts";
import { formatDataPerHour, needsNewTab } from "@/src/lib/stream";

function nameOf(station: Station): string {
  return getStationDisplayName(station.name);
}

/**
 * Where the station is, or "" when that isn't really known. Radio Browser
 * lists many stations from abroad (German Tamil FM, American Tamil Radio) as
 * Indian with no state, so "India" on its own isn't trusted.
 */
export function getKnownPlace(
  station: Pick<Station, "state" | "country">,
): string {
  // Radio Browser writes "Tamil Nādu".
  const state = station.state
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (state) return state;
  if (station.country === "India") return "";
  return getCountryLabel(station.country).replace(
    /^The United States Of America$/,
    "USA",
  );
}

/** Google shows about 60 characters of a title. */
const MAX_TITLE = 60;

/** Page title, before the site name. */
export function buildStationTitle(station: Station): string {
  const written = getStationFactsTitle(station);
  if (written) return written;
  const name = nameOf(station);
  const place = getKnownPlace(station);
  if (place && !name.toLowerCase().includes(place.toLowerCase())) {
    const title = `${name} Live from ${place} – Listen Online Free`;
    if (title.length <= MAX_TITLE) return title;
  }
  return `${name} Live – Listen Online Free`;
}

/** Search result description. */
export function buildStationDescription(station: Station): string {
  const facts = getStationFacts(station);
  if (facts) return facts.description;
  const name = nameOf(station);
  const place = getKnownPlace(station);
  const from = place ? `Tamil radio from ${place}. ` : "";
  if (needsNewTab(station)) {
    return `Listen to ${name} live, free. ${from}The stream opens in its own tab, with no app or sign-up.`;
  }
  const bitrate = station.bitrate > 0 ? `${station.bitrate} kbps stream` : "Stream";
  return `Listen to ${name} live now — free, in your browser, with no app or sign-up. ${from}${bitrate} that keeps playing in the background.`;
}

/** The paragraphs of the page's About section. */
export function buildStationAbout(station: Station): string[] {
  const facts = getStationFacts(station);
  if (facts) return facts.about;

  const place = getKnownPlace(station);
  const genres = GENRES.filter((genre) => stationMatchesGenre(station, genre))
    .slice(0, 2)
    .map((genre) => genre.label);
  const listed =
    genres.length > 0 ? ` It is listed under ${genres.join(" and ")}.` : "";
  const how = needsNewTab(station)
    ? "Its stream opens in a new tab, free and with no sign-up."
    : `Listen free on ${SITE_NAME}, with no app download or sign-up.`;
  return [
    `${nameOf(station)} is a live Tamil radio station${place ? ` from ${place}` : ""}.${listed} ${how}`,
  ];
}

export function buildStationFaqs(station: Station) {
  const name = nameOf(station);
  const place = getKnownPlace(station);
  const newTab = needsNewTab(station);
  const perHour = formatDataPerHour(station.bitrate);

  return [
    ...(getStationFacts(station)?.faqs ?? []),
    {
      question: `Is ${name} free to listen to?`,
      answer: `Yes. ${SITE_NAME} is free, with no sign-up, for ${name} and every other station listed.`,
    },
    {
      question: `Can I listen to ${name} on my phone?`,
      answer: newTab
        ? "Yes. Open this page in your phone's browser and tap Open stream. The station plays in a new tab, or you can copy its stream URL into a player such as VLC."
        : "Yes. Open this page in any mobile browser, on Android or iPhone, and tap Play. There is no app to download.",
    },
    ...(perHour
      ? [
          {
            question: `How much data does ${name} use?`,
            answer: `${name} streams at ${station.bitrate} kbps, which uses ${perHour.replace("~", "about ").replace("/hr", " an hour")}.`,
          },
        ]
      : []),
    ...(place
      ? [
          {
            question: `Where is ${name} based?`,
            answer: `${name} is listed as broadcasting from ${place}. You can listen from anywhere in the world.`,
          },
        ]
      : []),
  ];
}
