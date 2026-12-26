import Link from "next/link";
import {
  getAllTamilStations,
  getStationById,
  getTamilStations,
  searchStationsByName,
} from "@/src/lib/radio-api";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ExternalLink, Headphones, MapPin, Signal } from "lucide-react";
import { Breadcrumb } from "@/src/components/Breadcrumb";
import { ShareButtons } from "@/src/components/ShareButtons";
import {
  PlayStationButton,
  StationPlayControls,
} from "@/src/components/StationPlayControls";
import { StationArtwork } from "@/src/components/StationArtwork";
import { StreamLink } from "@/src/components/StreamLink";
import {
  formatDataPerHour,
  formatStreamCost,
  isInsecureOnly,
  needsNewTab,
} from "@/src/lib/stream";
import { StationGrid } from "@/src/components/StationGrid";
import {
  extractStationId,
  extractStationSlugName,
  getStationUrl,
} from "@/src/lib/slug";
import { RemovedStation } from "@/src/components/RemovedStation";
import {
  findRelistedStation,
  findSimilarStations,
  searchTermFor,
} from "@/src/lib/similar-stations";
import {
  getStationDisplayName,
  getStationLanguage,
  isBlockedStation,
  parseStationTags,
} from "@/src/lib/station";
import {
  GENRES,
  LOCATIONS,
  getRelatedStations,
  stationMatchesGenre,
  stationMatchesLocation,
} from "@/src/lib/categories";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildStationJsonLd,
  getStationOgImage,
} from "@/src/lib/seo";
import {
  buildStationAbout,
  buildStationDescription,
  buildStationFaqs,
  buildStationTitle,
} from "@/src/lib/station-content";
import { getStationFacts } from "@/src/lib/station-facts";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** The station name from an old station URL, in title case, or "". */
function removedStationName(param: string): string {
  return extractStationSlugName(param)
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .slice(0, 80);
}

/**
 * Where a removed station's old link should now point, if the station was
 * relisted under a new ID. Looks in the Tamil catalogue first, then the
 * whole directory. Cached per request (metadata and page both ask).
 */
const findRelisted = cache(async (param: string) => {
  const oldName = extractStationSlugName(param);
  if (!oldName) return null;
  const oldId = extractStationId(param);
  const catalogue = await getAllTamilStations().catch(() => []);
  const fromCatalogue = findRelistedStation(oldName, catalogue, oldId);
  if (fromCatalogue) return fromCatalogue;
  const found = await searchStationsByName(searchTermFor(oldName)).catch(
    () => [],
  );
  return findRelistedStation(oldName, found, oldId);
});

