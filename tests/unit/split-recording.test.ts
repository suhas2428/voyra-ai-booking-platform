import { describe, expect, it } from "vitest";
import { SAMPLE_RATE, splitAtPauses } from "@/scripts/split-recording";

/** Builds a recording from [loud or quiet, milliseconds]. */
const recording = (...parts: ["sound" | "pause", number][]) => Int16Array.from(parts.flatMap(([kind, ms]) =>
  Array.from({ length: (SAMPLE_RATE * ms) / 1000 }, (_, i) => (kind === "sound" ? Math.round(Math.sin(i / 8) * 8000) : 0))));

describe("cutting one recording into sentences", () => {
  it("cuts at the long pauses, not at a comma", () => {
    const pieces = splitAtPauses(recording(["pause", 200], ["sound", 400], ["pause", 300], ["sound", 400], ["pause", 900], ["sound", 900], ["pause", 300]), ["one two, three", "four five six"]);
    expect(pieces?.map((piece) => Math.round(piece.length / SAMPLE_RATE * 10) / 10)).toEqual([1.2, 1]);
  });
  it("refuses when the pauses are too alike, or a sentence is missing", () => {
    expect(splitAtPauses(recording(["sound", 400], ["pause", 500], ["sound", 400], ["pause", 520], ["sound", 400]), ["one two", "three"])).toBeNull();
    expect(splitAtPauses(recording(["sound", 900]), ["one", "two"])).toBeNull();
  });
});
