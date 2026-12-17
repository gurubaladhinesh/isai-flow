import type { NextConfig } from "next";

// No `images.remotePatterns`: allowing every host let anyone resize any
// image through this site's Vercel quota. Remote station logos are rendered
// with `unoptimized` instead (see StationArtwork).
const nextConfig: NextConfig = {};

export default nextConfig;
