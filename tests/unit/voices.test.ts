import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCloudVoice, createSampleReader } from "@/lib/voice/cloud-voice";
import { chooseVoice } from "@/lib/voice/device-voice";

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
    const voice = createCloudVoice();
    expect(voice.isReady()).toBe(false);
    voice.prepare();
    expect(voice.isReady()).toBe(true);
    expect(await voice.speak("வணக்கம்", "ta-IN")).toBe(true);
    expect(await voice.speak("வணக்கம்", "ta-IN")).toBe(true);
    expect(answer).toHaveBeenCalledTimes(1);
    expect(played).toHaveLength(2);
  });
  it("hands over to the device voice after a failure, and rests", async () => {
    answer.mockResolvedValueOnce(new Response(null, { status: 429 }));
    const voice = createCloudVoice();
    voice.prepare();
    expect(await voice.speak("hello", "en-IN")).toBe(false);
    expect(voice.isReady()).toBe(false);
  });
  it("stays quiet when it was cancelled while loading", async () => {
    answer.mockImplementationOnce((_, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))));
    const voice = createCloudVoice();
    voice.prepare();
    const speaking = voice.speak("hello", "en-IN");
    voice.cancel();
    expect(await speaking).toBe(true);
    expect(played).toHaveLength(0);
    expect(voice.isReady()).toBe(true);
  });
});
