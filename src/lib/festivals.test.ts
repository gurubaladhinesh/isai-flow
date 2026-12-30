import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "@/src/data/stations.json";
import { GENRES } from "@/src/lib/categories";
import {
  FESTIVALS,
  getFestival,
  getFestivalShareUrl,
  pickFestivalStations,
} from "@/src/lib/festivals";
import { makeStation } from "@/src/test/stations";

const pongal = FESTIVALS.find((festival) => festival.id === "pongal")!;

/** WCAG relative luminance of "#rrggbb". */
function getLuminance(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

describe("FESTIVALS", () => {
  it("has valid dates and different IDs", () => {
    for (const [from, to] of FESTIVALS.flatMap(({ dates }) => dates)) {
      expect(from).toMatch(/^(\d{4}-)?\d\d-\d\d$/);
      expect(to).toHaveLength(from.length);
      expect(from <= to).toBe(true);
    }
    const ids = FESTIVALS.map((festival) => festival.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only uses stations and genres that exist", () => {
    const slugs = data.map((line) => line.slug);
    const genres = GENRES.map((genre) => genre.slug);
    for (const festival of FESTIVALS) {
      expect(slugs).toEqual(expect.arrayContaining(festival.stations));
      expect(genres).toEqual(expect.arrayContaining(festival.genres));
    }
  });

  it.each(FESTIVALS)("$id has its drawing and readable colours", (festival) => {
    expect(existsSync(`public/festivals/${festival.art}.svg`)).toBe(true);
    const [dark, light] = [festival.background, festival.foreground]
      .map(getLuminance)
      .sort((a, b) => a - b);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThan(7);
  });
});

describe("getFestival", () => {
  it.each([
    ["2027-01-01", "new-year"],
    ["2027-01-05", undefined],
    ["2027-01-06", "rahman-60"],
    ["2027-01-07", undefined],
    ["2027-01-13", undefined],
    ["2027-01-14", "pongal"],
    ["2027-01-17", "pongal"],
    ["2027-01-18", undefined],
    ["2028-01-06", "rahman"],
    ["2028-01-15", "pongal"],
    ["2035-01-06", "rahman"],
    ["2035-01-14", "pongal"],
    ["2028-01-08", "vaikunta-ekadasi"],
    ["2028-12-27", "vaikunta-ekadasi"],
    ["2027-01-21", undefined],
    ["2027-01-22", "thaipusam"],
    ["2027-01-25", "thyagaraja"],
    ["2027-01-26", "republic-day"],
    ["2028-01-26", "republic-day"],
    ["2027-02-13", "radio-day"],
    ["2027-02-14", "valentines-day"],
    ["2027-03-06", "shivaratri"],
    ["2027-03-08", "womens-day"],
    ["2027-03-10", "ramzan"],
    ["2027-03-22", "panguni-uthiram"],
    ["2027-03-26", "good-friday"],
    ["2027-03-28", "easter"],
    ["2027-04-14", "tamil-new-year"],
    ["2027-04-15", "rama-navami"],
    ["2027-05-01", "may-day"],
    ["2027-05-09", "mothers-day"],
    ["2027-05-17", "bakrid"],
    ["2027-05-20", "vaikasi-visakam"],
    ["2027-06-02", "ilaiyaraaja"],
    ["2027-06-24", "kannadasan-100"],
    ["2028-06-24", undefined],
    ["2027-08-01", "friendship-day"],
    ["2027-08-03", "aadi-perukku"],
    ["2027-08-15", "independence-day"],
    ["2027-08-25", "krishna-jayanthi"],
    ["2027-09-04", "vinayagar-chaturthi"],
    ["2027-09-05", "teachers-day"],
    ["2027-09-30", "navaratri"],
    ["2027-10-02", "gandhi-jayanti"],
    ["2027-10-07", "navaratri"],
    ["2027-10-09", "ayudha-pooja"],
    ["2027-10-28", "deepavali"],
    ["2028-10-28", undefined],
    ["2027-11-14", "childrens-day"],
    ["2027-12-11", "karthigai-deepam"],
    ["2027-12-16", undefined],
    ["2027-12-25", "christmas"],
  ])("on %s is %s", (day, id) => {
    expect(getFestival(day, "morning")?.id).toBe(id);
  });

  it.each([
    ["2026-12-15", undefined],
    ["2026-12-16", "margazhi"],
    ["2026-12-25", "christmas"],
    ["2026-12-31", "margazhi"],
    ["2027-01-01", "new-year"],
    ["2027-01-02", "margazhi"],
    ["2027-01-06", "rahman-60"],
    ["2027-01-13", "margazhi"],
    ["2027-01-14", "pongal"],
    ["2028-01-08", "vaikunta-ekadasi"],
  ])("at dawn on %s is %s", (day, id) => {
    expect(getFestival(day, "dawn")?.id).toBe(id);
  });
});

describe("pickFestivalStations", () => {
  const hello = makeStation({ name: "Hello FM", slug: "hello-fm" });
  const mirchi = makeStation({ name: "Mirchi", slug: "radio-mirchi-chennai" });
  const retro = makeStation({ name: "80s Tamil", slug: "retro" });
  const covai = makeStation({ name: "Covai FM", slug: "covai-fm" });

  it("puts the festival's stations first, in its order, then its genres", () => {
    const picks = pickFestivalStations([retro, covai, hello, mirchi], pongal);
    expect(picks).toEqual([mirchi, hello, covai, retro]);
  });

  it("keeps to the limit and to stations the app may suggest", () => {
    const url = "http://stream.example/live";
    const blocked = { ...mirchi, url, url_resolved: url };
    expect(pickFestivalStations([covai, hello, blocked], pongal, 1)).toEqual([
      hello,
    ]);
  });
});

describe("pickFestivalStations for hand-picked stations", () => {
  it("allows one that isn't marked as Tamil, but only from the list", () => {
    const margazhi = FESTIVALS.find(({ id }) => id === "margazhi")!;
    const blank = { language: "", tags: "" };
    const raagam = makeStation({ ...blank, name: "AIR Raagam", slug: "air-raagam" });
    const other = makeStation({ ...blank, name: "Raagam", slug: "other-raagam" });
    expect(pickFestivalStations([other, raagam], margazhi)).toEqual([raagam]);
  });
});

describe("getFestivalShareUrl", () => {
  it("sends the greeting and a tagged link", () => {
    const text = new URL(getFestivalShareUrl(pongal)).searchParams.get("text");
    expect(text).toContain("இனிய பொங்கல்");
    expect(text).toContain("https://www.isaiflow.in/?utm_source=whatsapp");
    expect(text).toContain("utm_campaign=pongal");
  });
});
