import { describe, expect, it } from "vitest";
import {
  createShortSlug,
  extractStationId,
  extractStationSlugName,
  getStationUrl,
} from "@/src/lib/slug";

const ID = "577b5acc-a005-4d7b-8f15-62d729878dc3";

describe("createShortSlug", () => {
  it.each([
    ["Hello FM 106.4", "hello-fm"],
    ["Radio Mirchi 98.3 Chennai", "radio-mirchi-chennai"],
    ["Yuwave Tamil Radio Online", "yuwave-tamil-radio"],
    ["சங்கு நாதம் - Sangu Naatham", "sangu-naatham"],
    ["80s-tamil-hits", "80s-tamil-hits"],
    ["Live FM", "live-fm"],
    ["OLI 968", "oli-968"],
    ["தமிழ் வானொலி", ""],
  ])("%s → %s", (name, slug) => {
    expect(createShortSlug(name)).toBe(slug);
  });
});

describe("station URLs", () => {
  it("uses the short name when there is one, else the ID", () => {
    const station = { stationuuid: ID, name: "Hello FM 106.4" };
    expect(getStationUrl({ ...station, slug: "hello-fm" })).toBe(
      "/station/hello-fm",
    );
    expect(getStationUrl(station)).toBe(`/station/${ID}-hello-fm-1064`);
  });

  it("reads the ID and name from older URLs only", () => {
    expect(extractStationId(`${ID}-hello-fm-1064`)).toBe(ID);
    expect(extractStationSlugName(`${ID}-hello-fm-1064`)).toBe("hello fm 1064");
    expect(extractStationId("hello-fm")).toBeNull();
    expect(extractStationSlugName("hello-fm")).toBe("");
  });
});
