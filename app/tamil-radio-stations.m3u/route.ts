import { getAllTamilStations } from "@/src/lib/radio-api";
import { buildM3uPlaylist } from "@/src/lib/playlist";

export const revalidate = 3600;

export async function GET() {
  const stations = await getAllTamilStations();
  return new Response(buildM3uPlaylist(stations), {
    headers: {
      "Content-Type": "audio/x-mpegurl; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tamil-radio-stations.m3u"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
