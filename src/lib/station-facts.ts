import {
  getStationDisplayName,
  normalizeText,
  type Station,
} from "@/src/lib/station";

/**
 * Facts about well-known stations that Radio Browser doesn't carry, written
 * for their station pages. Only facts that could be checked are here; where
 * sources disagreed (Suryan FM's first year, Big FM's owner) nothing is said.
 *
 * Sources, read December 2026: each station's Wikipedia article and its
 * "List of Tamil-language radio stations" and "FM broadcasting in India".
 * CIR's hours: drm.org, mediumwave.info and tamilradios.com.
 */
export interface StationFacts {
  /**
   * Matches the readable station name, lower case and without accents.
   * Matched by name, not ID: Radio Browser relists stations under new IDs.
   */
  pattern: RegExp;
  /** The country the station must be in, so namesakes elsewhere don't match. */
  country: string;
  /** Page title, before the site name, worded the way people search. */
  title: string;
  /**
   * Which of the matching stations gets `title`, when the directory lists
   * the station more than once: two pages shouldn't share a title.
   */
  titlePattern?: RegExp;
  /** Search result description. */
  description: string;
  /** The page's main heading, when the directory's name isn't the known one. */
  heading?: string;
  about: string[];
  /** Label and value rows for the details list. */
  details: Array<{ label: string; value: string }>;
  /** Shown beside the play buttons, for stations that aren't always on air. */
  onAirNote?: string;
  faqs: Array<{ question: string; answer: string }>;
}

