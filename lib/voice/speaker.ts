import type { Reply } from "@/lib/agent/language";
import type { CloudVoice } from "./cloud-voice";
import { joinAll, joinMost } from "./joined";
import { canSpeakTamilOnDevice, createDeviceVoice, whenVoicesReady } from "./device-voice";

export interface Speaker {
  /** Called from a tap, because browsers only allow sound after one. */
  prepare: () => void;
  /** Resolves when the voice has finished, was cancelled or got stuck. */
  speak: (reply: Reply) => Promise<void>;
  cancel: () => void;
}

/**
 * Uses the natural voice when it can. Tamil that Google cannot say now is joined
 * from recordings, so a Tamil speaker never has to listen to English.
 */
export function createSpeaker(natural: CloudVoice): Speaker {
  const device = createDeviceVoice();
  /** Changes on every cancel, so a voice that was still loading stays quiet. */
  let turn = 0;
  /** Once the joined voice had to take over, it also asks the questions, so the speaker does not change with every answer. */
  let isJoinedFirst = false;

  const cancel = () => {
    turn++;
    natural.cancel();
    device.cancel();
  };

  async function speak(reply: Reply): Promise<void> {
    cancel();
    const mine = turn;
    const isTamil = reply.speechLanguage === "ta-IN";
    const whole = isTamil ? joinAll(reply.speechText) : null;
    if (isJoinedFirst && whole && await natural.speakParts(whole)) return;
    if (await natural.speak(reply.speechText, reply.speechLanguage)) return;
    if (mine !== turn) return;
    if (isTamil) {
      isJoinedFirst = true;
      if (whole && await natural.speakParts(whole)) return;
      await whenVoicesReady();
      if (mine !== turn) return;
      if (!canSpeakTamilOnDevice() && await natural.speakParts(joinMost(reply.speechText))) return;
    }
    await whenVoicesReady();
    if (mine !== turn) return;
    // The last resort, when the browser plays no recordings: an English voice cannot read Tamil letters.
    const isSilentTamil = isTamil && !canSpeakTamilOnDevice();
    await (isSilentTamil ? device.speak(reply.englishText, "en-IN") : device.speak(reply.speechText, reply.speechLanguage));
  }

  return {
    prepare: () => {
      natural.prepare();
      void whenVoicesReady();
    },
    speak, cancel,
  };
}
