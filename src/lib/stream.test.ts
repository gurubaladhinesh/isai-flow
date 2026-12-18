import { describe, expect, it } from "vitest";
import {
  getStreamCandidates,
  isHlsStream,
  isInsecureOnly,
} from "@/src/lib/stream";
import { makeStation } from "@/src/test/stations";

describe("getStreamCandidates", () => {
  it("tries the resolved URL first, then the original", () => {
    const station = makeStation({
      url_resolved: "https://a.example/live",
      url: "https://b.example/playlist.pls",
    });
    expect(getStreamCandidates(station)).toEqual([
      "https://a.example/live",
      "https://b.example/playlist.pls",
    ]);
  });

  it("drops duplicates and blank URLs", () => {
    const station = makeStation({
      url_resolved: "https://a.example/live",
      url: "  https://a.example/live  ",
    });
    expect(getStreamCandidates(station)).toEqual(["https://a.example/live"]);
    expect(
      getStreamCandidates(makeStation({ url_resolved: "", url: "" })),
    ).toEqual([]);
  });

  it("upgrades plain http to https on a secure page", () => {
    const station = makeStation({
      url_resolved: "http://a.example/live",
      url: "http://a.example/live",
    });
    expect(getStreamCandidates(station, true)).toEqual([
      "https://a.example/live",
    ]);
  });

  it("keeps the http link as a fallback on an http page", () => {
    const station = makeStation({
      url_resolved: "HTTP://a.example/live",
      url: "",
    });
    expect(getStreamCandidates(station, false)).toEqual([
      "https://a.example/live",
      "HTTP://a.example/live",
    ]);
  });
});

describe("isHlsStream", () => {
  it("detects .m3u8 links, with or without a query string", () => {
    const station = makeStation();
    expect(isHlsStream("https://a.example/live.m3u8", station)).toBe(true);
    expect(isHlsStream("https://a.example/live.M3U8?token=1", station)).toBe(
      true,
    );
    expect(isHlsStream("https://a.example/live.mp3", station)).toBe(false);
    expect(isHlsStream("https://a.example/m3u8-guide.mp3", station)).toBe(
      false,
    );
  });

  it("trusts Radio Browser's hls flag", () => {
    expect(
      isHlsStream("https://a.example/live", makeStation({ hls: 1 })),
    ).toBe(true);
  });
});

describe("isInsecureOnly", () => {
  it("is true only when every link is plain http", () => {
    expect(
      isInsecureOnly(
        makeStation({ url: "http://a.example", url_resolved: "http://b.example" }),
      ),
    ).toBe(true);
    expect(
      isInsecureOnly(
        makeStation({ url: "http://a.example", url_resolved: "https://b.example" }),
      ),
    ).toBe(false);
    expect(isInsecureOnly(makeStation({ url: "", url_resolved: "" }))).toBe(
      false,
    );
  });
});
