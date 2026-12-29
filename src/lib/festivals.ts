import { isNonHinduReligious, type Faith } from "@/src/lib/categories";
import {
  pickStations,
  PICK_COUNT,
  type DayPartId,
} from "@/src/lib/day-parts";
import { SITE_URL } from "@/src/lib/site";
import type { Station } from "@/src/lib/station";
import { isInsecureOnly } from "@/src/lib/stream";

/** A special day, which takes over the top of the home page while it lasts. */
export interface Festival {
  /** Also names it in the preview address and in Google Analytics. */
  id: string;
  /**
   * First and last days on the listener's calendar: MM-DD for every year, or
   * YYYY-MM-DD for one year, for festivals whose date moves.
   */
  dates: Array<[from: string, to: string]>;
  /** Shows only at this time of day. */
  dayPart?: DayPartId;
  /**
   * Adds a link to this religion's stations, which the app never suggests by
   * itself (see `canSuggest`).
   */
  faith?: Faith;
  /** On its button, before the times of day. */
  label: string;
  title: string;
  subtitle: string;
  background: string;
  foreground: string;
  /** Its drawing: a file in public/festivals. */
  art: string;
  /** Stations to suggest first, by slug (see src/data/stations.json). */
  stations: string[];
  /** Genre slugs that fill the remaining places. */
  genres: string[];
  /** The WhatsApp message; the site's address goes below it. */
  shareText: string;
}

const RAHMAN: Festival = {
  id: "rahman",
  dates: [["01-06", "01-06"]],
  label: "Rahman",
  title: "Happy birthday, A. R. Rahman",
  subtitle: "Celebrate with his songs all day",
  background: "#1d2a57",
  foreground: "#f1f4ff",
  art: "wave",
  stations: ["ar-rahman-tamil-songs", "vanavilfm-arr-radio"],
  genres: ["film"],
  shareText: "It's A. R. Rahman's birthday! Listen to his Tamil songs on the radio, free:",
};

/**
 * The first one that matches a day is shown. Dates with a year are for
 * festivals that move: add the next year's when the calendars are out.
 */
