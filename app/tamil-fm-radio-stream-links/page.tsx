import type { Metadata } from "next";
import Link from "next/link";
import { getAllTamilStations, type Station } from "@/src/lib/radio-api";
import { Breadcrumb } from "@/src/components/Breadcrumb";
import { PlaylistDownloadLink } from "@/src/components/StreamLink";
import { getStationUrl } from "@/src/lib/slug";
import { getStationDisplayName } from "@/src/lib/station";
import {
  PLAYLIST_PATH,
  STREAM_LINKS_PATH,
  getStreamUrl,
} from "@/src/lib/playlist";
import { isInsecureOnly } from "@/src/lib/stream";
import { buildBreadcrumbJsonLd, buildFaqJsonLd } from "@/src/lib/seo";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";

export const revalidate = 3600;

const TITLE = "Tamil FM Radio Stream URL Links (M3U Playlist)";

async function loadStations(): Promise<Station[]> {
  const stations = await getAllTamilStations().catch((error: unknown) => {
    console.error("Failed to load stations for stream links page", error);
    return [] as Station[];
  });
  return stations.filter((station) => /^https?:\/\//i.test(getStreamUrl(station)));
}

export async function generateMetadata(): Promise<Metadata> {
  const stations = await loadStations();
  const count = stations.length > 0 ? `${stations.length} ` : "";
  const title = `${TITLE} | ${SITE_NAME}`;
  const description = `Direct stream URLs for ${count}live Tamil FM radio stations, plus a free M3U playlist for VLC, Kodi, car and smart-speaker apps. Updated hourly.`;
  const url = `${SITE_URL}${STREAM_LINKS_PATH}`;
  return {
    title,
    description,
    keywords: [
      "tamil fm radio url link",
      "tamil radio stream url",
      "tamil fm m3u playlist",
      "tamil radio vlc",
      "tamil fm stream link",
    ],
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: "en_IN",
      siteName: SITE_NAME,
    },
  };
}

const FAQS = [
  {
    question: "How do I play a Tamil FM stream URL in VLC?",
    answer:
      "Copy the station's stream URL, open VLC, choose Media → Open Network Stream (on a phone: the Stream tab), paste the link and press Play. To get every station at once, download the M3U playlist and open it in VLC.",
  },
  {
    question: "Which apps can open the M3U playlist?",
    answer:
      "VLC, Kodi, foobar2000, Winamp, most smart-TV IPTV and radio apps, and many car head units accept M3U playlists. Each entry is a live radio station.",
  },
  {
    question: "Why do some links start with http instead of https?",
    answer:
      "A few stations only broadcast over plain http. Browsers block those inside secure web pages, but they play fine in VLC and other players, or when you open the link directly in its own browser tab.",
  },
  {
    question: "How often are the links updated?",
    answer: `${SITE_NAME} refreshes the list every hour from the community-run Radio Browser directory, and leaves out stations that fail its checks.`,
  },
];

export default async function StreamLinksPage() {
  const stations = await loadStations();
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Stream links" },
  ];

  return (
    <div className="flex h-full flex-1 flex-col gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildBreadcrumbJsonLd(breadcrumbItems)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqJsonLd(FAQS)) }}
      />
      <Breadcrumb items={breadcrumbItems} />

      <header className="rounded-3xl border border-[var(--border)] bg-[rgba(255,255,255,0.75)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--warm)]">
          For VLC, Kodi, car and smart-speaker apps
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-brand-gradient sm:text-4xl">
          {TITLE}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          Direct stream links for {stations.length > 0 ? stations.length : "all"}{" "}
          live Tamil FM radio stations from Tamil Nadu, Sri Lanka, Singapore,
          Canada and beyond. Copy a link into any player, or download them all
          as one playlist. Prefer to listen right here? Every station also
          plays in the browser on {SITE_NAME}.
        </p>
        {stations.length > 0 ? (
          <div className="mt-5">
            <PlaylistDownloadLink href={PLAYLIST_PATH} count={stations.length} />
          </div>
        ) : null}
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">
          All Tamil radio stream URLs
        </h2>
        {stations.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            The station list couldn&apos;t be loaded right now. Please try again
            in a few minutes.
          </p>
        ) : (
          <ol className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            {stations.map((station) => {
              const url = getStreamUrl(station);
              const details = [
                station.state || station.country,
                station.codec && station.codec !== "UNKNOWN" ? station.codec : "",
                station.bitrate > 0 ? `${station.bitrate} kbps` : "",
                isInsecureOnly(station) ? "http only" : "",
              ].filter(Boolean);
              return (
                <li
                  key={station.stationuuid}
                  className="flex flex-col gap-1 px-4 py-3 sm:px-5"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <Link
                      href={getStationUrl(station)}
                      prefetch={false}
                      className="font-medium text-[var(--text)] hover:text-[var(--accent-bright)]"
                    >
                      {getStationDisplayName(station.name)}
                    </Link>
                    <span className="text-xs text-[var(--muted)]">
                      {details.join(" · ")}
                    </span>
                  </div>
                  <code className="select-all break-all text-xs text-[var(--muted)]">
                    {url}
                  </code>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Frequently asked questions
        </h2>
        <dl className="mt-4 space-y-4">
          {FAQS.map((faq) => (
            <div key={faq.question}>
              <dt className="text-sm font-medium text-[var(--text)]">
                {faq.question}
              </dt>
              <dd className="mt-1 text-sm text-[var(--muted)]">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
