import Link from "next/link";
import type { Station } from "@/src/lib/station";
import { Breadcrumb } from "@/src/components/Breadcrumb";
import { StationGrid } from "@/src/components/StationGrid";
import { buildBreadcrumbJsonLd } from "@/src/lib/seo";

interface CategoryPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  breadcrumbLabel: string;
  stations: Station[];
  /** Shown when `stations` is empty, so the page is never a dead end. */
  fallbackStations: Station[];
  related: Array<{ href: string; label: string }>;
}

export function CategoryPage({
  eyebrow,
  title,
  intro,
  breadcrumbLabel,
  stations,
  fallbackStations,
  related,
}: CategoryPageProps) {
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Stations", href: "/#all-stations" },
    { label: breadcrumbLabel },
  ];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);
  const isEmpty = stations.length === 0;

  return (
    <div className="flex h-full flex-1 flex-col gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Breadcrumb items={breadcrumbItems} />

      <header className="rounded-3xl border border-[var(--border)] bg-[rgba(255,255,255,0.75)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--warm)]">
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-brand-gradient sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
          {intro}
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">
          {isEmpty
            ? "No live stations here right now"
            : `${stations.length} station${stations.length === 1 ? "" : "s"}`}
        </h2>
        {isEmpty ? (
          <p className="text-sm text-[var(--muted)]">
            Radio Browser has no working stations for this right now. Here are
            the most played Tamil stations instead.
          </p>
        ) : null}
        <StationGrid
          stations={isEmpty ? fallbackStations : stations}
          priorityCount={6}
        />
      </section>

      {related.length > 0 ? (
        <nav aria-label="Browse more" className="flex flex-wrap gap-2">
          {related.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full border border-[var(--border)] bg-ink/[0.04] px-3 py-1.5 text-xs text-[var(--muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
