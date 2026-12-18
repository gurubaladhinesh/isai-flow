import Link from "next/link";
import { Radio, Search } from "lucide-react";
import type { Station } from "@/src/lib/station";
import { StationGrid } from "@/src/components/StationGrid";
import { searchTermFor } from "@/src/lib/similar-stations";

/**
 * Shown for a station link whose station has left the directory, so a
 * visitor from an old search result or share still finds something to play.
 */
export function RemovedStation({
  name,
  suggestions,
}: {
  name: string;
  suggestions: Station[];
}) {
  return (
    <div className="flex h-full flex-1 flex-col gap-6">
      <header className="rounded-3xl border border-[var(--border)] bg-[rgba(18,26,23,0.55)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-deep)]/40">
            <Radio className="h-6 w-6 text-[var(--accent-bright)]" />
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--warm)]">
            Station no longer listed
          </p>
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-brand-gradient sm:text-4xl">
          {name} isn&apos;t available any more
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          This station has been removed from the radio directory, usually
          because its stream stopped working. It may come back under a new
          link. Search for it, or try one of the stations below.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={`/?q=${encodeURIComponent(searchTermFor(name))}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#04110e] transition hover:bg-[var(--accent-bright)]"
          >
            <Search className="h-4 w-4" />
            Search for “{searchTermFor(name)}”
          </Link>
          <Link
            href="/#all-stations"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-white/5 px-5 py-2.5 text-sm font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
          >
            Browse all stations
          </Link>
        </div>
      </header>

      {suggestions.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">
            Stations you might like instead
          </h2>
          <StationGrid stations={suggestions} queue={suggestions} />
        </section>
      ) : null}
    </div>
  );
}
