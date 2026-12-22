import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/src/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${SITE_NAME} – Tamil Internet Radio`,
    short_name: SITE_NAME,
    description:
      "Listen to live Tamil FM stations, film hits, devotional and Carnatic music online.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f9f8",
    theme_color: "#f7f9f8",
    categories: ["music", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/favicon.svg?v=2", sizes: "any", type: "image/svg+xml" },
    ],
    lang: "en",
  };
}
