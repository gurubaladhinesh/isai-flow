import { describe, expect, it } from "vitest";
import { EXTRA_STATION_IDS, findTamilStations } from "@/src/lib/tamil-stations";

const [raagaId] = EXTRA_STATION_IDS;
const listing = (stationuuid: string, name: string, language: string) => ({
  stationuuid,
  name,
  language,
  url: `https://stream.example/${stationuuid}`,
});

/** Radio Browser with one Tamil station, and `byId` for requests by ID. */
function radioBrowser(byId: () => Response) {
  return async (path: string) =>
    path.includes("/byuuid")
      ? byId()
      : Response.json([listing("a", "Hello FM", "tamil")]);
}

describe("findTamilStations", () => {
  it("adds the stations the searches miss, whatever their language", async () => {
    const stations = await findTamilStations(
      radioBrowser(() => Response.json([listing(raagaId, "Raaga", "malay")])),
    );
    expect(stations.map((station) => station.name).sort()).toEqual([
      "Hello FM",
      "Raaga",
    ]);
  });

  it("keeps the rest when those can't be fetched", async () => {
    const stations = await findTamilStations(
      radioBrowser(() => new Response(null, { status: 500 })),
    );
    expect(stations.map((station) => station.name)).toEqual(["Hello FM"]);
  });
});
