import type { Reply, SpeechLanguage } from "@/lib/agent/language";
import { isMidNumber } from "@/lib/domain/phone";
import type { Recognizer } from "./recognition";
import type { Speaker } from "./speaker";

export type VoiceStatus = "idle" | "listening" | "thinking" | "speaking" | "paused";
/** Why listening stopped or could not start. */
export type VoiceProblem = "denied" | "no-mic" | "network" | "language" | "unsupported" | "silence";

export interface VoiceState {
  status: VoiceStatus;
  /** Words heard so far in this sentence, updated while the traveller speaks. */
  transcript: string;
  problem: VoiceProblem | null;
}

export interface VoiceSessionOptions {
  createRecognizer: (language: SpeechLanguage) => Recognizer;
  canListen: () => boolean;
  language: () => SpeechLanguage;
  speaker: Speaker;
  /** Sends one message to the agent. */
  send: (message: string) => Promise<Reply>;
  /** True when the microphone should rest after this answer, for example on the login page. */
  shouldRest: () => boolean;
  /** Called when 60 seconds of silence end the session. */
  onSilence: () => void;
}

export const SEND_AFTER_MS = 1_200;
/** People pause in the middle of a phone number, so half a number waits longer. */
export const SEND_NUMBER_AFTER_MS = 3_500;
export const END_AFTER_MS = 60_000;
/** A short gap, so the end of Voyra's own voice is not heard as an answer. */
export const AFTER_SPEECH_MS = 250;
const RESTART_MS = 200;
const LONGEST_RESTART_MS = 4_000;
const MAX_NETWORK_ERRORS = 3;

const ERROR_PROBLEMS: Record<string, VoiceProblem> = {
  "not-allowed": "denied", "service-not-allowed": "denied", "audio-capture": "no-mic", "language-not-supported": "language",
};

/**
 * One voice session, from the first tap to the end. It has no React or
 * browser globals in it, so its timing can be tested with a pretend
 * microphone and a pretend clock.
 *
 *   listening -> (1.2 s of silence) -> thinking -> speaking -> listening ...
 */
export class VoiceSession {
  private state: VoiceState = { status: "idle", transcript: "", problem: null };
  private readonly listeners = new Set<() => void>();
  private recognizer: Recognizer | null = null;
  /** Words from a recognizer that has already ended, while the sentence goes on. */
  private earlierWords = "";
  private emptyRestarts = 0;
  private networkErrors = 0;
  /** Changes whenever the traveller interrupts, so a late answer is not spoken. */
  private turn = 0;
  private sendTimer: ReturnType<typeof setTimeout> | undefined;
  private restartTimer: ReturnType<typeof setTimeout> | undefined;
  private endTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: VoiceSessionOptions) {}

  getState = (): VoiceState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The microphone button: start, pause, or interrupt Voyra. */
  tapMic(): void {
    switch (this.state.status) {
      case "listening": return this.pause();
      case "thinking": return; // The answer is on its way.
      case "speaking":
        this.turn++;
        this.options.speaker.cancel();
        return this.listen();
      default: return this.start();
    }
  }

  start(): void {
    if (!this.options.canListen()) return this.update({ status: "idle", problem: "unsupported" });
    this.options.speaker.prepare();
    this.emptyRestarts = 0;
    this.networkErrors = 0;
    this.listen();
  }

  pause(): void {
    if (this.state.status === "idle") return;
    this.turn++;
    this.options.speaker.cancel();
    this.stopListening();
    this.update({ status: "paused", transcript: "" });
  }

  end(problem: VoiceProblem | null = null): void {
    this.turn++;
    this.options.speaker.cancel();
    this.stopListening();
    this.update({ status: "idle", transcript: "", problem });
  }

  /** A typed message uses the same path as a spoken one. It is answered aloud only during a voice session. */
  submit(message: string): Promise<void> {
    return this.run(() => this.options.send(message));
  }

  /** Shows "thinking", speaks the answer, then listens again. Also used for answers Voyra starts by itself. */
  async run(work: () => Promise<Reply | null>): Promise<void> {
    if (this.state.status === "thinking") return;
    const wasActive = this.state.status !== "idle";
    const turn = ++this.turn;
    this.options.speaker.cancel();
    this.stopListening();
    this.update({ status: "thinking", transcript: "", problem: null });
    const reply = await work();
    if (turn !== this.turn) return;
    if (!wasActive) return this.update({ status: "idle" });

    if (reply) {
      this.update({ status: "speaking" });
      await this.options.speaker.speak(reply);
      if (turn !== this.turn) return;
    }
    if (this.options.shouldRest()) this.update({ status: "paused" });
    else this.listen(AFTER_SPEECH_MS);
  }

  private listen(delayMs = 0): void {
    this.stopListening();
    this.update({ status: "listening", transcript: "", problem: null });
    this.restartSilenceClock();
    if (delayMs === 0) this.startRecognizer();
    else this.restartTimer = setTimeout(() => this.startRecognizer(), delayMs);
  }

  private startRecognizer(): void {
    if (this.state.status !== "listening") return;
    const recognizer = this.options.createRecognizer(this.options.language());
    this.recognizer = recognizer;
    let hasHeard = false;
    // A recognizer that was replaced may still send events. They are ignored.
    const isCurrent = () => this.recognizer === recognizer;

    recognizer.onresult = (event) => {
      if (!isCurrent()) return;
      const words = Array.from(event.results, (result) => result[0]?.transcript ?? "").join(" ");
      const transcript = `${this.earlierWords} ${words}`.replace(/\s+/g, " ").trim();
      if (!transcript) return;
      hasHeard = true;
      this.emptyRestarts = 0;
      this.networkErrors = 0;
      this.update({ transcript });
      this.restartSilenceClock();
      clearTimeout(this.sendTimer);
      this.sendTimer = setTimeout(() => void this.submit(transcript), isMidNumber(transcript) ? SEND_NUMBER_AFTER_MS : SEND_AFTER_MS);
    };
    recognizer.onerror = ({ error }) => {
      if (!isCurrent()) return;
      const problem = ERROR_PROBLEMS[error];
      if (problem) return this.end(problem);
      if (error === "network" && ++this.networkErrors >= MAX_NETWORK_ERRORS) this.end("network");
      // "no-speech" and "aborted" are normal; onend follows and listening starts again.
    };
    recognizer.onend = () => {
      if (!isCurrent()) return;
      this.recognizer = null;
      this.earlierWords = this.state.transcript;
      if (!hasHeard) this.emptyRestarts++;
      // The wait grows when nothing is heard, so a failing microphone cannot restart in a tight loop.
      const delay = Math.min(RESTART_MS * 2 ** Math.max(0, this.emptyRestarts - 1), LONGEST_RESTART_MS);
      this.restartTimer = setTimeout(() => this.startRecognizer(), delay);
    };
    try {
      recognizer.start();
    } catch {
      // The browser is still closing the previous recognizer.
      recognizer.onend();
    }
  }

  private stopListening(): void {
    clearTimeout(this.sendTimer);
    clearTimeout(this.restartTimer);
    clearTimeout(this.endTimer);
    this.earlierWords = "";
    const { recognizer } = this;
    this.recognizer = null;
    recognizer?.abort();
  }

  private restartSilenceClock(): void {
    clearTimeout(this.endTimer);
    this.endTimer = setTimeout(() => {
      this.end("silence");
      this.options.onSilence();
    }, END_AFTER_MS);
  }

  private update(change: Partial<VoiceState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}
