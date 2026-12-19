import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllTamilStations, type Station } from "@/src/lib/radio-api";
import { CategoryPage } from "@/src/components/CategoryPage";
import {
  GENRES,
  filterByGenre,
  getGenre,
  listStationNames,
} from "@/src/lib/categories";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadCatalogue(): Promise<Station[]> {
  return getAllTamilStations().catch((error: unknown) => {
    console.error("Failed to load stations for genre page", error);
    return [];
  });
}

export async function generateStaticParams() {
  return GENRES.map((genre) => ({ slug: genre.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const genre = getGenre(slug);

  if (!genre) {
    return { title: `Genre Not Found | ${SITE_NAME}` };
  }

  const catalogue = await loadCatalogue();
  const matches = filterByGenre(catalogue, genre);
  const count = matches.length;
  const title = `${genre.seoTitle} | ${SITE_NAME}`;
  const description = count > 0
    ? `Listen live to ${count} stations, including ${listStationNames(matches)}. Free in your browser, no app needed. ${genre.description}`
    : `${genre.description} Free in your browser, no app needed.`;
  const url = `${SITE_URL}/genre/${genre.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    // An empty page should not be indexed; it comes back once stations do.
    ...(catalogue.length > 0 && count === 0
      ? { robots: { index: false, follow: true } }
      : {}),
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

export default async function GenrePage({ params }: PageProps) {
  const { slug } = await params;
  const genre = getGenre(slug);

  if (!genre) {
    notFound();
  }

  const catalogue = await loadCatalogue();
  const stations = filterByGenre(catalogue, genre);

  return (
    <CategoryPage
      eyebrow="Genre"
      title={`${genre.label} Tamil Radio`}
      intro={`${genre.description} Press play on any station and keep listening while you browse ${SITE_NAME}.`}
      breadcrumbLabel={genre.label}
      stations={stations}
      fallbackStations={catalogue.slice(0, 12)}
      related={GENRES.filter(
        (item) =>
          item.slug !== genre.slug && filterByGenre(catalogue, item).length > 0,
      ).map((item) => ({ href: `/genre/${item.slug}`, label: item.label }))}
    />
  );
}