const STATION_FACTS: StationFacts[] = [
  {
    pattern: /^(slbc )?cir\b/,
    country: "Sri Lanka",
    title: "CIR Radio Live – Colombo International Radio (SLBC)",
    description:
      "Listen to CIR Radio, SLBC's Colombo International Radio in Tamil. Usually on air 7:00 to 9:00 AM India time, on 873 kHz medium wave and online.",
    heading: "CIR Radio – Colombo International Radio (SLBC)",
    about: [
      "CIR is short for Colombo International Radio, the Tamil service that the Sri Lanka Broadcasting Corporation (SLBC) beams to listeners in South India. It goes out on 873 kHz medium wave, and the same programme is streamed online.",
      "It is a morning service, not a 24-hour station: it is usually on air from 7:00 to 9:00 AM, India and Sri Lanka time. At other times the stream is normally off, so a silent player or an error page doesn't mean the link is broken.",
    ],
    details: [
      { label: "Usually on air", value: "7:00–9:00 AM IST (01:30–03:30 UTC)" },
      { label: "Medium wave", value: "873 kHz" },
      {
        label: "Broadcaster",
        value: "Sri Lanka Broadcasting Corporation (SLBC)",
      },
    ],
    onAirNote:
      "Usually on air 7:00–9:00 AM India time. The stream is normally off at other times.",
    faqs: [
      {
        question: "What time is CIR Radio on air?",
        answer:
          "Usually from 7:00 to 9:00 AM India and Sri Lanka time (01:30 to 03:30 UTC). The station may change its hours without notice.",
      },
      {
        question: "What is the full form of CIR Radio?",
        answer:
          "CIR stands for Colombo International Radio, a service of the Sri Lanka Broadcasting Corporation (SLBC).",
      },
      {
        question: "What frequency is CIR Radio on?",
        answer: "873 kHz on medium wave (AM).",
      },
    ],
  },
  {
    pattern: /^hello fm\b/,
    country: "India",
    title: "Hello FM 106.4 Live – Chennai Tamil Radio Online",
    description:
      "Listen to Hello FM 106.4 live online, free. Tamil radio since 2006, with its frequencies for Chennai, Coimbatore, Madurai, Trichy, Salem and more.",
    about: [
      "Hello FM is a private Tamil radio network owned by Malar Publications of Chennai, the group behind the Dina Thanthi newspaper. It went on air in 2006, starting with Chennai and Coimbatore, and reached more of Tamil Nadu and Puducherry the following year.",
      "Most of its cities use 106.4 MHz. Salem, Vellore and Erode, added in 2018, have frequencies of their own.",
    ],
    details: [
      {
        label: "106.4 MHz",
        value:
          "Chennai, Coimbatore, Madurai, Trichy, Tirunelveli, Thoothukudi, Puducherry",
      },
      { label: "91.5 MHz", value: "Salem, Vellore" },
      { label: "92.7 MHz", value: "Erode" },
      { label: "On air since", value: "2006" },
      { label: "Owner", value: "Malar Publications" },
    ],
    faqs: [
      {
        question: "What is Hello FM's frequency?",
        answer:
          "106.4 MHz in Chennai, Coimbatore, Madurai, Trichy, Tirunelveli, Thoothukudi and Puducherry, 91.5 MHz in Salem and Vellore, and 92.7 MHz in Erode.",
      },
    ],
  },
  {
    // Not Sooriyan FM, a separate station in Sri Lanka.
    pattern: /^suryan fm\b/,
    country: "India",
    title: "Suryan FM 93.5 Live – Chennai Tamil Radio Online",
    description:
      "Listen to Suryan FM 93.5 live online, free. The Sun Group's Tamil radio network, with its frequencies for Chennai, Coimbatore, Madurai, Salem and more.",
    about: [
      "Suryan FM is the Sun Group's Tamil radio network, with ten stations across Tamil Nadu. In other states the group's stations are called Red FM.",
      "It is on 93.5 MHz in Chennai and most other cities, with different frequencies in Salem, Vellore and Erode. It isn't connected to Sooriyan FM, which broadcasts from Sri Lanka.",
    ],
    details: [
      {
        label: "93.5 MHz",
        value:
          "Chennai, Coimbatore, Madurai, Trichy, Tirunelveli, Thoothukudi",
      },
      { label: "93.9 MHz", value: "Salem, Vellore" },
      { label: "91.9 MHz", value: "Erode" },
      { label: "Owner", value: "Sun Group" },
    ],
    faqs: [
      {
        question: "What is Suryan FM's frequency?",
        answer:
          "93.5 MHz in Chennai, Coimbatore, Madurai, Trichy, Tirunelveli and Thoothukudi, 93.9 MHz in Salem and Vellore, and 91.9 MHz in Erode.",
      },
    ],
  },
  {
    pattern: /^radio mirchi\b.*\bchennai\b/,
    country: "India",
    title: "Radio Mirchi 98.3 Chennai Live – Tamil Radio Online",
    description:
      "Listen to Radio Mirchi 98.3 Chennai live online, free. Includes Mirchi's Tamil Nadu frequencies for Coimbatore, Madurai, Trichy and Tirunelveli.",
    about: [
      "Radio Mirchi is a national FM network run by Entertainment Network (India) Limited, part of The Times Group. This is its Tamil station from Chennai, on 98.3 MHz.",
      "Mirchi also has stations in Coimbatore, Madurai, Trichy and Tirunelveli, and in Puducherry. The name is the Hindi word for red chilli.",
    ],
    details: [
      { label: "98.3 MHz", value: "Chennai, Coimbatore, Madurai" },
      { label: "95.0 MHz", value: "Trichy, Tirunelveli" },
      { label: "104.0 MHz", value: "Puducherry" },
      {
        label: "Owner",
        value: "Entertainment Network (India) Ltd, The Times Group",
      },
    ],
    faqs: [
      {
        question: "What is Radio Mirchi's frequency in Tamil Nadu?",
        answer:
          "98.3 MHz in Chennai, Coimbatore and Madurai, and 95.0 MHz in Trichy and Tirunelveli. In Puducherry it is on 104.0 MHz.",
      },
    ],
  },
  {
    pattern: /^radio city\b.*\bchennai\b/,
    country: "India",
    title: "Radio City 91.1 Chennai Live – Tamil Radio Online",
    description:
      "Listen to Radio City 91.1 Chennai live online, free. On air in Chennai since July 2006, with frequencies for Coimbatore and Madurai.",
    about: [
      "Radio City is a national FM network that began in July 2001. Its Chennai station followed on 7 July 2006, on 91.1 MHz.",
      "The network is run by Music Broadcast Limited, a subsidiary of the newspaper publisher Jagran Prakashan. In Tamil Nadu it can also be heard in Coimbatore and Madurai.",
    ],
    details: [
      { label: "91.1 MHz", value: "Chennai, Coimbatore" },
      { label: "91.9 MHz", value: "Madurai" },
      { label: "On air in Chennai since", value: "7 July 2006" },
      { label: "Owner", value: "Music Broadcast Ltd (Jagran Prakashan)" },
    ],
    faqs: [
      {
        question: "What is Radio City's frequency in Tamil Nadu?",
        answer:
          "91.1 MHz in Chennai and Coimbatore, and 91.9 MHz in Madurai.",
      },
    ],
  },
  {
    pattern: /^big fm tamil\b/,
    country: "India",
    // The listing whose stream plays on the site.
    titlePattern: /^big fm tamil$/,
    title: "Big FM 92.7 Tamil Live – Chennai Radio Online",
    description:
      "Listen to Big FM Tamil live online, free. Big FM broadcasts on 92.7 MHz in Chennai and Puducherry.",
    about: [
      "Big FM is a national radio network that began broadcasting in September 2006, with stations in many Indian languages. Its Tamil stations are in Chennai and Puducherry, both on 92.7 MHz.",
    ],
    details: [
      { label: "92.7 MHz", value: "Chennai, Puducherry" },
      { label: "Network on air since", value: "September 2006" },
    ],
    faqs: [
      {
        question: "What is Big FM's frequency in Chennai?",
        answer: "92.7 MHz, in both Chennai and Puducherry.",
      },
    ],
  },
  {
    pattern: /^(air kodai fm|akashvani kodaikanal)$/,
    country: "India",
    titlePattern: /^air kodai fm$/,
    title: "Kodai FM 100.5 Live – AIR Kodaikanal Tamil Radio",
    description:
      "Listen to Kodai FM 100.5 live online, free. All India Radio's Tamil FM station from the hills of Kodaikanal, on air since July 2000.",
    about: [
      "Kodai FM is All India Radio's (Akashvani's) FM station in Kodaikanal, on 100.5 MHz. It opened on 1 July 2000, at first relaying programmes from Madurai.",
      "Its transmitter stands in the Palani hills, about 2,200 metres above sea level.",
    ],
    details: [
      { label: "100.5 MHz", value: "Kodaikanal" },
      { label: "On air since", value: "1 July 2000" },
      { label: "Broadcaster", value: "All India Radio (Akashvani)" },
    ],
    faqs: [
      {
        question: "What is Kodai FM's frequency?",
        answer: "100.5 MHz, from All India Radio's station in Kodaikanal.",
      },
    ],
  },
];

function matchName(station: Pick<Station, "name">): string {
  return normalizeText(getStationDisplayName(station.name));
}

/** What we know about a well-known station, or null for the others. */
export function getStationFacts(
  station: Pick<Station, "name" | "country">,
): StationFacts | null {
  const name = matchName(station);
  return (
    STATION_FACTS.find(
      (facts) =>
        facts.country === station.country && facts.pattern.test(name),
    ) ?? null
  );
}

/** The written page title, for the one listing of a station that gets it. */
export function getStationFactsTitle(
  station: Pick<Station, "name" | "country">,
): string | null {
  const facts = getStationFacts(station);
  if (!facts) return null;
  if (facts.titlePattern && !facts.titlePattern.test(matchName(station))) {
    return null;
  }
  return facts.title;
}
