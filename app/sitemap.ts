import type { MetadataRoute } from "next";
import {
  SAVED_STATIONS,
  getAllTamilStations,
  type Station,
} from "@/src/lib/radio-api";
import { savedToStation } from "@/src/lib/saved-stations";
import { getStationUrl } from "@/src/lib/slug";
import { getAllBlogSlugs } from "@/src/lib/blog";
import {
  GENRES,
  LOCATIONS,
  filterByGenre,
  filterByLocation,
} from "@/src/lib/categories";
import { SITE_URL } from "@/src/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let stations: Station[] = [];
  try {
    stations = await getAllTamilStations();
  } catch (error) {
    console.error("Failed to load stations for sitemap", error);
  }

  // Without data we cannot tell which pages are empty, so list them all.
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

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      changeFrequency: "daily",
      priority: 1,
    },
    ...genres.map((genre) => ({
      url: `${SITE_URL}/genre/${genre.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...locations.map((location) => ({
      url: `${SITE_URL}/location/${location.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    {
      url: `${SITE_URL}/tamil-fm-radio-stream-links`,
      changeFrequency: "daily" as const,
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/about`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/blog`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    },
    ...getAllBlogSlugs().map((slug) => ({
      url: `${SITE_URL}/blog/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  // Radio Browser being down must not empty the sitemap.
  const listed =
    stations.length > 0 ? stations : SAVED_STATIONS.map(savedToStation);
  const stationUrls = listed.map((station) => ({
    url: `${SITE_URL}${getStationUrl(station)}`,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  return [...staticPages, ...stationUrls];
}
