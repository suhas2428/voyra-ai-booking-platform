import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK } from "@/lib/agent/demo/phrases";
import { FIXED_PHRASES } from "@/lib/agent/fixed-phrases";
import { say } from "@/lib/agent/language";
import { createCloudVoice, createSampleReader } from "@/lib/voice/cloud-voice";
import { chooseVoice } from "@/lib/voice/device-voice";
import recordings from "@/lib/voice/recordings.json";

it("has a recording of every fixed sentence, in both languages", () => {
  const spoken = FIXED_PHRASES.flatMap((phrase) => [say(phrase, "ta"), say(phrase, "en")]);
  const list: Record<string, Record<string, string>> = recordings;
  // After changing a fixed sentence, run "npm run voice:record".
  expect(spoken.filter((reply) => !existsSync(`public/voice/${list[reply.speechLanguage]![reply.speechText]}.mp3`)).map((reply) => reply.speechText)).toEqual([]);
});

describe("choosing a voice of the device", () => {
  const voices = [
    { name: "eSpeak Tamil", lang: "ta" }, { name: "Microsoft Valluvar", lang: "ta-IN" }, { name: "Microsoft Pallavi Online (Natural)", lang: "ta-IN" },
    { name: "Google US English", lang: "en-US" }, { name: "Rishi", lang: "en_IN" }, { name: "Microsoft Neerja Online (Natural)", lang: "en-IN" },
  ];
  it("prefers a natural voice with the right accent", () => {
    expect(chooseVoice(voices, "ta-IN")?.name).toContain("Pallavi");
    expect(chooseVoice(voices, "en-IN")?.name).toContain("Neerja");
    expect(chooseVoice(voices.slice(0, 5), "en-IN")?.name).toBe("Rishi");
  });
  it("says when there is no Tamil voice", () => expect(chooseVoice(voices.slice(3), "ta-IN")).toBeNull());
});

it("joins a sample that arrives in two pieces", () => {
  const read = createSampleReader();
  expect([...read(new Uint8Array([0, 64, 0]))]).toEqual([0.5]);
  expect([...read(new Uint8Array([192]))]).toEqual([-0.5]);
});

describe("the online voice", () => {
  const played: number[] = [];
  class FakeSource {
    buffer: { duration: number } | null = null;
    onended: (() => void) | null = null;
    connect() {}
    start(at: number) { played.push(at); queueMicrotask(() => this.onended?.()); }
    stop() {}
  }
  class FakeAudio {
    state = "running"; currentTime = 0; destination = {};
    resume = async () => {};
    createBuffer = (_: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel: () => {} });
    decodeAudioData = async () => this.createBuffer(1, 2_400, 24_000);
    createBufferSource = () => new FakeSource();
  }
  const answer = vi.fn<typeof fetch>();
  beforeEach(() => {
    played.length = 0;
    vi.stubGlobal("AudioContext", FakeAudio);
    vi.stubGlobal("fetch", answer.mockReset());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("plays an answer, and remembers it for the next time", async () => {
    answer.mockResolvedValueOnce(new Response(new Uint8Array(4_800)));
    const voice = createCloudVoice({ isOnline: true });
    expect(await voice.speak("before any tap", "ta-IN")).toBe(false);
    voice.prepare();
    expect(await voice.speak("வணக்கம்", "ta-IN")).toBe(true);
    expect(await voice.speak("வணக்கம்", "ta-IN")).toBe(true);
    expect(answer).toHaveBeenCalledTimes(1);
    expect(played).toHaveLength(2);
  });
  it("plays a recorded question without the online voice", async () => {
    answer.mockResolvedValueOnce(new Response(new Uint8Array(100)));
    const voice = createCloudVoice({ isOnline: false });
    voice.prepare();
    const { speechText, speechLanguage } = say(ASK.from, "ta");
    expect(await voice.speak(speechText, speechLanguage)).toBe(true);
    expect(answer.mock.calls[0]![0]).toMatch(/^\/voice\/ta-\w+\.mp3$/);
    expect(await voice.speak("something new", "en-IN")).toBe(false);
    expect(answer).toHaveBeenCalledTimes(1);
  });
  it("joins recorded parts in order, and wakes a sound that the phone has paused", async () => {
    answer.mockImplementation(async () => new Response(new Uint8Array(100)));
    const voice = createCloudVoice({ isOnline: false });
    voice.prepare();
    expect(await voice.speakParts([{ name: "ta-a", pauseS: 0 }, { name: "ta-b", pauseS: 0.3 }, { name: "ta-a", pauseS: 0 }])).toBe(true);
    expect(answer.mock.calls.map(([url]) => url)).toEqual(["/voice/ta-a.mp3", "/voice/ta-b.mp3"]);
    expect(played).toHaveLength(3);
    answer.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await voice.speakParts([{ name: "ta-missing", pauseS: 0 }])).toBe(false);
  });
  it("hands over to the device voice after a failure, and rests", async () => {
    answer.mockResolvedValueOnce(new Response(null, { status: 429 }));
    const voice = createCloudVoice({ isOnline: true });
    voice.prepare();
    expect(await voice.speak("hello", "en-IN")).toBe(false);
    expect(await voice.speak("hello again", "en-IN")).toBe(false);
    expect(answer).toHaveBeenCalledTimes(1);
  });
  it("stays quiet when it was cancelled while loading", async () => {
    answer.mockImplementationOnce((_, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))));
    const voice = createCloudVoice({ isOnline: true });
    voice.prepare();
    const speaking = voice.speak("hello", "en-IN");
    voice.cancel();
    expect(await speaking).toBe(true);
    expect(played).toHaveLength(0);
  });
});
