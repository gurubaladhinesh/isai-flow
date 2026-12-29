import { describe, expect, it } from "vitest";
import data from "@/src/data/stations.json";
import {
  applySavedStations,
  savedToStation,
  updateSavedStations,
  type SavedStation,
} from "@/src/lib/saved-stations";
import { makeStation } from "@/src/test/stations";

const hello: SavedStation = {
  slug: "hello-fm",
  name: "Hello FM 106.4",
  ids: ["a", "b"],
  stream: "https://stream.example/hello",
  country: "India",
  state: "",
};

function listing(stationuuid: string, name: string, url = hello.stream) {
  return makeStation({ stationuuid, name, url, url_resolved: url });
}

describe("src/data/stations.json", () => {
  it("has one valid line per URL and ID", () => {
    const lines: SavedStation[] = data;
    const slugs = lines.flatMap((line) => [
      line.slug,
      ...(line.oldSlugs ?? []),
    ]);
    const ids = data.flatMap((line) => line.ids);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const line of data) {
      expect(line.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(line.name).not.toBe("");
      expect(line.ids.length).toBeGreaterThan(0);
      expect(line.stream).toMatch(/^https?:\/\//);
    }
  });

  it("has no two lines for the same stream", () => {
    // Without the protocol, playlist name or extension, which can differ.
    const streams = data.map((line) =>
      line.stream
        .replace(/^https?:\/\//, "")
        .replace(/\/\w+\.m3u8$/, "")
        .replace(/(zeno\.fm\/\w+)\.aac$/, "$1"),
    );
    const repeats = streams.filter((s, index) => streams.indexOf(s) !== index);
    expect(repeats).toEqual([]);
  });
});

describe("applySavedStations", () => {
  it("keeps the URL and name when a station is renamed", () => {
    const [station] = applySavedStations([listing("a", "New Name")], [hello]);
    expect(station).toMatchObject({ slug: "hello-fm", name: "Hello FM 106.4" });
  });

  it("keeps the URL when a station comes back under a new ID", () => {
    const [station] = applySavedStations(
      [listing("new", "hello fm 106.4")],
      [hello],
    );
    expect(station).toMatchObject({ stationuuid: "new", slug: "hello-fm" });
  });

  it("shows a station listed twice once, preferring the first ID", () => {
    const stations = applySavedStations(
      [listing("b", "Hello"), listing("a", "Hello")],
      [hello],
    );
    expect(stations.map((station) => station.stationuuid)).toEqual(["a"]);
  });

  it("shows a combined station's saved place, whichever listing is used", () => {
    const [station] = applySavedStations(
      [{ ...listing("b", "Hello"), country: "Sri Lanka", state: "Colombo" }],
      [hello],
    );
    expect(station).toMatchObject({ country: "India", state: "Colombo" });
  });

  it("plays a saved https stream when the listing has only http", () => {
    const http = "http://other.example/hello";
    const [safer] = applySavedStations([listing("a", "Hello", http)], [hello]);
    expect(safer).toMatchObject({ url_resolved: hello.stream, url: http });

    const moved = "https://other.example/hello";
    const [listed] = applySavedStations([listing("a", "Hello", moved)], [hello]);
    expect(listed.url_resolved).toBe(moved);
  });

  it("shows the bitrate of the stream it plays", () => {
    const line = { ...hello, bitrate: 320 };
    const http = { ...listing("a", "Hello", "http://other.example/"), bitrate: 128 };
    const https = { ...listing("a", "Hello"), bitrate: 128 };
    expect(applySavedStations([http], [line])[0].bitrate).toBe(320);
    expect(applySavedStations([http], [hello])[0].bitrate).toBe(128);
    expect(applySavedStations([https], [line])[0].bitrate).toBe(128);
  });

  it("never gives a new station the URL of a combined duplicate", () => {
    const [station] = applySavedStations(
      [listing("11111111-x", "Puthu FM")],
      [{ ...hello, oldSlugs: ["puthu-fm"] }],
    );
    expect(station.slug).toBe("puthu-fm-11111111");
  });

  it("gives new stations their own URLs, whatever the order", () => {
    const one = listing("11111111-x", "Hello FM");
    const two = listing("22222222-x", "Puthu FM");
    const three = listing("33333333-x", "Puthu FM 91.5");
    const slugs = (stations: ReturnType<typeof listing>[]) =>
      Object.fromEntries(
        applySavedStations(stations, [hello]).map((station) => [
          station.stationuuid,
          station.slug,
        ]),
      );
    const expected = {
      a: "hello-fm",
      "11111111-x": "hello-fm-11111111",
      "22222222-x": "puthu-fm",
      "33333333-x": "puthu-fm-33333333",
    };
    const saved = listing("a", "Hello FM 106.4");
    expect(slugs([saved, one, two, three])).toEqual(expected);
    expect(slugs([three, two, one, saved])).toEqual(expected);
  });
});

describe("savedToStation", () => {
  it("can be played", () => {
    expect(savedToStation(hello)).toMatchObject({
      stationuuid: "a",
      slug: "hello-fm",
      url_resolved: hello.stream,
    });
  });
});

describe("updateSavedStations", () => {
  it("changes nothing when Radio Browser only renamed or dropped a station", () => {
    expect(updateSavedStations([listing("a", "Other")], [hello]).stations).toEqual([hello]);
    expect(updateSavedStations([], [hello]).stations).toEqual([hello]);
  });

  it("puts a new ID first and keeps the old ones for older links", () => {
    const { stations } = updateSavedStations(
      [listing("new", hello.name, "https://stream.example/moved")],
      [hello],
    );
    expect(stations).toEqual([
      { ...hello, ids: ["new", "a", "b"], stream: "https://stream.example/moved" },
    ]);
  });

  it("keeps a saved https stream when the listing has only http", () => {
    const { stations, notes } = updateSavedStations(
      [listing("a", hello.name, "http://other.example/hello")],
      [hello],
    );
    expect(stations).toEqual([hello]);
    expect(notes).toEqual([expect.stringContaining("https stream kept")]);
  });

  it("adds new stations and points out likely duplicates", () => {
    const { stations, notes } = updateSavedStations(
      [listing("a", hello.name), listing("c", "Ahaa FM")],
      [hello],
    );
    expect(stations.map((line) => line.slug)).toEqual(["ahaa-fm", "hello-fm"]);
    expect(notes).toEqual([
      expect.stringContaining("may be the same station as hello-fm"),
    ]);
  });
});
