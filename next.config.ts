import type { NextConfig } from "next";

// No `images.remotePatterns`: allowing every host let anyone resize any
// image through this site's Vercel quota. Remote station logos are rendered
// with `unoptimized` instead (see StationArtwork).
const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Browsers should always pick up a new service worker straight away.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
