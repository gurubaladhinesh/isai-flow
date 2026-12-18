import Link from "next/link";
import { getAllTamilStations, type Station } from "@/src/lib/radio-api";
import {
  GENRES,
  LOCATIONS,
  filterByGenre,
  filterByLocation,
} from "@/src/lib/categories";
import { SITE_NAME } from "@/src/lib/site";

export async function Footer() {
  const stations: Station[] = await getAllTamilStations().catch(() => []);
  // Only link to pages that have stations (all of them if data is missing).
  const genres =
    stations.length > 0
      ? GENRES.filter((genre) => filterByGenre(stations, genre).length > 0)
      : GENRES;
  const locations =
    stations.length > 0
      ? LOCATIONS.filter(
          (location) => filterByLocation(stations, location).length > 0,
        )
      : LOCATIONS;

  return (
    <footer className="mt-4 border-t border-[var(--border)] pt-6 text-sm text-[var(--muted)]">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            About {SITE_NAME}
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed">
            {SITE_NAME} is a free Tamil internet radio player. Stream live FM
            stations, film hits, devotional and Carnatic music from India,
            Sri Lanka, Singapore, Canada and beyond.
          </p>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Browse by genre
          </h2>
          <ul className="mt-2 space-y-1.5">
            {genres.map((genre) => (
              <li key={genre.slug}>
                <Link
                  href={`/genre/${genre.slug}`}
                  className="transition hover:text-[var(--accent-bright)]"
                >
                  {genre.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Guides
          </h2>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link
                href="/blog"
                className="transition hover:text-[var(--accent-bright)]"
              >
                Tamil radio guides
              </Link>
            </li>
            <li>
              <Link
                href="/tamil-fm-radio-stream-links"
                className="transition hover:text-[var(--accent-bright)]"
              >
                Tamil FM stream links (M3U)
              </Link>
            </li>
            <li>
              <Link
                href="/blog/best-tamil-fm-radio-stations-online"
                className="transition hover:text-[var(--accent-bright)]"
              >
                Best Tamil FM stations
              </Link>
            </li>
            <li>
              <Link
                href="/blog/listen-tamil-radio-from-abroad"
                className="transition hover:text-[var(--accent-bright)]"
              >
                Listen from abroad
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Browse by location
          </h2>
          <ul className="mt-2 space-y-1.5">
            {locations.map((location) => (
              <li key={location.slug}>
                <Link
                  href={`/location/${location.slug}`}
                  className="transition hover:text-[var(--accent-bright)]"
                >
                  {location.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs">
        <p>© {new Date().getFullYear()} {SITE_NAME}. Free Tamil radio streaming.</p>
        <a
          href="https://github.com/gurubaladhinesh/isai-flow"
          target="_blank"
          rel="noreferrer"
          className="transition hover:text-[var(--warm)]"
        >
          Open source on GitHub
        </a>
      </div>
    </footer>
  );
}
