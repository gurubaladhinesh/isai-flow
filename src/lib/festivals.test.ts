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

describe("FESTIVALS", () => {
  it("has valid dates and different IDs", () => {
    for (const { from, to } of FESTIVALS) {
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
});

describe("getFestival", () => {
  it.each([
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
    ["2028-02-14", undefined],
  ])("on %s is %s", (day, id) => {
    expect(getFestival(day)?.id).toBe(id);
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

describe("getFestivalShareUrl", () => {
  it("sends the greeting and a tagged link", () => {
    const text = new URL(getFestivalShareUrl(pongal)).searchParams.get("text");
    expect(text).toContain("இனிய பொங்கல்");
    expect(text).toContain("https://www.isaiflow.in/?utm_source=whatsapp");
    expect(text).toContain("utm_campaign=pongal");
  });
});