export const FESTIVALS: Festival[] = [
  {
    ...RAHMAN,
    id: "rahman-60",
    dates: [["2027-01-06", "2027-01-06"]],
    label: "Rahman 60",
    title: "A. R. Rahman turns 60",
    shareText: "A. R. Rahman turns 60 today! Listen to his Tamil songs on the radio, free:",
  },
  RAHMAN,
  {
    // Bhogi to Kaanum Pongal; Thai Pongal is on the 14th or 15th.
    id: "pongal",
    dates: [["01-14", "01-17"]],
    label: "Pongal",
    title: "இனிய பொங்கல் நல்வாழ்த்துக்கள்",
    subtitle: "Happy Pongal! Songs for the feast",
    background: "#f8d774",
    foreground: "#3a2400",
    art: "pot",
    stations: ["radio-mirchi-chennai", "hello-fm", "tamil-latest-hits-radio"],
    genres: ["fm", "film"],
    shareText: "இனிய பொங்கல் நல்வாழ்த்துக்கள்! Tamil radio for your Pongal, free:",
  },
  {
    id: "thaipusam",
    dates: [["2027-01-22", "2027-01-22"]],
    label: "Thaipusam",
    title: "தைப்பூச நல்வாழ்த்துக்கள்",
    subtitle: "Tamil radio from India, Malaysia and Singapore",
    background: "#0f5450",
    foreground: "#effffa",
    art: "vel",
    stations: ["minnalfm", "oli-968", "om-radio-singapore", "tamil-amuthu-bakthi-radio"],
    genres: ["devotional"],
    shareText: "தைப்பூச நல்வாழ்த்துக்கள்! Tamil radio for Thaipusam, free:",
  },
  {
    // Its main day is the 26th, which is Republic Day's.
    id: "thyagaraja",
    dates: [["2027-01-23", "2027-01-25"]],
    label: "Thyagaraja",
    title: "Thyagaraja Aradhana",
    subtitle: "Carnatic and bakthi radio for the festival",
    background: "#f3dcc0",
    foreground: "#4a2208",
    art: "veena",
    stations: ["air-raagam", "instrumental-music-radio"],
    genres: ["carnatic", "devotional"],
    shareText: "It's Thyagaraja Aradhana! Listen to Carnatic and bakthi radio, free:",
  },
  {
    id: "republic-day",
    dates: [["01-26", "01-26"]],
    label: "Republic Day",
    title: "குடியரசு தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Republic Day! Songs for the holiday",
    background: "#1f3a6e",
    foreground: "#f3f6ff",
    art: "flypast",
    stations: ["vividh-bharati-chennai", "akashvani-tamil-nadu", "fm-rainbow-chennai"],
    genres: ["retro", "film"],
    shareText: "குடியரசு தின நல்வாழ்த்துக்கள்! Tamil radio for Republic Day, free:",
  },
  {
    id: "radio-day",
    dates: [["02-13", "02-13"]],
    label: "Radio Day",
    title: "Happy World Radio Day",
    subtitle: "Tamil radio from around the world",
    background: "#cfe3f5",
    foreground: "#12304d",
    art: "radio",
    stations: ["akashvani-tamil-nadu", "slbc-tamil-national-service", "oli-968", "minnalfm", "ibc-tamil-radio", "tamil-olli"],
    genres: ["fm"],
    shareText: "Happy World Radio Day! Listen to Tamil radio from around the world, free:",
  },
  {
    id: "shivaratri",
    dates: [["2027-03-06", "2027-03-07"]],
    label: "Shivaratri",
    title: "மகா சிவராத்திரி",
    subtitle: "Devotional radio through the night",
    background: "#1b1e4b",
    foreground: "#eef0ff",
    art: "trident",
    stations: ["shiva-tattvam", "shaiva-lahari", "thiruneriya-thamizhosai"],
    genres: ["devotional"],
    shareText: "மகா சிவராத்திரி! Tamil devotional radio through the night, free:",
  },
  {
    id: "ramzan",
    dates: [["2027-03-10", "2027-03-10"]],
    faith: "Islamic",
    label: "Ramzan",
    title: "ரம்ஜான் நல்வாழ்த்துக்கள்",
    subtitle: "Eid Mubarak! Songs for the holiday",
    background: "#0e4a3c",
    foreground: "#f0fff8",
    art: "crescent",
    stations: [],
    genres: ["film"],
    shareText: "ரம்ஜான் நல்வாழ்த்துக்கள்! Tamil radio for the holiday, free:",
  },
  {
    id: "tamil-new-year",
    dates: [["04-14", "04-14"]],
    label: "New Year",
    title: "இனிய தமிழ்ப் புத்தாண்டு நல்வாழ்த்துக்கள்",
    subtitle: "Happy Tamil New Year! Start it with new hits",
    background: "#ffe3d6",
    foreground: "#6b1a12",
    art: "kolam",
    stations: ["tamil-latest-hits-radio", "radio-mirchi-chennai", "suryan-fm-chennai"],
    genres: ["film", "fm"],
    shareText: "இனிய தமிழ்ப் புத்தாண்டு நல்வாழ்த்துக்கள்! Tamil radio for the new year, free:",
  },
  {
    id: "ilaiyaraaja",
    dates: [["06-02", "06-02"]],
    label: "Ilaiyaraaja",
    title: "Happy birthday, Ilaiyaraaja",
    subtitle: "Celebrate with the melodies of the 80s and 90s",
    background: "#ece6da",
    foreground: "#2b2620",
    art: "harmonium",
    stations: ["vanavilfm-radio-maestro", "80s-tamil-hits", "90s-tamil-melodies"],
    genres: ["retro"],
    shareText: "It's Ilaiyaraaja's birthday! Listen to the melodies of the 80s and 90s on the radio, free:",
  },
  {
    id: "kannadasan-100",
    dates: [["2027-06-24", "2027-06-24"]],
    label: "Kannadasan",
    title: "100 years of Kannadasan",
    subtitle: "Old classics for the poet's centenary",
    background: "#5a2a3c",
    foreground: "#fff0f4",
    art: "book",
    stations: ["m-s-viswanathan-fm", "evergreen-tamil-radio", "a9radiooldhits"],
    genres: ["retro"],
    shareText: "100 years of Kannadasan! Listen to old Tamil classics on the radio, free:",
  },
  {
    id: "aadi-perukku",
    dates: [["2027-08-03", "2027-08-03"]],
    label: "Aadi Perukku",
    title: "ஆடிப்பெருக்கு நல்வாழ்த்துக்கள்",
    subtitle: "Happy Aadi Perukku! Bakthi and film songs",
    background: "#c6e9e3",
    foreground: "#0d3a3a",
    art: "river",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar"],
    genres: ["devotional", "film"],
    shareText: "ஆடிப்பெருக்கு நல்வாழ்த்துக்கள்! Tamil radio for Aadi Perukku, free:",
  },
  {
    id: "independence-day",
    dates: [["08-15", "08-15"]],
    label: "Independence",
    title: "சுதந்திர தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Independence Day! Songs for the holiday",
    background: "#ffe9cc",
    foreground: "#1c2f57",
    art: "flag",
    stations: ["akashvani-tamil-nadu", "vividh-bharati-chennai", "fm-rainbow-chennai"],
    genres: ["retro", "film"],
    shareText: "சுதந்திர தின நல்வாழ்த்துக்கள்! Tamil radio for Independence Day, free:",
  },
  {
    id: "vinayagar-chaturthi",
    dates: [["2027-09-04", "2027-09-04"]],
    label: "Chaturthi",
    title: "விநாயகர் சதுர்த்தி நல்வாழ்த்துக்கள்",
    subtitle: "Happy Vinayagar Chaturthi! Bakthi songs all day",
    background: "#dcebc4",
    foreground: "#24380f",
    art: "vinayagar",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "விநாயகர் சதுர்த்தி நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
  },
  {
    // And Vijayadasami, the day after.
    id: "ayudha-pooja",
    dates: [["2027-10-08", "2027-10-09"]],
    label: "Ayudha Pooja",
    title: "ஆயுத பூஜை நல்வாழ்த்துக்கள்",
    subtitle: "Happy Ayudha Pooja! Bakthi and film songs",
    background: "#e6d3f0",
    foreground: "#3c1650",
    art: "tools",
    stations: ["aanmeega-sudar", "tamil-amuthu-bakthi-radio"],
    genres: ["devotional", "film"],
    shareText: "ஆயுத பூஜை நல்வாழ்த்துக்கள்! Tamil radio for the pooja, free:",
  },
  {
    id: "deepavali",
    dates: [["2027-10-28", "2027-10-28"]],
    label: "Deepavali",
    title: "இனிய தீபாவளி நல்வாழ்த்துக்கள்",
    subtitle: "Happy Deepavali! Hits for the whole family",
    background: "#3a1248",
    foreground: "#fff0d9",
    art: "lamps",
    stations: ["sun-tamil-radio", "suryan-fm-chennai", "radio-mirchi-chennai", "hello-fm"],
    genres: ["film", "fm"],
    shareText: "இனிய தீபாவளி நல்வாழ்த்துக்கள்! Tamil radio for your Deepavali, free:",
  },
  {
    id: "karthigai-deepam",
    dates: [["2027-12-11", "2027-12-11"]],
    label: "Karthigai",
    title: "கார்த்திகை தீப நல்வாழ்த்துக்கள்",
    subtitle: "Happy Karthigai Deepam! Bakthi songs by lamplight",
    background: "#4a2412",
    foreground: "#ffedd2",
    art: "hill",
    stations: ["shaiva-lahari", "thiruneriya-thamizhosai", "aanmeega-sudar"],
    genres: ["devotional"],
    shareText: "கார்த்திகை தீப நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
  },
  {
    id: "christmas",
    dates: [["12-25", "12-25"]],
    faith: "Christian",
    label: "Christmas",
    title: "இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்",
    subtitle: "Merry Christmas! Songs for the holiday",
    background: "#7a1f2b",
    foreground: "#fff3ec",
    art: "star",
    stations: [],
    genres: ["film"],
    shareText: "இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்! Tamil radio for the holiday, free:",
  },
  {
    // The month up to Pongal. Last, so that single days in it come first.
    id: "margazhi",
    dates: [["12-16", "12-31"], ["01-01", "01-13"]],
    dayPart: "dawn",
    label: "Margazhi",
    title: "மார்கழி காலை",
    subtitle: "Carnatic and bakthi for early mornings",
    background: "#cdd6ee",
    foreground: "#1d2750",
    art: "gopuram",
    stations: ["air-raagam", "instrumental-music-radio"],
    genres: ["carnatic", "devotional"],
    shareText: "மார்கழி காலை! Carnatic and bakthi radio for early mornings, free:",
  },
];

