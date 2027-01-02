import { describe, expect, it } from "vitest";
import { toSpeech } from "@/lib/agent/pronounce";
import { formatPhone, isMidNumber, normalisePhone, takePhone } from "@/lib/domain/phone";

const PHONE = "+919876543210";

describe("typed WhatsApp numbers", () => {
  it.each(["9876543210", "98765 43210", "09876543210", "919876543210", "+91 98765-43210", "0091 9876543210"])("reads %j", (typed) => {
    expect(normalisePhone(typed)).toBe(PHONE);
  });
  it("accepts other countries only with a plus", () => {
    expect(normalisePhone("+44 7911 123456")).toBe("+447911123456");
    expect(normalisePhone("447911123456")).toBeNull();
  });
  it.each(["", "98765", "1234567890", "98765432101", "+91 12345 67890", "call me", "98765x43210"])("refuses %j", (typed) => {
    expect(normalisePhone(typed)).toBeNull();
  });
  it("is shown in groups and spoken digit by digit", () => {
    expect(formatPhone(PHONE)).toBe("+91 98765 43210");
    expect(toSpeech("WhatsApp +91 98765 43210. ₹570", "en-IN")).toBe("WhatsApp 9 8 7 6 5, 4 3 2 1 0. 570 rupees");
  });
});

describe("a number that is still being said", () => {
  it.each(["98765", "my number is 98765 43", "ஒன்பது எட்டு ஏழு ஆறு ஐந்து", "nine eight seven six"])("waits after %j", (words) => expect(isMidNumber(words)).toBe(true));
  it.each(["98765 43210", "Priya 24 female", "age 24", "two tickets", "9:30", "சரி"])("does not wait after %j", (words) => expect(isMidNumber(words)).toBe(false));
});

describe("numbers inside a sentence", () => {
  it.each([
    ["98765 43210", ""],
    ["my number is 9876543210 thanks", "my number is thanks"],
    ["Priya 24 female, Arun 26 male 98765 43210", "Priya 24 female, Arun 26 male"],
    ["Priya 24 9876543210", "Priya 24"],
    ["+91 98765 43210, two tickets", ", two tickets"],
    ["9 8 7 6 5 4 3 2 1 0", ""],
    ["nine eight seven six five four three two one zero", ""],
    ["ஒன்பது எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஒன்று பூஜ்யம்", ""],
  ])("finds it in %j", (message, rest) => {
    expect(takePhone(message)).toEqual({ phone: PHONE, rest, isUnclear: false });
  });
  it("understands double and triple", () => {
    expect(takePhone("double nine 8 triple seven 6 5 4 3").phone).toBe("+919987776543");
  });
  it.each(["98765 4321", "9 8 7 6 5 4 3 2 1 0 5", "9876543210 or 9123456780"])("asks again for %j", (message) => {
    expect(takePhone(message)).toMatchObject({ phone: null, isUnclear: true });
  });
  it.each(["Priya 24 female, Arun 26 male", "bus on 2027-01-03 at 9 30", "under 1000 rupees", "one two three", "U10 U11"])("leaves %j alone", (message) => {
    expect(takePhone(message)).toEqual({ phone: null, rest: message, isUnclear: false });
  });
  it("hides numbers from the AI", () => {
    expect(takePhone("send to 98765 43210 and 98765 432", "[phone number]").rest).toBe("send to [phone number] and [phone number]");
  });
});
