import { describe, expect, it } from "vitest";
import { getGenreQueue, getPrimaryGenre } from "@/src/lib/categories";
import { makeStation } from "@/src/test/stations";

describe("getGenreQueue", () => {
  const bakthi = makeStation({ name: "Tamil Bakthi" });
  const retro = makeStation({ name: "80s Tamil Hits" });
  const amman = makeStation({ name: "Amman Bakthi" });
  const plain = makeStation({ name: "Vanakkam" });

  it("keeps the stations of the same genre, in order", () => {
    expect(getGenreQueue(amman, [bakthi, retro, plain, amman])).toEqual([
      bakthi,
      amman,
    ]);
  });

  it("includes the station itself when the list doesn't", () => {
    expect(getGenreQueue(amman, [bakthi, retro])).toEqual([amman, bakthi]);
  });

  it("is null without a genre, or with nothing to move on to", () => {
    expect(getGenreQueue(plain, [plain, bakthi])).toBeNull();
    expect(getGenreQueue(retro, [retro, bakthi])).toBeNull();
  });
});

describe("getPrimaryGenre", () => {
  it("takes AIR Raagam for Carnatic, but not Raaga FM", () => {
    const genreOf = (name: string) => getPrimaryGenre(makeStation({ name }))?.slug;
    expect(genreOf("AIR Raagam")).toBe("carnatic");
    expect(genreOf("Raaga FM")).toBe("fm");
  });
});
