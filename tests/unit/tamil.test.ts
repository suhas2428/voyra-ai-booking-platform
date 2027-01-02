import { describe, expect, it } from "vitest";
import { isRepeatRequest, readAnswer } from "@/lib/agent/confirmation";
import { hear, hearPassengers, type Catalogue, type Heard } from "@/lib/agent/demo/hear";
import { errorPhrase } from "@/lib/agent/error-phrases";
import { hideSpokenPhone, toSpeech } from "@/lib/agent/pronounce";
import { inPlace, tamilName, toPlace } from "@/lib/agent/tamil/names";
import { numberInTamil, withDigits } from "@/lib/agent/tamil/numbers";
import { CITIES, slug } from "@/scripts/data/cities";
import { MOVIES } from "@/scripts/data/movies";

const CATALOGUE: Catalogue = {
  cities: CITIES.map(({ id, name, nameTa, state, aliases }) => ({ id, name, nameTa, state, aliases })),
  places: CITIES.flatMap((city) => city.places.map(([name, , , ...aliases]) => ({ id: `${city.id}-${slug(name)}`, cityId: city.id, name, aliases }))),
  movies: MOVIES.map((movie) => ({ ...movie, posterPath: "" })),
};
/** Saturday 2 January 2027, 11:30 am in India. */
const NOW = new Date("2027-01-02T11:30:00+05:30");
const heard = (text: string) => hear(text, CATALOGUE, NOW);
const LATIN = /[a-z]/i;

describe("understanding everyday Tamil", () => {
  it.each<[string, Partial<Heard>]>([
    ["எனக்கு கோயம்புத்தூர் போகணும்", { kind: "bus", from: null, to: "coimbatore" }],
    ["சென்னையிலிருந்து", { kind: "bus", from: "chennai" }],
    ["நாளைக்கு காலையில சேலத்துக்கு பஸ் வேணும்", { kind: "bus", to: "salem", date: "2027-01-03", slot: "morning" }],
    ["திருச்சியில இருந்து சென்னைக்கு ஏசி பஸ் மூணு சீட்", { from: "tiruchirappalli", to: "chennai", isAc: true, count: 3 }],
    ["சென்னைல இருந்து கோவைக்கு நாளன்னிக்கு நைட் பஸ்", { from: "chennai", to: "coimbatore", date: "2027-01-04", slot: "night" }],
    ["ஜனவரி அஞ்சாம் தேதி சென்னை மதுரை பஸ்", { from: "chennai", to: "madurai", date: "2027-01-05" }],
    ["வெள்ளிக்கிழமை சாயந்தரம் மதுரைக்கு போகணும்", { to: "madurai", date: "2027-01-08", slot: "evening" }],
    ["ராத்திரி ஒன்பதரை மணிக்கு மேல", { slot: "night", time: 21 * 60 + 30 }],
    ["சென்னையில படம் பாக்கணும் இன்னைக்கு நைட்டு", { kind: "movie", city: "chennai", date: "2027-01-02", slot: "night" }],
    ["நீலத் தெரு படம் ரெண்டு டிக்கெட்", { kind: "movie", movieId: "neela-theru", count: 2 }],
    ["கிண்டிக்கு பைக்", { kind: "ride", pickup: null, drop: "chennai-guindy" }],
    ["எனக்கு மட்டும்", { count: 1 }], ["ரெண்டாவது ஆப்ஷன்", { optionIndex: 1 }], ["கடைசி ஆப்ஷன்", { optionIndex: -1 }],
    ["டெல்லிக்கு போகணும்", { kind: "bus", to: null, isElsewhere: true }], ["சென்னையில இருந்து டெல்லிக்கு பஸ்", { from: "chennai", isElsewhere: true }],
    ["நாளைக்கு எனக்கு நாலு பேருக்கு பஸ்", { kind: "bus", count: 4, isElsewhere: false }],
    ["ஹலோ கேக்குதா", { smallTalk: "hearing" }], ["நன்றி", { smallTalk: "thanks" }],
  ])("%s", (text, expected) => expect(heard(text)).toMatchObject(expected));

  it.each<[string, Partial<Heard>]>([
    ["ஊபர் வேண்டாம் ஓலா புக் பண்ணு", { rideApp: "ola" }], ["not uber, book ola", { rideApp: "ola" }],
    ["பஸ் வேண்டாம் படம் பாக்கலாம்", { kind: "movie" }], ["ஜன்னல் சீட் வேண்டாம்", { area: null }], ["ஏசி வேண்டாம்", { isAc: false }],
  ])("does not offer what was refused: %s", (text, expected) => expect(heard(text)).toMatchObject(expected));

  it.each([
    ["என் பேரு கவிதா வயசு முப்பது பொம்பள", [["கவிதா", "30", "female"]]],
    ["ரமேஷ் முப்பத்தி அஞ்சு ஆண், சீதா இருபத்தி எட்டு பெண்", [["ரமேஷ்", "35", "male"], ["சீதா", "28", "female"]]],
    ["கார்த்திக் 22 ஆம்பள அடுத்தவர் திவ்யா 21 பொண்ணு", [["கார்த்திக்", "22", "male"], ["திவ்யா", "21", "female"]]],
    ["என் அம்மா லட்சுமி 52 பெண்", [["லட்சுமி", "52", "female"]]],
    ["முருகன் அவருக்கு 45 வயசு ஆகுது ஆண்", [["முருகன்", "45", "male"]]],
    ["நாற்பத்தி ஐந்து", [["", "45", ""]]],
  ])("passengers: %s", (text, people) => {
    expect(hearPassengers(text)).toEqual(people.map(([name, age, gender]) => ({ name, age, gender })));
  });

  it.each(["சரிங்க", "ஆமாங்க", "சரி பண்ணிடுங்க", "ஆமாங்க புக் பண்ணுங்க", "புக் பண்ணிடுங்க", "பண்ணுங்க", "கரெக்ட்"])("takes %j as yes", (text) => expect(readAnswer(text, "book")).toBe("yes"));
  it.each(["வேண்டாங்க", "இல்லைங்க", "பண்ணாதீங்க"])("takes %j as no", (text) => expect(readAnswer(text, "book")).toBe("no"));
  it.each(["சரி ஆனா தேதி மாத்துங்க", "சரி வேண்டாம்", "புக் பண்ணலாமா வேண்டாமா"])("never books on %j", (text) => expect(readAnswer(text, "book")).not.toBe("yes"));
  it.each(["திரும்ப சொல்லுங்க", "மறுபடியும் சொல்லுங்க", "என்ன சொன்னீங்க?", "Say that again", "repeat please"])("hears a request to repeat: %s", (text) => expect(isRepeatRequest(text)).toBe(true));
  it("reads spoken numbers", () => expect(withDigits("வயசு இருபத்தி நாலு")).toBe("வயசு 24"));
});

