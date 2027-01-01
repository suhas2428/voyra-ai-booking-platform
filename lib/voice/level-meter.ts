/**
 * Microphone volume for the headlight beam, from 0 to 1 on every frame.
 * Returns a function that stops it, or null when the level is not available.
 */
export async function startLevelMeter(onLevel: (level: number) => void): Promise<(() => void) | null> {
  // Phones let only one part of a page use the microphone, and speech recognition needs it.
  const isPhone = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  if (isPhone || !navigator.mediaDevices?.getUserMedia || typeof AudioContext === "undefined") return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    audio.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let smooth = 0;
    let frame = 0;
    const measure = () => {
      analyser.getFloatTimeDomainData(samples);
      const loudness = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
      // Normal speech is about 0.05 to 0.2, so it is scaled up. Smoothing keeps the light calm.
      smooth += (Math.min(1, loudness * 7) - smooth) * 0.25;
      onLevel(smooth);
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => {
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
      void audio.close();
    };
  } catch {
    return null;
  }
}
