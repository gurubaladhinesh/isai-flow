import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllTamilStations, type Station } from "@/src/lib/radio-api";
import { CategoryPage } from "@/src/components/CategoryPage";
import {
  LOCATIONS,
  filterByLocation,
  getLocation,
  getLocationSeoTitle,
  listStationNames,
} from "@/src/lib/categories";
import { SITE_NAME, SITE_URL } from "@/src/lib/site";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadCatalogue(): Promise<Station[]> {
  return getAllTamilStations().catch((error: unknown) => {
    console.error("Failed to load stations for location page", error);
    return [];
  });
}

export async function generateStaticParams() {
  return LOCATIONS.map((location) => ({ slug: location.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const location = getLocation(slug);

  if (!location) {
    return { title: `Location Not Found | ${SITE_NAME}` };
  }

  const catalogue = await loadCatalogue();
  const matches = filterByLocation(catalogue, location);
  const count = matches.length;
  const title = `${getLocationSeoTitle(location)} | ${SITE_NAME}`;
  const description = count > 0
    ? `Listen live to ${count} Tamil FM and internet radio stations from ${location.label}, including ${listStationNames(matches)}. Free in your browser, no app needed.`
    : `Live Tamil FM and internet radio stations from ${location.label}, free in your browser on ${SITE_NAME}.`;
  const url = `${SITE_URL}/location/${location.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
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

export default async function LocationPage({ params }: PageProps) {
  const { slug } = await params;
  const location = getLocation(slug);

  if (!location) {
    notFound();
  }

  const catalogue = await loadCatalogue();
  const stations = filterByLocation(catalogue, location);

  return (
    <CategoryPage
      eyebrow="Location"
      title={`Tamil FM Radio Stations in ${location.label}`}
      intro={`Discover Tamil radio stations broadcasting from ${location.label}. Listen to local FM channels, film music and devotional streams for free on ${SITE_NAME}.`}
      breadcrumbLabel={location.label}
      stations={stations}
      fallbackStations={catalogue.slice(0, 12)}
      related={LOCATIONS.filter(
        (item) =>
          item.slug !== location.slug &&
          filterByLocation(catalogue, item).length > 0,
      ).map((item) => ({ href: `/location/${item.slug}`, label: item.label }))}
    />
  );
}