describe("speaking Tamil", () => {
  it("has a Tamil name for every city, place and film", () => {
    const names = [...CITIES.flatMap((city) => [city.name, ...city.places.map(([name]) => name)]), ...MOVIES.map((movie) => movie.title)];
    expect(names.filter((name) => LATIN.test(tamilName(name)))).toEqual([]);
  });
  it("uses the endings that people use", () => {
    expect([toPlace("Chennai"), toPlace("Salem"), inPlace("Madurai"), inPlace("Salem")]).toEqual(["சென்னைக்கு", "சேலத்துக்கு", "மதுரையில", "சேலத்துல"]);
  });
  it.each([[0, "பூஜ்ஜியம்"], [24, "இருபத்தி நாலு"], [790, "எழுநூத்தி தொண்ணூறு"], [1140, "ஆயிரத்தி நூத்தி நாற்பது"], [2184, "ரெண்டாயிரத்தி நூத்தி எண்பத்தி நாலு"]])("says %i", (number, words) => {
    expect(numberInTamil(number)).toBe(words);
  });
  it("leaves no English letters or digits in a sentence", () => {
    const spoken = toSpeech("Pournami Sleepers, Sun, 3 Jan, 2:30 pm, சீட் U11. VYRBE2NCN. PDF ₹790-ல இருந்து +91 98765 43210", "ta-IN");
    expect(spoken).not.toMatch(/[a-z\d]/i);
    expect(spoken).toContain("மதியம் ரெண்டரை மணி");
  });
  it("hides most of a phone number from the online voice", () => {
    for (const language of ["ta-IN", "en-IN"] as const) {
      const hidden = hideSpokenPhone(toSpeech("WhatsApp +91 98765 43210", language), language);
      expect(hidden).not.toContain(language === "ta-IN" ? "ஒம்பது" : "9 8 7");
    }
    expect(hideSpokenPhone("call 9876543210", "en-IN")).toBe("call ending in 3 2 1 0");
  });
});

describe("errors", () => {
  it("keeps the facts in Tamil", () => {
    expect(errorPhrase({ code: "SEATS_TAKEN", message: "Seat F6 is already taken. Choose another seat." }).ta).toContain("F6");
    expect(errorPhrase({ code: "UNKNOWN", message: "Something went wrong." }).ta).not.toMatch(LATIN);
  });
});
