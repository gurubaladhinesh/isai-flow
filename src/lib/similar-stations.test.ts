import { describe, expect, it } from "vitest";
import { findRelistedStation } from "@/src/lib/similar-stations";
import { makeStation } from "@/src/test/stations";

describe("findRelistedStation", () => {
  const pirai = makeStation({ name: "SLBC Pirai FM" });
  const cir = makeStation({ name: "SLBC CIR" });
  const acir = makeStation({ name: "MIX 92.5 (Pachuca) - Grupo ACIR" });
  const jn = makeStation({ name: "JN FM TAMIL", clickcount: 5 });
  const jnClassic = makeStation({ name: "JN FM TAMIL CLASSIC", clickcount: 50 });
  const sooriyan = makeStation({ name: "Sooriyan Fm Sri Lanka" });
  const sooriyanJoined = makeStation({ name: "sooriyanfm" });

  it("finds a station relisted under the same name", () => {
    expect(findRelistedStation("slbc cir", [acir, cir])).toBe(cir);
  });

  it("prefers the exact name over longer ones", () => {
    expect(findRelistedStation("jn fm tamil", [jnClassic, jn])).toBe(jn);
  });

  it("accepts a single longer name that has every word", () => {
    expect(findRelistedStation("pirai fm", [pirai, cir])).toBe(pirai);
    expect(
      findRelistedStation("sooriyan fm", [sooriyan, sooriyanJoined]),
    ).toBe(sooriyan);
  });

  it("gives up when the match is unclear", () => {
    const a = makeStation({ name: "Aural Melodics" });
    const b = makeStation({ name: "Aural Moon" });
    expect(findRelistedStation("aural radio", [a, b])).toBeNull();
    expect(findRelistedStation("tamil fm radio", [jn])).toBeNull();
    expect(findRelistedStation("air tiruchirapalli", [pirai])).toBeNull();
  });

  it("never matches the removed station itself", () => {
    expect(findRelistedStation("slbc cir", [cir], cir.stationuuid)).toBeNull();
  });
});
