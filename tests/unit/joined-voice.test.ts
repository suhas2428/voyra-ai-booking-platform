import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as phrases from "@/lib/agent/demo/phrases";
import type { Phrase } from "@/lib/agent/language";
import { chooseStyle } from "@/lib/agent/language";
import { toSpeech } from "@/lib/agent/pronounce";
import { bookedPhrase, bookingReadBack, cancellationReadBack, cancelledPhrase } from "@/lib/agent/read-back";
import type { BookingSummary } from "@/lib/domain/types";
import parts from "@/lib/voice/parts.json";
import { joinAll, joinMost, libraryOf, sameWords, SEE_NAME, SEE_SCREEN } from "@/lib/voice/joined";
import { CITIES, OPERATORS } from "@/scripts/data/cities";
import { MOVIES, THEATRES } from "@/scripts/data/movies";
import { ALL_PARTS } from "@/scripts/tamil-parts";

/** As if every part were recorded, each under its own words, so the joined words can be read back. */
const spoken = (phrase: Phrase) => toSpeech(phrase.ta, "ta-IN");
const all = libraryOf(Object.fromEntries(ALL_PARTS.map((text) => [text, sameWords(text)])));
const said = (phrase: Phrase, from = all) => joinAll(spoken(phrase), from)?.map((part) => part.name).join(" ") ?? null;
const expectWhole = (phrase: Phrase, from = all) => expect(said(phrase, from)).toBe(sameWords(spoken(phrase)));

const summary = (values: Record<string, unknown>) => ({
  kind: "bus", title: "Chennai to Madurai", subtitle: "Nila Travels, AC Sleeper", startsAt: "2027-01-03T18:05:00Z", whatsapp: "+919876543210", totalInr: 822, bookedBy: "",
  seats: [{ seatNo: "1B", passenger: null }], from: { label: "Chennai", detail: "Koyambedu, Gate", time: "" }, to: { label: "Madurai", detail: "", time: "" }, ...values,
}) as unknown as BookingSummary;
const afterName = (text: string) => text.replace(/பேரு [^.]*\. ?/, "");

it("has a recording of every part", () => {
  const list: Record<string, string> = parts;
  // After changing a sentence, a city or a film, run "npm run voice:parts".
  expect(ALL_PARTS.filter((text) => !existsSync(`public/voice/${list[text]}.mp3`))).toEqual([]);
});

describe("Tamil sentences joined from recordings", () => {
  it("can say every price, time and bus in an offer", () => {
    const times = Array.from({ length: 288 }, (_, i) => `${Math.floor(i / 12) % 12 || 12}:${String((i % 12) * 5).padStart(2, "0")} ${i < 144 ? "am" : "pm"}`);
    times.forEach((time, i) => {
      const option = (n: number) => ({ label: OPERATORS[(i + n) % OPERATORS.length]![1], time, fareInr: 90 + ((i + n * 97) * 13) % 4800 });
      expectWhole(phrases.offerBuses([option(0), option(1)], (["cheapest", "top-rated", "fastest", "balanced"] as const)[i % 4]!), all);
    });
  });
  it("can read back a booking between any two cities on any day", () => {
    CITIES.forEach((from, i) => CITIES.forEach((to, j) => {
      if (from === to) return;
      const startsAt = new Date(Date.UTC(2027, i, 1 + ((i * 7 + j * 3) % 28), 3 + j, j * 5)).toISOString();
      const trip = summary({ title: `${from.name} to ${to.name}`, startsAt, totalInr: 300 + i * 431 + j * 17, from: { label: from.name, detail: `${from.stops[0]![0]}, x`, time: "" } });
      const text = afterName(spoken(bookingReadBack(trip)));
      expect(joinAll(text, all)?.map((part) => part.name).join(" ")).toBe(sameWords(text));
    }));
  });
  it("can hold seats, ask for every passenger, book and cancel", () => {
    expectWhole(phrases.seatsHeld(["1A", "12B"], 1644), all);
    expectWhole(phrases.seatsHeld(["L4", "U11"], 2210), all);
    for (const fields of [["name", "age", "gender"], ["name", "age"], ["age", "gender"], ["name", "gender"], ["age"], ["gender"]] as const) expectWhole(phrases.askPassenger(2, 3, "", fields), all);
    expectWhole(bookedPhrase("VYRHQ75WE"));
    expectWhole(cancelledPhrase("VYRA2Z9KM", 739));
    expect(joinAll(afterName(spoken(cancellationReadBack(summary({}), "VYRHQ75WE", 739))), all)).not.toBeNull();
  });
  it("can offer films and rides, and read them back", () => {
    MOVIES.forEach((movie, i) => expectWhole(phrases.offerShows([{ label: `${movie.title}, ${THEATRES[i % THEATRES.length]!.name}`, time: "6:30 pm", fareInr: 190 }])));
    for (const isCheapest of [true, false]) for (const isFastest of [true, false]) expectWhole(phrases.offerRide({ name: "Namma Yatri", fareInr: 87, waitMin: 1, travelMin: 23, isCheapest, isFastest }));
    for (const city of CITIES) {
      const ride = summary({ kind: "ride", title: `${city.places[0]![0]} to ${city.places[1]![0]}`, subtitle: "Demo bike ride at Ola rates", seats: [], isFareEstimated: true });
      expect(joinAll(afterName(spoken(bookingReadBack(ride))), all)).not.toBeNull();
    }
  });
  it("never leaves out a word in silence", () => {
    const hint = sameWords(SEE_SCREEN);
    const most = (text: string) => joinMost(text, all).map((part) => part.name);
    expect(joinAll("பேரு கவிதா.", all)).toBeNull();
    expect(most("மொத்தம் எண்ணூறு ரூபாய். பேரு கவிதா. புக் பண்ணட்டுமா?").join(" ")).toBe(`மொத்தம் எண்ணூறு ரூபாய் ${sameWords(SEE_NAME)} புக் பண்ணட்டுமா`);
    expect(most("கவிதா வயசு என்ன?")).toEqual(["வயசு என்ன"]);
    expect(most("இது வேற விஷயம். இன்னொரு விஷயம்.")).toEqual([hint]);
  });
});

it("always answers in Tamil when தமிழ் was chosen", () => {
  expect(chooseStyle("I want the first one please", [], "ta-IN")).toBe("ta");
  expect(chooseStyle("naalaiku venum", [], "ta-IN")).toBe("tanglish");
  expect(chooseStyle("I want the first one please", [], "en-IN")).toBe("en");
});
