import { NextResponse } from "next/server";
import { getAllTamilStations } from "@/src/lib/radio-api";
import { stationMatchesQuery } from "@/src/lib/station-search";

export const maxDuration = 15;

// The home page searches on the device now; this stays for older open tabs.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (!query) {
    return NextResponse.json({ stations: [] });
  }

  try {
    const stations = await getAllTamilStations();
    const matches = stations.filter((station) =>
      stationMatchesQuery(station, query),
    );

    return NextResponse.json(
      { stations: matches },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
        },
      },
    );
  } catch (error) {
    console.error("Failed to search stations", error);
    return NextResponse.json(
      { error: "Failed to search stations" },
      { status: 500 },
    );
  }
}
