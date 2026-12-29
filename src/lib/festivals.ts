import { pickStations, PICK_COUNT } from "@/src/lib/day-parts";
import { SITE_URL } from "@/src/lib/site";
import type { Station } from "@/src/lib/station";

/** A special day, which takes over the top of the home page while it lasts. */
export interface Festival {
  /** Also names it in the preview address and in Google Analytics. */
  id: string;
  /**
   * First and last day on the listener's calendar: MM-DD for every year, or
   * YYYY-MM-DD for one year, for festivals whose date moves.
   */
  from: string;
  to: string;
  /** On its button, before the times of day. */
  label: string;
  title: string;
  subtitle: string;
  background: string;
  foreground: string;
  art: "wave" | "pot";
  /** Stations to suggest first, by slug (see src/data/stations.json). */
  stations: string[];
  /** Genre slugs that fill the remaining places. */
  genres: string[];
  /** The WhatsApp message; the site's address goes below it. */
  shareText: string;
}

const RAHMAN: Festival = {
  id: "rahman",
  from: "01-06",
  to: "01-06",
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

export const FESTIVALS: Festival[] = [
  {
    ...RAHMAN,
    id: "rahman-60",
    from: "2027-01-06",
    to: "2027-01-06",
    label: "Rahman 60",
    title: "A. R. Rahman turns 60",
    shareText: "A. R. Rahman turns 60 today! Listen to his Tamil songs on the radio, free:",
  },
  RAHMAN,
  {
    // Bhogi to Kaanum Pongal; Thai Pongal is on the 14th or 15th.
    id: "pongal",
    from: "01-14",
    to: "01-17",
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
];

/** The festival on a day (YYYY-MM-DD), if there is one; the first listed wins. */
export function getFestival(day: string): Festival | null {
  return (
    FESTIVALS.find(({ from, to }) => {
      // Without its year, for a festival that comes every year.
      const date = day.slice(-from.length);
      return from <= date && date <= to;
    }) ?? null
  );
}

export function getFestivalById(id: string): Festival | null {
  return FESTIVALS.find((festival) => festival.id === id) ?? null;
}

/**
 * The festival's own stations in the order listed, then others that suit it.
 * They must pass the same checks as any station the app suggests by itself.
 */
export function pickFestivalStations(
  stations: Station[],
  festival: Festival,
  limit = PICK_COUNT,
): Station[] {
  const own = festival.stations.flatMap(
    (slug) => stations.find((station) => station.slug === slug) ?? [],
  );
  const others = stations.filter((station) => !own.includes(station));
  return [
    ...pickStations(own, null, limit),
    ...pickStations(others, festival, limit),
  ].slice(0, limit);
}

export function getFestivalShareUrl(festival: Festival): string {
  const link = `${SITE_URL}/?utm_source=whatsapp&utm_medium=share&utm_campaign=${festival.id}`;
  return `https://wa.me/?text=${encodeURIComponent(`${festival.shareText}\n${link}`)}`;
}
