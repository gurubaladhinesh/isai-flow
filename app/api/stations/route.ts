import { NextResponse } from "next/server";
import { getTamilStations } from "@/src/lib/radio-api";
import { ALL_TAMIL_STATIONS_LIMIT } from "@/src/lib/tamil-stations";

// Kept for older open tabs that still page through stations.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);
  const parsedLimit = Number(searchParams.get("limit")) || 48;
  const limit = Math.min(Math.max(parsedLimit, 1), ALL_TAMIL_STATIONS_LIMIT);

  try {
    const stations = await getTamilStations({ offset, limit });
    return NextResponse.json(
      { stations },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (error) {
    console.error("Failed to fetch stations page", error);
    return NextResponse.json(
      { error: "Failed to load stations" },
      { status: 500 },
    );
  }
}
