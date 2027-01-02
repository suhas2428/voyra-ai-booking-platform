import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ASK } from "@/lib/agent/demo/phrases";
import { say, type Reply } from "@/lib/agent/language";
import type { CloudVoice } from "@/lib/voice/cloud-voice";
import { createSpeaker } from "@/lib/voice/speaker";

/** Which voice answers, and in which language. */
const device: { text: string; lang: string }[] = [];
let voices: { name: string; lang: string }[] = [];
beforeEach(() => {
  device.length = 0;
  voices = [{ name: "English", lang: "en-IN" }];
  vi.stubGlobal("SpeechSynthesisUtterance", class { lang = ""; voice = null; onend: (() => void) | null = null; constructor(readonly text: string) {} });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => voices, cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {},
    speak: (next: { text: string; lang: string; onend: () => void }) => { device.push({ text: next.text, lang: next.lang }); next.onend(); },
  });
});
afterEach(() => vi.unstubAllGlobals());

const cloud = (canSpeak: boolean, canPlay = true) => ({
  prepare: () => {}, cancel: () => {},
  speak: vi.fn<CloudVoice["speak"]>(async () => canSpeak), speakParts: vi.fn<CloudVoice["speakParts"]>(async (parts) => canPlay && parts.length > 0),
});
const question = say(ASK.to, "ta");
const withName: Reply = { ...question, speechText: "பேரு கவிதா. புக் பண்ணட்டுமா?", englishText: "Name Kavitha. Shall I book it?" };

it("prefers Google's voice", async () => {
  const natural = cloud(true);
  await createSpeaker(natural).speak(question);
  expect(natural.speakParts).not.toHaveBeenCalled();
});

it("joins recordings when Google cannot speak, and then keeps that voice", async () => {
  const natural = cloud(false);
  const speaker = createSpeaker(natural);
  await speaker.speak(question);
  await speaker.speak(question);
  expect(natural.speak).toHaveBeenCalledTimes(1);
  expect(natural.speakParts).toHaveBeenCalledTimes(2);
  expect(device).toEqual([]);
});

it("never reads a Tamil answer in English while recordings can be played", async () => {
  const natural = cloud(false);
  await createSpeaker(natural).speak(withName);
  expect(natural.speakParts.mock.calls[0]![0].length).toBeGreaterThan(1);
  expect(device).toEqual([]);
});

it("lets a Tamil voice of the device say a name that was never recorded", async () => {
  voices.push({ name: "Tamil", lang: "ta-IN" });
  await createSpeaker(cloud(false)).speak(withName);
  expect(device).toEqual([{ text: withName.speechText, lang: "ta-IN" }]);
});

it("uses English only when the browser plays no recordings at all", async () => {
  await createSpeaker(cloud(false, false)).speak(withName);
  expect(device).toEqual([{ text: withName.englishText, lang: "en-IN" }]);
});
