import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Reply } from "@/lib/agent/language";
import type { Recognizer } from "@/lib/voice/recognition";
import { AFTER_SPEECH_MS, END_AFTER_MS, SEND_AFTER_MS, VoiceSession } from "@/lib/voice/session";
import { splitForSpeech } from "@/lib/voice/device-voice";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** A pretend microphone, voice and agent. */
function setUp({ canListen = true, shouldRest = false } = {}) {
  const recognizers: (Recognizer & { isRunning: boolean })[] = [];
  const sent: string[] = [];
  const spoken: string[] = [];
  let finishSpeech = () => {};
  const onSilence = vi.fn();
  const session = new VoiceSession({
    canListen: () => canListen,
    language: () => "en-IN",
    createRecognizer: () => {
      const recognizer = {
        lang: "", continuous: false, interimResults: true, maxAlternatives: 1, onresult: null, onerror: null, onend: null, isRunning: false,
        start() { this.isRunning = true; }, abort() { this.isRunning = false; },
      };
      recognizers.push(recognizer);
      return recognizer;
    },
    speaker: {
      prepare: () => {},
      speak: ({ speechText }) => { spoken.push(speechText); return new Promise((resolve) => { finishSpeech = resolve; }); },
      cancel: () => finishSpeech(),
    },
    send: async (message): Promise<Reply> => { sent.push(message); return { displayText: "ok", speechText: `answer to ${message}`, speechLanguage: "en-IN", englishText: "" }; },
    shouldRest: () => shouldRest,
    onSilence,
  });
  const mic = () => recognizers.at(-1)!;
  return {
    session, recognizers, sent, spoken, onSilence, mic,
    hear: (...parts: string[]) => mic().onresult?.({ results: parts.map((transcript) => [{ transcript }]) }),
    end: () => { mic().isRunning = false; mic().onend?.(); },
    finishSpeech: async () => { finishSpeech(); await vi.advanceTimersByTimeAsync(0); },
    status: () => session.getState().status,
  };
}

describe("listening", () => {
  it("shows words live and sends after 1.2 seconds of silence", async () => {
    const t = setUp();
    t.session.tapMic();
    t.hear("naalaiku");
    expect(t.session.getState().transcript).toBe("naalaiku");
    await vi.advanceTimersByTimeAsync(SEND_AFTER_MS - 1);
    t.hear("naalaiku night"); // Still talking, so the wait starts again.
    await vi.advanceTimersByTimeAsync(SEND_AFTER_MS - 1);
    expect(t.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sent).toEqual(["naalaiku night"]);
  });

  it("restarts when the browser ends recognition, and keeps the words", async () => {
    const t = setUp();
    t.session.tapMic();
    t.hear("two tickets");
    t.end();
    await vi.advanceTimersByTimeAsync(300);
    expect(t.recognizers).toHaveLength(2);
    t.hear("to Madurai");
    await vi.advanceTimersByTimeAsync(SEND_AFTER_MS);
    expect(t.sent).toEqual(["two tickets to Madurai"]);
  });

  it("does not restart in a tight loop when nothing is heard", async () => {
    const t = setUp();
    t.session.tapMic();
    for (let ms = 0; ms < 10_000; ms += 50) {
      if (t.mic().isRunning) { t.mic().onerror?.({ error: "no-speech" }); t.end(); }
      await vi.advanceTimersByTimeAsync(50);
    }
    expect(t.status()).toBe("listening");
    expect(t.recognizers.length).toBeLessThan(10);
  });

  it("ends after 60 seconds of silence", async () => {
    const t = setUp();
    t.session.tapMic();
    await vi.advanceTimersByTimeAsync(END_AFTER_MS - 1);
    expect(t.status()).toBe("listening");
    await vi.advanceTimersByTimeAsync(1);
    expect(t.session.getState()).toMatchObject({ status: "idle", problem: "silence" });
    expect(t.onSilence).toHaveBeenCalledOnce();
    expect(t.mic().isRunning).toBe(false);
  });
});

describe("speaking", () => {
  async function untilSpeaking() {
    const t = setUp();
    t.session.tapMic();
    t.hear("hello");
    await vi.advanceTimersByTimeAsync(SEND_AFTER_MS);
    return t;
  }
  it("keeps the microphone off while Voyra speaks, then listens again", async () => {
    const t = await untilSpeaking();
    expect(t.status()).toBe("speaking");
    expect(t.recognizers.some((r) => r.isRunning)).toBe(false);
    await t.finishSpeech();
    expect(t.status()).toBe("listening");
    await vi.advanceTimersByTimeAsync(AFTER_SPEECH_MS);
    expect(t.mic().isRunning).toBe(true);
  });
  it("is interrupted by a tap and listens at once", async () => {
    const t = await untilSpeaking();
    t.session.tapMic();
    expect(t.status()).toBe("listening");
    expect(t.mic().isRunning).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(t.recognizers.filter((r) => r.isRunning)).toHaveLength(1);
  });
  it("ignores late events from an old recognizer", async () => {
    const t = await untilSpeaking();
    t.recognizers[0]!.onresult?.({ results: [[{ transcript: "yes" }]] });
    t.recognizers[0]!.onend?.();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(t.sent).toEqual(["hello"]);
    expect(t.status()).toBe("speaking");
  });
  it("rests after an answer that opens the login page", async () => {
    const t = setUp({ shouldRest: true });
    t.session.tapMic();
    t.hear("book");
    await vi.advanceTimersByTimeAsync(SEND_AFTER_MS);
    await t.finishSpeech();
    expect(t.status()).toBe("paused");
  });
});

describe("pausing and problems", () => {
  it("pauses and resumes with the same button", async () => {
    const t = setUp();
    t.session.tapMic();
    t.hear("half a sente");
    t.session.tapMic();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(t.status()).toBe("paused");
    expect(t.sent).toEqual([]);
    t.session.tapMic();
    expect(t.status()).toBe("listening");
  });
  it.each([["not-allowed", "denied"], ["audio-capture", "no-mic"], ["language-not-supported", "language"]])("stops on %s", async (error, problem) => {
    const t = setUp();
    t.session.tapMic();
    t.mic().onerror?.({ error });
    t.end();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.session.getState()).toMatchObject({ status: "idle", problem });
    expect(t.recognizers).toHaveLength(1);
  });
  it("tries again after a network error, and stops after three", async () => {
    const t = setUp();
    t.session.tapMic();
    for (let i = 0; i < 3; i++) {
      expect(t.status()).toBe("listening");
      t.mic().onerror?.({ error: "network" });
      t.end();
      await vi.advanceTimersByTimeAsync(5_000);
    }
    expect(t.session.getState()).toMatchObject({ status: "idle", problem: "network" });
  });
  it("explains a browser without speech recognition, and typing still works silently", async () => {
    const t = setUp({ canListen: false });
    t.session.tapMic();
    expect(t.session.getState().problem).toBe("unsupported");
    await t.session.submit("bus to Madurai");
    expect(t.sent).toEqual(["bus to Madurai"]);
    expect(t.spoken).toEqual([]);
    expect(t.status()).toBe("idle");
  });
});

it("splits long speech into short pieces without losing words", () => {
  const text = "Please check. Chennai to Madurai, 9:35 PM. Seats L4, L5. For Priya, Arun. Boarding at Koyambedu. Total 2184 rupees. Shall I book it? ".repeat(2).trim();
  const pieces = splitForSpeech(text);
  expect(pieces.length).toBeGreaterThan(1);
  expect(pieces.every((piece) => piece.length <= 160)).toBe(true);
  expect(pieces.join(" ")).toBe(text);
});
