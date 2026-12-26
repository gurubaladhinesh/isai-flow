import { Suspense } from "react";
import { getAllTamilStations } from "@/src/lib/radio-api";
import { StationsPageClient } from "@/src/components/StationsPageClient";
import { RightNow } from "@/src/components/RightNow";
import { StationDirectory } from "@/src/components/StationDirectory";

export const revalidate = 3600; // Revalidate every hour

export default async function HomePage() {
  // The whole Tamil catalogue is ~200 stations (~40 KB), so it ships with the
  // page: search and filters run instantly on the device.
  const stations = await getAllTamilStations().catch((error: unknown) => {
    console.error("Failed to load stations", error);
    return [];
  });

  return (
    // Phones: spacing here and in RightNow is tight so that the genre chips
    // show above the player without scrolling (390 x 664 with browser bars).
    <div className="flex h-full flex-1 flex-col gap-4 sm:gap-8">
      <RightNow stations={stations} />

      <section className="flex-1 pb-6">
        <h2 className="sr-only">Available Tamil Radio Stations</h2>
        {/* The interactive directory reads the URL (?q=), so it renders in the
            browser. Until then — and for search engines reading the HTML —
            the same list is shown, below a gap where the search box goes. */}
        <Suspense
          fallback={
            <div className="pt-40">
              <StationDirectory stations={stations} />
            </div>
          }
        >
          <StationsPageClient stations={stations} />
        </Suspense>
      </section>
    </div>
  );
}
