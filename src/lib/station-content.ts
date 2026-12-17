import {
  getStationDisplayName,
  parseStationTags as parseTags,
  type Station,
} from "@/src/lib/station";
import { SITE_NAME } from "@/src/lib/site";

function nameOf(station: Station): string {
  return getStationDisplayName(station.name);
}

function getLocationLabel(station: Station): string {
  if (station.state) {
    return `${station.state}, ${station.country}`;
  }
  return station.country || "around the world";
}

export function buildStationIntro(station: Station): string {
  const location = getLocationLabel(station);
  const tags = parseTags(station);
  const tagPhrase =
    tags.length > 0
      ? ` featuring ${tags.slice(0, 3).join(", ")}`
      : " with Tamil music and talk";

  return `${nameOf(station)} is a live Tamil radio station broadcasting from ${location}${tagPhrase}. Stream it free on ${SITE_NAME} — no app download, no sign-up, just press play.`;
}

export function buildStationListeningGuide(station: Station): string {
  const location = getLocationLabel(station);
  const quality =
    station.bitrate > 0
      ? `${station.bitrate} kbps audio quality`
      : "adaptive streaming quality";

  return `Whether you are in ${location} or listening from abroad, ${nameOf(station)} brings Tamil radio straight to your browser. ${SITE_NAME} delivers ${quality} with a persistent player that keeps playing as you browse other stations. Save ${nameOf(station)} to your favorites for one-tap access anytime.`;
}

export function buildStationDiasporaNote(station: Station): string {
  const tags = parseTags(station);
  const genreHint =
    tags.some((tag) => /carnatic|classical|devotional/i.test(tag))
      ? "Carnatic and devotional listeners"
      : tags.some((tag) => /film|music|hits/i.test(tag))
        ? "Tamil film music fans"
        : "Tamil speakers";

  return `${genreHint} across the US, UK, Canada, Singapore, Malaysia, and the Gulf rely on ${SITE_NAME} to stay connected to Tamil culture. Bookmark this page and share it with family on WhatsApp so they can listen to ${nameOf(station)} too.`;
}

export function buildStationFaqs(station: Station) {
  const location = getLocationLabel(station);

  return [
    {
      question: `Is ${nameOf(station)} free to listen?`,
      answer: `Yes. ${SITE_NAME} provides free, unlimited access to ${nameOf(station)} and every Tamil radio station in our catalogue.`,
    },
    {
      question: `Can I listen to ${nameOf(station)} on my phone?`,
      answer: `Yes. Open this page on any mobile browser — Android or iPhone — and tap Play. No app store download required.`,
    },
    {
      question: `What audio quality does ${nameOf(station)} offer?`,
      answer:
        station.bitrate > 0
          ? `${nameOf(station)} streams at ${station.bitrate} kbps for clear Tamil audio on Wi-Fi and mobile data.`
          : `${nameOf(station)} uses adaptive bitrate streaming that adjusts to your internet connection.`,
    },
    {
      question: `Where is ${nameOf(station)} based?`,
      answer: `${nameOf(station)} broadcasts from ${location}. You can listen from anywhere in the world on ${SITE_NAME}.`,
    },
    {
      question: `How do I share ${nameOf(station)} with friends?`,
      answer: `Use the WhatsApp or Copy link buttons above to share this page. Friends can start listening instantly without creating an account.`,
    },
  ];
}
