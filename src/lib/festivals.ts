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
    id: "new-year",
    dates: [["01-01", "01-01"]],
    label: "New Year",
    title: "இனிய புத்தாண்டு நல்வாழ்த்துக்கள்",
    subtitle: "Happy New Year! Start it with new hits",
    background: "#161d4a",
    foreground: "#f2f4ff",
    art: "fireworks",
    stations: ["tamil-latest-hits-radio", "radio-mirchi-chennai", "suryan-fm-chennai"],
    genres: ["film", "fm"],
    shareText: "இனிய புத்தாண்டு நல்வாழ்த்துக்கள்! Tamil radio for the new year, free:",
  },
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
    id: "valentines-day",
    dates: [["02-14", "02-14"]],
    label: "Valentine's",
    title: "காதலர் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Valentine's Day! Love songs and melodies",
    background: "#fbd9e0",
    foreground: "#5a0f26",
    art: "hearts",
    stations: ["90s-tamil-melodies", "harrish-jayaraj", "ar-rahman-tamil-songs"],
    genres: ["film", "retro"],
    shareText: "காதலர் தின நல்வாழ்த்துக்கள்! Tamil love songs on the radio, free:",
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
    id: "womens-day",
    dates: [["03-08", "03-08"]],
    label: "Women's Day",
    title: "மகளிர் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Women's Day! Start with the songs of K. S. Chithra",
    background: "#ead9f7",
    foreground: "#3d1457",
    art: "women",
    stations: ["ks-chitra", "90s-tamil-melodies"],
    genres: ["film", "retro"],
    shareText: "மகளிர் தின நல்வாழ்த்துக்கள்! Tamil radio for Women's Day, free:",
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
    id: "panguni-uthiram",
    dates: [["2027-03-22", "2027-03-22"]],
    label: "Uthiram",
    title: "பங்குனி உத்திர நல்வாழ்த்துக்கள்",
    subtitle: "Happy Panguni Uthiram! Bakthi songs all day",
    background: "#ffe2b8",
    foreground: "#4a1c08",
    art: "chariot",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "பங்குனி உத்திர நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
  },
  {
    id: "good-friday",
    dates: [["2027-03-26", "2027-03-26"]],
    faith: "Christian",
    label: "Good Friday",
    title: "புனித வெள்ளி",
    subtitle: "Gentle melodies for a quiet day",
    background: "#3b2d42",
    foreground: "#f5eef6",
    art: "cross",
    stations: ["90s-tamil-melodies", "evergreen-tamil-radio"],
    genres: ["retro"],
    shareText: "புனித வெள்ளி. Tamil radio for a quiet day, free:",
  },
  {
    id: "easter",
    dates: [["2027-03-28", "2027-03-28"]],
    faith: "Christian",
    label: "Easter",
    title: "இனிய ஈஸ்டர் நல்வாழ்த்துக்கள்",
    subtitle: "Happy Easter! Songs for the holiday",
    background: "#dff0c8",
    foreground: "#24421a",
    art: "eggs",
    stations: [],
    genres: ["film"],
    shareText: "இனிய ஈஸ்டர் நல்வாழ்த்துக்கள்! Tamil radio for the holiday, free:",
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
    id: "rama-navami",
    dates: [["2027-04-15", "2027-04-15"]],
    label: "Rama Navami",
    title: "ஸ்ரீராம நவமி நல்வாழ்த்துக்கள்",
    subtitle: "Happy Rama Navami! Bakthi songs all day",
    background: "#ffc872",
    foreground: "#4a1d00",
    art: "rama",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "ஸ்ரீராம நவமி நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
  },
  {
    id: "may-day",
    dates: [["05-01", "05-01"]],
    label: "May Day",
    title: "உழைப்பாளர் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy May Day! Songs for a day off",
    background: "#8c1f24",
    foreground: "#fff1ec",
    art: "cog",
    stations: ["evergreen-tamil-radio", "vividh-bharati-chennai", "akashvani-tamil-nadu"],
    genres: ["retro", "film"],
    shareText: "உழைப்பாளர் தின நல்வாழ்த்துக்கள்! Tamil radio for May Day, free:",
  },
  {
    // The second Sunday of May.
    id: "mothers-day",
    dates: [["2027-05-09", "2027-05-09"]],
    label: "Mother's Day",
    title: "அன்னையர் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Mother's Day! Melodies to share with her",
    background: "#fde3dc",
    foreground: "#5c1a28",
    art: "nest",
    stations: ["vanavilfm-radio-maestro", "ks-chitra", "90s-tamil-melodies"],
    genres: ["retro"],
    shareText: "அன்னையர் தின நல்வாழ்த்துக்கள்! Tamil melodies on the radio for Amma, free:",
  },
  {
    id: "bakrid",
    dates: [["2027-05-17", "2027-05-17"]],
    faith: "Islamic",
    label: "Bakrid",
    title: "பக்ரீத் நல்வாழ்த்துக்கள்",
    subtitle: "Eid Mubarak! Songs for the holiday",
    background: "#14405c",
    foreground: "#eef8ff",
    art: "mosque",
    stations: [],
    genres: ["film"],
    shareText: "பக்ரீத் நல்வாழ்த்துக்கள்! Tamil radio for the holiday, free:",
  },
  {
    id: "vaikasi-visakam",
    dates: [["2027-05-20", "2027-05-20"]],
    label: "Visakam",
    title: "வைகாசி விசாக நல்வாழ்த்துக்கள்",
    subtitle: "Happy Vaikasi Visakam! Bakthi songs for Murugan's day",
    background: "#5a1a3a",
    foreground: "#fff3dc",
    art: "murugan",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "வைகாசி விசாக நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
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
    // The first Sunday of August.
    id: "friendship-day",
    dates: [["2027-08-01", "2027-08-01"]],
    label: "Friendship",
    title: "நண்பர்கள் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Friendship Day! Hits to share with your friends",
    background: "#d3edf5",
    foreground: "#0f3a4a",
    art: "tea",
    stations: ["radio-mirchi-chennai", "hello-fm", "suryan-fm-chennai"],
    genres: ["fm", "film"],
    shareText: "நண்பர்கள் தின நல்வாழ்த்துக்கள்! Tamil radio for you and your friends, free:",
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
    id: "krishna-jayanthi",
    dates: [["2027-08-25", "2027-08-25"]],
    label: "Krishna",
    title: "கிருஷ்ண ஜெயந்தி நல்வாழ்த்துக்கள்",
    subtitle: "Happy Krishna Jayanthi! Bakthi songs all day",
    background: "#1c2f6b",
    foreground: "#eaf2ff",
    art: "krishna",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "கிருஷ்ண ஜெயந்தி நல்வாழ்த்துக்கள்! Tamil bakthi radio, free:",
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
    id: "teachers-day",
    dates: [["09-05", "09-05"]],
    label: "Teachers' Day",
    title: "ஆசிரியர் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Teachers' Day! Songs from your school days",
    background: "#f6e3b4",
    foreground: "#4a3208",
    art: "teacher",
    stations: ["80s-tamil-hits", "90s-tamil-melodies", "evergreen-tamil-radio"],
    genres: ["retro"],
    shareText: "ஆசிரியர் தின நல்வாழ்த்துக்கள்! Tamil radio for Teachers' Day, free:",
  },
  {
    // Before Navaratri, which it can fall in.
    id: "gandhi-jayanti",
    dates: [["10-02", "10-02"]],
    label: "Gandhi",
    title: "காந்தி ஜெயந்தி",
    subtitle: "Remembering Gandhi, with public radio and old classics",
    background: "#e3ead0",
    foreground: "#2f3d1c",
    art: "charkha",
    stations: ["akashvani-tamil-nadu", "vividh-bharati-chennai", "fm-rainbow-chennai"],
    genres: ["retro"],
    shareText: "காந்தி ஜெயந்தி! Tamil radio for Gandhi Jayanti, free:",
  },
  {
    // Up to Ayudha Pooja, its ninth day.
    id: "navaratri",
    dates: [["2027-09-30", "2027-10-07"]],
    label: "Navaratri",
    title: "நவராத்திரி நல்வாழ்த்துக்கள்",
    subtitle: "Happy Navaratri! Bakthi and Carnatic for the golu",
    background: "#7a1f4a",
    foreground: "#fff0e6",
    art: "parvathi",
    stations: ["aanmeega-sudar", "tamil-amuthu-bakthi-radio", "air-raagam"],
    genres: ["devotional", "carnatic"],
    shareText: "நவராத்திரி நல்வாழ்த்துக்கள்! Tamil bakthi and Carnatic radio, free:",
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
    id: "childrens-day",
    dates: [["11-14", "11-14"]],
    label: "Children's Day",
    title: "குழந்தைகள் தின நல்வாழ்த்துக்கள்",
    subtitle: "Happy Children's Day! Songs for the whole family",
    background: "#cfe8fb",
    foreground: "#0e3f63",
    art: "kids",
    stations: ["hello-fm", "radio-mirchi-chennai", "sun-tamil-radio"],
    genres: ["film", "fm"],
    shareText: "குழந்தைகள் தின நல்வாழ்த்துக்கள்! Tamil radio for the whole family, free:",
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
    // 2027 has none, and 2028 has two.
    id: "vaikunta-ekadasi",
    dates: [["2028-01-08", "2028-01-08"], ["2028-12-27", "2028-12-27"]],
    label: "Ekadasi",
    title: "வைகுண்ட ஏகாதசி",
    subtitle: "Bakthi radio for Vaikunta Ekadasi",
    background: "#2a2460",
    foreground: "#eaf0ff",
    art: "vishnu",
    stations: ["tamil-amuthu-bakthi-radio", "aanmeega-sudar", "dharisanam-fm"],
    genres: ["devotional"],
    shareText: "வைகுண்ட ஏகாதசி! Tamil bakthi radio, free:",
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
