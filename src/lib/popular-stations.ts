import {
  getStationDisplayName,
  normalizeText,
  type Station,
} from "@/src/lib/station";

interface PopularStation {
  /**
   * Matches the readable station name in lower case. By name, not ID, since
   * Radio Browser relists stations under new IDs.
   */
  pattern: RegExp;
  /** So that namesakes in other countries don't match. */
  country: string;
  /** Page title (before the site name), worded the way people search. */
  title: string;
  /** The one listing that gets `title`, when the directory has several. */
  titlePattern?: RegExp;
  /** "MHz: cities" lines, only officially confirmed ones; see below. */
  frequencies?: string[];
}

/**
 * Frequencies are from the Ministry of Information and Broadcasting's list
 * of operational private FM channels, 31 July 2026 (mib.gov.in). Don't add
 * any without an official source: Kodai FM and CIR have none here.
 */
const POPULAR_STATIONS: PopularStation[] = [
  {
    pattern: /^hello fm\b/,
    country: "India",
    title: "Hello FM 106.4 Live – Chennai Tamil Radio Online",
    frequencies: [
      "106.4 MHz: Chennai, Coimbatore, Madurai, Tiruchirappalli, Tirunelveli, Thoothukudi and Puducherry",
      "92.7 MHz: Erode",
      "91.5 MHz: Salem and Vellore",
    ],
  },
  {
    // Not Sooriyan FM, a separate station in Sri Lanka.
    pattern: /^suryan fm\b/,
    country: "India",
    title: "Suryan FM 93.5 Live – Chennai Tamil Radio Online",
    frequencies: [
      "93.5 MHz: Chennai, Coimbatore, Madurai, Tiruchirappalli, Tirunelveli, Thoothukudi and Puducherry",
    ],
  },
  {
    pattern: /^radio mirchi\b.*\bchennai\b/,
    country: "India",
    title: "Radio Mirchi 98.3 Chennai Live – Tamil Radio Online",
    frequencies: [
      "98.3 MHz: Chennai, Coimbatore and Madurai",
      "95 MHz: Tiruchirappalli and Tirunelveli",
      "104 MHz: Puducherry",
    ],
  },
  {
    pattern: /^radio city\b.*\bchennai\b/,
    country: "India",
    title: "Radio City 91.1 Chennai Live – Tamil Radio Online",
    frequencies: [
      "91.1 MHz: Chennai and Coimbatore",
      "91.9 MHz: Madurai",
    ],
  },
  {
    pattern: /^big fm tamil\b/,
    country: "India",
    title: "Big FM 92.7 Tamil Live – Chennai Radio Online",
    // The listing whose stream plays on the site.
    titlePattern: /^big fm tamil$/,
    frequencies: [
      "92.7 MHz: Chennai and Puducherry",
    ],
  },
  {
    pattern: /^air kodai fm$/,
    country: "India",
    title: "Kodai FM Live – AIR Kodaikanal Tamil Radio",
  },
  {
    pattern: /^(slbc )?cir\b/,
    country: "Sri Lanka",
    title: "CIR Radio Live – Colombo International Radio (SLBC)",
  },
];

type Named = Pick<Station, "name" | "country">;

function readableName(station: Named): string {
  return normalizeText(getStationDisplayName(station.name));
}

function findPopularStation(station: Named): PopularStation | undefined {
  const name = readableName(station);
  return POPULAR_STATIONS.find(
    (popular) =>
      popular.country === station.country && popular.pattern.test(name),
  );
}

/** The written page title of a popular station, or null for the others. */
export function getPopularStationTitle(station: Named): string | null {
  const popular = findPopularStation(station);
  if (!popular) return null;
  const { title, titlePattern } = popular;
  return titlePattern && !titlePattern.test(readableName(station))
    ? null
    : title;
}

/** A popular station's FM frequencies by city, or null when unconfirmed. */
export function getConfirmedFrequencies(station: Named): string[] | null {
  return findPopularStation(station)?.frequencies ?? null;
}
