import { describe, expect, it } from "vitest";
import { hear, hearPassengers, mergePassengers, type Catalogue, type Heard } from "@/lib/agent/demo/hear";
import { detectStyle, say } from "@/lib/agent/language";
import { toSpeech } from "@/lib/agent/pronounce";
import { CITIES, slug } from "@/scripts/data/cities";
import { MOVIES } from "@/scripts/data/movies";

const CATALOGUE: Catalogue = {
  cities: CITIES.map(({ id, name, nameTa, state, aliases }) => ({ id, name, nameTa, state, aliases })),
  places: CITIES.flatMap((city) => city.places.map(([name, , , ...aliases]) => ({ id: `${city.id}-${slug(name)}`, cityId: city.id, name, aliases }))),
  movies: MOVIES.map((movie) => ({ ...movie, posterPath: "" })),
};
/** Friday 1 January 2027, 10:00 am in India. */
const NOW = new Date("2027-01-01T10:00:00+05:30");
const heard = (text: string) => hear(text, CATALOGUE, NOW);

describe("the three sentences from the brief", () => {
  it("understands the bus request", () => {
    expect(heard("Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu")).toMatchObject({
      kind: "bus", from: "chennai", to: "madurai", date: "2027-01-02", slot: "night", seatType: "sleeper", count: 2,
    } satisfies Partial<Heard>);
  });
  it("understands the film request", () => {
    expect(heard("Innaiku evening Coimbatore la oru padam, moonu ticket, middle row")).toMatchObject({
      kind: "movie", city: "coimbatore", date: "2027-01-01", slot: "evening", count: 3, area: "middle",
    } satisfies Partial<Heard>);
  });
  it("understands the bike request", () => {
    expect(heard("Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?")).toMatchObject({
      kind: "ride", pickup: "chennai-t-nagar", drop: "chennai-guindy", count: null,
    } satisfies Partial<Heard>);
  });
});

describe("names and nicknames", () => {
  it.each([
    ["Madras to Kovai", "chennai", "coimbatore"],
    ["bus from Bangalore to Trichy", "bengaluru", "tiruchirappalli"],
    ["to Madurai from Chennai", "chennai", "madurai"],
    ["Maduraikku Chennaila irundhu", "chennai", "madurai"],
    ["சென்னையில இருந்து மதுரைக்கு", "chennai", "madurai"],
    ["கோவையிலிருந்து சென்னைக்கு பஸ்", "coimbatore", "chennai"],
    ["கோயம்புத்தூர்ல இருந்து சேலத்துக்கு", "coimbatore", "salem"],
    ["திருச்சிலேர்ந்து மதுரைக்கு", "tiruchirappalli", "madurai"],
  ])("%s", (text, from, to) => {
    expect(heard(text)).toMatchObject(to ? { from, to } : { from });
  });
  it("keeps both bike places in one city", () => {
    expect(heard("bike from Anna Nagar to KK Nagar")).toMatchObject({ pickup: "madurai-anna-nagar-madurai", drop: "madurai-kk-nagar" });
    expect(heard("bike from Anna Nagar to Guindy")).toMatchObject({ pickup: "chennai-anna-nagar", drop: "chennai-guindy" });
  });
  it("does not mistake the film Kadaisi Bus for a bus", () => {
    expect(heard("Kadaisi Bus padam in Chennai tomorrow")).toMatchObject({ kind: "movie", movieId: "kadaisi-bus" });
  });
});

describe("dates, in India", () => {
  it.each([
    ["today", "2027-01-01"], ["innaiku night", "2027-01-01"], ["tonight", "2027-01-01"], ["naalaikku", "2027-01-02"], ["நாளைக்கு", "2027-01-02"],
    ["naalaanaikku", "2027-01-03"], ["day after tomorrow", "2027-01-03"], ["sunday", "2027-01-03"], ["ஞாயிற்றுக்கிழமை", "2027-01-03"],
    ["friday", "2027-01-01"], ["next friday", "2027-01-08"], ["jan 9", "2027-01-09"], ["9th january", "2027-01-09"], ["the 12th", "2027-01-12"],
  ])("%s", (text, date) => expect(heard(text).date).toBe(date));
  it("hears no date in ordinary words", () => {
    for (const text of ["second one", "moonu ticket", "money", "the 1st one"]) expect(heard(text).date).toBeNull();
  });
  it("uses the Indian day just after midnight, when UTC is still on the day before", () => {
    expect(hear("today", CATALOGUE, new Date("2027-01-04T19:00:00Z")).date).toBe("2027-01-05");
  });
});

