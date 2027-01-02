import type { SpeechLanguage } from "@/lib/agent/language";
import type { Part } from "./joined";
import recordings from "./recordings.json";

/**
 * The natural voice. Sentences that never change are recorded files. Others come
 * from /api/voyra/speech and are played while they are still arriving.
 */
export interface CloudVoice {
  prepare: () => void;
  /** True when the answer was spoken or cancelled. False means that another voice must say it. */
  speak: (text: string, language: SpeechLanguage) => Promise<boolean>;
  /** Plays recorded parts one after another. False when the browser allows no sound or a part cannot be loaded. */
  speakParts: (parts: readonly Part[]) => Promise<boolean>;
  cancel: () => void;
}

const SAMPLE_RATE = 24_000;
const FIRST_SOUND_MS = 9_000;
/** Google counts the free limit per minute and per day, so the rest doubles each time up to half an hour. */
const REST_AFTER_FAILURE_MS = 30_000;
const LONGEST_REST_MS = 30 * 60_000;
const WAKE_MS = 1_000;
/** A small head start, so a slow network does not cut words. */
const HEAD_START_S = 0.15;
const MAX_REMEMBERED = 30;
/** The quiet start and end of a recorded part, skipped so that joined words flow. */
const QUIET_EDGE_S = 0.045;

/** 16-bit samples become numbers from -1 to 1. A sample may be split over two pieces, so the odd byte waits. */
export function createSampleReader(): (bytes: Uint8Array) => Float32Array<ArrayBuffer> {
  let odd: number | null = null;
  return (bytes) => {
    const all = odd === null ? bytes : new Uint8Array([odd, ...bytes]);
    odd = all.length % 2 === 1 ? all[all.length - 1]! : null;
    const view = new DataView(all.buffer, all.byteOffset, all.length - (all.length % 2));
    return Float32Array.from({ length: view.byteLength / 2 }, (_, i) => view.getInt16(i * 2, true) / 32_768);
  };
}

const RECORDINGS: Record<SpeechLanguage, Record<string, string>> = recordings;

/** Offline means that the site has no Gemini key, so only the recordings can be played. */
export function createCloudVoice({ isOnline }: { isOnline: boolean }): CloudVoice {
  let audio: AudioContext | null = null;
  let restsUntil = 0;
  let failures = 0;
  let stop: (() => void) | null = null;
  /** Changes with every new or cancelled answer, so one that was still waiting for the sound stays quiet. */
  let turn = 0;
  const cancel = () => {
    turn++;
    stop?.();
  };
  /** Answers that are heard again, for example after "say that again", need no second download. */
  const remembered = new Map<string, AudioBuffer[]>();
  const loaded = new Map<string, Promise<AudioBuffer>>();

  const prepare = () => {
    if (typeof AudioContext === "undefined") return;
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume();
  };

  /** Phones pause the sound while the microphone is on, so it may have to be woken up first. */
  async function awake(): Promise<AudioContext | null> {
    if (!audio) return null;
    if (audio.state !== "running") {
      await Promise.race([audio.resume().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, WAKE_MS))]);
    }
    return audio.state === "running" ? audio : null;
  }

  /** One recording is downloaded once. */
  function load(context: AudioContext, name: string): Promise<AudioBuffer> {
    const known = loaded.get(name);
    if (known) return known;
    const loading = loadRecording(context, name);
    loaded.set(name, loading);
    loading.catch(() => loaded.delete(name));
    return loading;
  }

  /** One answer being played. Starting a new one stops the last one. */
  function startPlaying(context: AudioContext) {
    const abort = new AbortController();
    const playing = new Set<AudioBufferSourceNode>();
    const answer = { isCancelled: false, hasSound: false, signal: abort.signal, play, finish };
    let endsAt = 0;
    let onQuiet: (() => void) | null = null;
    stop = () => {
      answer.isCancelled = true;
      abort.abort();
      for (const source of playing) source.stop();
      playing.clear();
      onQuiet?.();
    };

    function play(buffer: AudioBuffer, { edgeS = 0, pauseS = 0 } = {}) {
      if (answer.isCancelled) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const length = Math.max(buffer.duration - 2 * edgeS, 0.05);
      endsAt = Math.max(endsAt, context.currentTime + HEAD_START_S);
      if (edgeS > 0) source.start(endsAt, edgeS, length);
      else source.start(endsAt);
      endsAt += length + pauseS;
      answer.hasSound = true;
      playing.add(source);
      source.onended = () => {
        playing.delete(source);
        if (playing.size === 0) onQuiet?.();
      };
    }
    async function finish() {
      if (playing.size > 0 && !answer.isCancelled) await new Promise<void>((resolve) => { onQuiet = resolve; });
    }
    return answer;
  }

  async function speak(text: string, language: SpeechLanguage): Promise<boolean> {
    cancel();
    const mine = turn;
    const recording = RECORDINGS[language][text];
    if (!recording && (!isOnline || Date.now() < restsUntil)) return false;
    const context = await awake();
    if (mine !== turn) return true;
    if (!context) return false;
    const answer = startPlaying(context);
    const key = `${language} ${text}`;
    try {
      const known = remembered.get(key);
      if (recording) answer.play(await load(context, recording));
      else if (known) known.forEach((piece) => answer.play(piece));
      else {
        const pieces: AudioBuffer[] = [];
        for await (const piece of download(context, text, language, answer.signal)) {
          pieces.push(piece);
          answer.play(piece);
        }
        if (pieces.length === 0 && !answer.isCancelled) throw new Error("No sound");
        failures = 0;
        if (remembered.size >= MAX_REMEMBERED) remembered.delete(remembered.keys().next().value!);
        if (!answer.isCancelled) remembered.set(key, pieces);
      }
    } catch {
      if (answer.isCancelled) return true;
      if (!recording) restsUntil = Date.now() + Math.min(REST_AFTER_FAILURE_MS * 2 ** failures++, LONGEST_REST_MS);
      // Half an answer was heard already. Starting again with another voice would only confuse; the screen has it all.
      if (!answer.hasSound) return false;
    }
    await answer.finish();
    return true;
  }

  async function speakParts(parts: readonly Part[]): Promise<boolean> {
    cancel();
    const mine = turn;
    const context = parts.length > 0 ? await awake() : null;
    if (mine !== turn) return true;
    if (!context) return false;
    const answer = startPlaying(context);
    try {
      const buffers = await Promise.all(parts.map((part) => load(context, part.name)));
      parts.forEach((part, i) => answer.play(buffers[i]!, { edgeS: QUIET_EDGE_S, pauseS: part.pauseS }));
    } catch {
      return answer.isCancelled;
    }
    await answer.finish();
    return true;
  }

  return { prepare, speak, speakParts, cancel };
}

async function loadRecording(context: AudioContext, name: string): Promise<AudioBuffer> {
  const response = await fetch(`/voice/${name}.mp3`);
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

async function* download(context: AudioContext, text: string, language: SpeechLanguage, cancelled: AbortSignal): AsyncGenerator<AudioBuffer> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), FIRST_SOUND_MS);
  cancelled.addEventListener("abort", () => abort.abort(), { once: true });
  try {
    const response = await fetch("/api/voyra/speech", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, language }), signal: abort.signal,
    });
    if (!response.ok || !response.body) throw new Error(`Status ${response.status}`);
    const reader = response.body.getReader();
    const toSamples = createSampleReader();
    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      clearTimeout(timer);
      const samples = toSamples(piece.value);
      if (samples.length === 0) continue;
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      yield buffer;
    }
  } finally {
    clearTimeout(timer);
  }
}