export async function generateStaticParams() {
  try {
    const stations = await getTamilStations({ limit: 100 });
    return stations.map((station) => ({
      id: getStationUrl(station).replace(/^\/station\//, ""),
    }));
  } catch (error) {
    console.error("Failed to generate static station params", error);
    return [];
  }
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  const stationId = extractStationId(id);
  const station = await getStationById(stationId);
  if (station && isBlockedStation(station)) notFound();

  if (!station) {
    const relisted = await findRelisted(id);
    if (relisted) permanentRedirect(getStationUrl(relisted));
    const removedName = removedStationName(id);
    return {
      title: removedName
        ? `${removedName} – No Longer Available | ${SITE_NAME}`
        : `Station Not Found | ${SITE_NAME}`,
      description: "This Tamil radio station is no longer listed. Find similar stations to listen to live.",
      robots: { index: false, follow: true },
    };
  }

  const baseTitle = getStationDisplayName(station.name);
  const location = station.state
    ? `${station.state}, ${station.country}`
    : station.country;
  const bitrateInfo = station.bitrate ? `${station.bitrate} kbps` : "High quality";
  const path = getStationUrl(station);
  const url = `${SITE_URL}${path}`;
  const ogImage = getStationOgImage(station);

  return {
    title: `${buildStationTitle(station)} | ${SITE_NAME}`,
    description: buildStationDescription(station),
    keywords: [
      `${baseTitle} online`,
      `listen ${baseTitle}`,
      `${baseTitle} live`,
      "tamil radio online",
      "tamil fm free",
      ...(station.tags ? station.tags.split(",").map((t) => t.trim()) : []),
    ],
    openGraph: {
      title: `${baseTitle} - Listen Live on ${SITE_NAME}`,
      description: `Stream ${baseTitle} live. ${location}. ${bitrateInfo} audio quality.`,
      type: "website",
      url,
      images: [{ url: ogImage, alt: baseTitle }],
      locale: "en_IN",
      siteName: SITE_NAME,
    },
    twitter: {
      card: "summary_large_image",
      title: `${baseTitle} - Tamil Radio Live`,
      description: `Listen to ${baseTitle} streaming on ${SITE_NAME}`,
      images: [ogImage],
    },
    alternates: {
      canonical: url,
    },
  };
}

export default async function StationPage({ params }: PageProps) {
  const { id } = await params;
  const stationId = extractStationId(id);
  const station = await getStationById(stationId);
  // Not shown at all: a 404 tells search engines to drop the page.
  if (station && isBlockedStation(station)) notFound();

  if (!station) {
    // An old link to a station that has left the directory: if the URL
    // still names it, help the visitor find something similar.
    const relisted = await findRelisted(id);
    if (relisted) permanentRedirect(getStationUrl(relisted));
    const removedName = removedStationName(id);
    if (!removedName) notFound();
    const catalogue = await getAllTamilStations().catch(() => []);
    return (
      <RemovedStation
        name={removedName}
        suggestions={findSimilarStations(removedName, catalogue)}
      />
    );
  }

  const tags = parseStationTags(station);
  const displayName = getStationDisplayName(station.name);

  const locationLabel = station.state
    ? `${station.state}, ${station.country}`
    : station.country || "Worldwide";

  const catalogue = await getAllTamilStations().catch(() => []);
  const relatedStations = getRelatedStations(station, catalogue, 12);
  const browseLinks = [
    ...GENRES.filter((genre) => stationMatchesGenre(station, genre)).map(
      (genre) => ({ href: `/genre/${genre.slug}`, label: genre.label }),
    ),
    ...LOCATIONS.filter((location) =>
      stationMatchesLocation(station, location),
    ).map((location) => ({
      href: `/location/${location.slug}`,
      label: `Tamil radio in ${location.label}`,
    })),
  ];
  const stationPath = getStationUrl(station);
  const stationUrl = `${SITE_URL}${stationPath}`;
  const faqs = buildStationFaqs(station);
  const facts = getStationFacts(station);
  const opensInNewTab = needsNewTab(station);
  const playableAlternative = opensInNewTab
    ? relatedStations.find((item) => !isInsecureOnly(item))
    : undefined;

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Stations", href: "/#all-stations" },
    { label: displayName },
  ];

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);
  const stationJsonLd = buildStationJsonLd(station);
  const faqJsonLd = buildFaqJsonLd(faqs);

  return (
    <div className="flex h-full flex-1 flex-col gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(stationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <Breadcrumb items={breadcrumbItems} />

      <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[rgba(255,255,255,0.75)]">
        <div className="pointer-events-none absolute inset-0 bg-mesh opacity-30" />
        {/* On phones the artwork sits beside the name and Play comes right
            after it, so Play is on screen above the player bar. */}
        <div className="relative grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-4 p-5 sm:flex sm:flex-row sm:items-end sm:gap-6 sm:p-8">
          <div className="relative aspect-square w-[5.5rem] overflow-hidden rounded-2xl bg-[var(--art-bg)] shadow-2xl sm:w-56 sm:rounded-3xl md:w-64">
            <StationArtwork
              src={station.favicon}
              alt={displayName}
              sizes="(min-width: 640px) 256px, 88px"
              className="object-cover"
              priority
            />
          </div>

          <div className="contents sm:block sm:min-w-0 sm:flex-1 sm:space-y-4">
            <div className="min-w-0">
              <p className="mb-1 text-xs uppercase tracking-[0.2em] text-[var(--warm)] sm:mb-2">
                Live station
              </p>
              <h1 className="font-display text-2xl font-semibold tracking-tight break-words text-brand-gradient sm:text-4xl">
                {facts?.heading ?? displayName}
              </h1>
            </div>

            <div className="col-span-2 flex flex-wrap items-center gap-3 text-sm text-[var(--muted)] max-sm:order-2">
              {station.country && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[var(--accent-bright)]" />
                  <span>{locationLabel}</span>
                </div>
              )}

              {station.bitrate > 0 && (
                <div className="flex items-center gap-1.5">
                  <Signal className="h-4 w-4 text-[var(--warm)]" />
                  <span>{formatStreamCost(station.bitrate)}</span>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <Headphones className="h-4 w-4 text-[var(--accent-bright)]" />
                <span>{station.clickcount.toLocaleString("en-IN")} plays</span>
              </div>
            </div>

            {tags.length > 0 ? (
              <div className="col-span-2 flex flex-wrap gap-2 max-sm:order-2">
                {tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/?q=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-[var(--border)] bg-ink/[0.04] px-2.5 py-1 text-xs text-[var(--muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            ) : null}

            <div className="col-span-2 max-sm:order-1">
              <StationPlayControls
                station={station}
                queue={[station, ...relatedStations]}
                openInNewTab={opensInNewTab}
              />
              {facts?.onAirNote ? (
                <p className="mt-3 text-sm font-medium text-[var(--text)]">
                  {facts.onAirNote}
                </p>
              ) : null}
            </div>
            {opensInNewTab ? (
              <p className="col-span-2 max-w-xl rounded-2xl max-sm:order-3 border border-[var(--warm)]/30 bg-[var(--warm-soft)] px-4 py-3 text-sm text-[var(--text)]">
                This station only streams over a plain http link, which
                browsers block inside secure sites like this one, so it opens
                in a new tab.
                {playableAlternative ? (
                  <>
                    {" "}Or listen to a similar station that plays here:
                    <span className="mt-3 block">
                      <PlayStationButton
                        station={playableAlternative}
                        queue={[playableAlternative, ...relatedStations]}
                        place="http_only_alternative"
                      />
                    </span>
                  </>
                ) : null}
              </p>
            ) : null}
            <div className="col-span-2 max-sm:order-3">
              <ShareButtons title={displayName} url={stationUrl} />
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          About {displayName}
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          {buildStationAbout(station).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <dl className="mt-6 grid gap-4 border-t border-[var(--border)] pt-6 sm:grid-cols-2">
          {facts?.details.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs uppercase tracking-wide text-[var(--muted)]">
                {label}
              </dt>
              <dd className="mt-1 text-sm text-[var(--text)]">{value}</dd>
            </div>
          ))}
          <div>
            <dt className="text-xs uppercase tracking-wide text-[var(--muted)]">
              Language
            </dt>
            <dd className="mt-1 text-sm text-[var(--text)]">
              {getStationLanguage(station)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[var(--muted)]">
              Location
            </dt>
            <dd className="mt-1 text-sm text-[var(--text)]">{locationLabel}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[var(--muted)]">
              Audio quality
            </dt>
            <dd className="mt-1 text-sm text-[var(--text)]">
              {station.bitrate > 0
                ? `${station.bitrate} kbps stream · uses ${formatDataPerHour(station.bitrate)} of data`
                : "Variable bitrate"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[var(--muted)]">
              Tags
            </dt>
            <dd className="mt-1 text-sm text-[var(--text)]">
              {tags.length > 0 ? tags.join(" · ") : "Tamil radio"}
            </dd>
          </div>
        </dl>
        {browseLinks.length > 0 || station.homepage ? (
          <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border)] pt-6">
            {browseLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full border border-[var(--border)] bg-ink/[0.04] px-3 py-1.5 text-xs text-[var(--muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              >
                {link.label}
              </Link>
            ))}
            {/^https?:\/\//.test(station.homepage) ? (
              <a
                href={station.homepage}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-ink/[0.04] px-3 py-1.5 text-xs text-[var(--muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              >
                Station website
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>
        ) : null}
      </section>

      {station.url_resolved || station.url ? (
        <section
          id="stream-link"
          className="scroll-mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            {displayName} stream URL
          </h2>
          <p className="mt-2 mb-4 text-sm text-[var(--muted)]">
            The direct link to the live stream. Paste it into VLC, a car or
            smart-speaker app, or any player that accepts a stream address.
            Want every station at once?{" "}
            <Link
              href="/tamil-fm-radio-stream-links"
              className="text-[var(--accent-bright)] underline underline-offset-2"
            >
              See all Tamil FM stream links
            </Link>
            .
          </p>
          <StreamLink station={station} />
        </section>
      ) : null}

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
          Frequently asked questions
        </h2>
        <dl className="mt-4 space-y-4">
          {faqs.map((faq) => (
            <div key={faq.question}>
              <dt className="text-sm font-medium text-[var(--text)]">
                {faq.question}
              </dt>
              <dd className="mt-1 text-sm text-[var(--muted)]">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      {relatedStations.length > 0 ? (
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Related stations</h2>
            <p className="text-sm text-[var(--muted)]">
              More Tamil radio stations you might enjoy.
            </p>
          </div>
          <StationGrid stations={relatedStations} queue={relatedStations} />
        </section>
      ) : null}
    </div>
  );
}