describe("other details", () => {
  it("counts tickets only next to a ticket word", () => {
    expect(heard("2 per").count).toBe(2);
    expect(heard("ரெண்டு டிக்கெட்").count).toBe(2);
    expect(heard("two sleepers to Madurai")).toMatchObject({ count: 2, seatType: "sleeper" });
    expect(heard("oru sleeper bus venum").count).toBeNull();
    expect(heard("oru padam").count).toBeNull();
    expect(heard("moonu").bareNumber).toBe(3);
  });
  it("hears price, AC, seats, options and clock times", () => {
    expect(heard("cheap ah venum")).toMatchObject({ isCheapest: true });
    expect(heard("non AC bus")).toMatchObject({ isAc: false });
    expect(heard("seats L4 and U12").seatNos).toEqual(["L4", "U12"]);
    expect(heard("rendavadhu option").optionIndex).toBe(1);
    expect(heard("the 9:30 pm one").time).toBe(21 * 60 + 30);
  });
  it("notices secrets", () => expect(heard("my OTP is 1234").mentionsSecret).toBe(true));
});

describe("passengers", () => {
  const priya = { name: "Priya", age: "24", gender: "female" };
  const arun = { name: "Arun Kumar", age: "26", gender: "male" };
  it.each([
    "Priya 24 female, Arun Kumar 26 male", "Priya, 24, female and Arun Kumar, 26, male",
    "Priya female 24 Arun Kumar male 26", "name is priya age 24 ponnu, arun kumar vayasu 26 paiyan",
  ])("%s", (text) => expect(hearPassengers(text).map((p) => ({ ...p, name: p.name.replace("kumar", "Kumar") }))).toEqual([priya, arun]));
  it("reads Tamil script", () => expect(hearPassengers("பிரியா 24 பெண்")).toEqual([{ name: "பிரியா", age: "24", gender: "female" }]));
  it("fills gaps in order and keeps what was known", () => {
    const known = [priya, { name: "Raj", age: "", gender: "" as const }] as Parameters<typeof mergePassengers>[0];
    expect(mergePassengers(known, hearPassengers("32 male"), 2)).toEqual([priya, { name: "Raj", age: "32", gender: "male" }]);
  });
});

describe("speaking", () => {
  const phrase = { en: "Total ₹1,140 at 9:35 pm.", tanglish: "Mothham ₹1,140.", ta: "மொத்தம் ₹1,140, 9:35 pm." };
  it("keeps the traveller's style through a short answer", () => {
    expect(detectStyle("ok", ["Naalaiku bus venum"])).toBe("tanglish");
    expect(detectStyle("நாளைக்கு")).toBe("ta");
    expect(detectStyle("I want a bus to Madurai")).toBe("en");
  });
  it("speaks Tamil to people who write Tamil or Tanglish, with English in reserve", () => {
    expect(say(phrase, "tanglish")).toEqual({ displayText: "Mothham ₹1,140.", speechText: "மொத்தம் ஆயிரத்தி நூத்தி நாற்பது ரூபாய், ராத்திரி ஒம்பது மணி முப்பத்தி அஞ்சு நிமிஷம்.", speechLanguage: "ta-IN", englishText: "Total 1140 rupees at 9:35 PM." });
    expect(say(phrase, "en")).toEqual({ displayText: "Total ₹1,140 at 9:35 pm.", speechText: "Total 1140 rupees at 9:35 PM.", speechLanguage: "en-IN", englishText: "Total 1140 rupees at 9:35 PM." });
  });
  it("reads amounts as words", () => expect(toSpeech("₹2,184", "en-IN")).toBe("2184 rupees"));
});