/**
 * The festival on a day (YYYY-MM-DD) at a time of day, if there is one; the
 * first listed wins.
 */
export function getFestival(day: string, partId: DayPartId): Festival | null {
  return (
    FESTIVALS.find(
      ({ dates, dayPart }) =>
        (!dayPart || dayPart === partId) &&
        dates.some(([from, to]) => {
          // Without its year, for a festival that comes every year.
          const date = day.slice(-from.length);
          return from <= date && date <= to;
        }),
    ) ?? null
  );
}

export function getFestivalById(id: string): Festival | null {
  return FESTIVALS.find((festival) => festival.id === id) ?? null;
}

/**
 * The festival's own stations in the order listed, then others that suit it.
 * The others must pass the same checks as any station the app suggests by
 * itself. Its own needn't be marked as Tamil (AIR Raagam isn't), as they were
 * chosen by hand.
 */
export function pickFestivalStations(
  stations: Station[],
  festival: Festival,
  limit = PICK_COUNT,
): Station[] {
  const own = festival.stations
    .flatMap((slug) => stations.find((station) => station.slug === slug) ?? [])
    .filter(
      (station) => !isNonHinduReligious(station) && !isInsecureOnly(station),
    );
  const others = stations.filter((station) => !own.includes(station));
  return [
    ...own,
    ...pickStations(others, festival, limit),
  ].slice(0, limit);
}

export function getFestivalShareUrl(festival: Festival): string {
  const link = `${SITE_URL}/?utm_source=whatsapp&utm_medium=share&utm_campaign=${festival.id}`;
  return `https://wa.me/?text=${encodeURIComponent(`${festival.shareText}\n${link}`)}`;
}
