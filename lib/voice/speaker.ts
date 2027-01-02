import type { Reply } from "@/lib/agent/language";
import type { CloudVoice } from "./cloud-voice";
import { canSpeakTamilOnDevice, createDeviceVoice, whenVoicesReady } from "./device-voice";

export interface Speaker {
  /** Called from a tap, because browsers only allow sound after one. */
  prepare: () => void;
  /** Resolves when the voice has finished, was cancelled or got stuck. */
  speak: (reply: Reply) => Promise<void>;
  cancel: () => void;
}

/** Uses the natural online voice when there is one, and the best voice of this device otherwise. */
export function createSpeaker(cloud: CloudVoice | null): Speaker {
  const device = createDeviceVoice();
  /** Changes on every cancel, so a voice that was still loading stays quiet. */
  let turn = 0;

  const cancel = () => {
    turn++;
    cloud?.cancel();
    device.cancel();
  };

  async function speak(reply: Reply): Promise<void> {
    cancel();
    const mine = turn;
    if (cloud?.isReady() && await cloud.speak(reply.speechText, reply.speechLanguage)) return;
    await whenVoicesReady();
    if (mine !== turn) return;
    // An English voice cannot read Tamil letters, so it says the English words.
    const isSilentTamil = reply.speechLanguage === "ta-IN" && !canSpeakTamilOnDevice();
    await (isSilentTamil ? device.speak(reply.englishText, "en-IN") : device.speak(reply.speechText, reply.speechLanguage));
  }

  return {
    prepare: () => {
      cloud?.prepare();
      void whenVoicesReady();
    },
    speak, cancel,
  };
}
