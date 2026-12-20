import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isLowDataOn,
  readLowDataState,
  saveLowDataChoice,
  subscribeLowData,
} from "@/src/lib/data-saver";

function setSaveData(value: boolean | undefined) {
  Object.defineProperty(navigator, "connection", {
    configurable: true,
    value:
      value === undefined
        ? undefined
        : Object.assign(new EventTarget(), { saveData: value }),
  });
}

afterEach(() => {
  window.localStorage.clear();
  setSaveData(undefined);
});

describe("readLowDataState", () => {
  it("is off with no choice and no Data Saver", () => {
    expect(readLowDataState()).toBe("");
    expect(isLowDataOn(readLowDataState())).toBe(false);
  });

  it("turns on when the browser's Data Saver is on", () => {
    setSaveData(true);
    expect(readLowDataState()).toBe("saver");
    expect(isLowDataOn(readLowDataState())).toBe(true);
  });

  it("lets the listener's choice win over Data Saver", () => {
    setSaveData(true);
    saveLowDataChoice(false);
    expect(readLowDataState()).toBe("off");
    saveLowDataChoice(true);
    expect(readLowDataState()).toBe("on");
  });
});

describe("subscribeLowData", () => {
  it("hears choices made in this tab", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeLowData(onChange);
    saveLowDataChoice(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    unsubscribe();
    saveLowDataChoice(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
