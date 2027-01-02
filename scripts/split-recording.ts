export const SAMPLE_RATE = 24_000;
const FRAME = SAMPLE_RATE / 50; // 20 ms
const MARGIN = 3; // Frames of quiet kept around a sentence, so soft sounds are not cut.
const SHORTEST_PAUSE = 10;

/**
 * Cuts one recording into its sentences at the longest silences. Returns null
 * when it is not certain where the sentences end: then the recording is made again.
 */
export function splitAtPauses(samples: Int16Array, sentences: readonly string[]): Int16Array[] | null {
  const loudness = Array.from({ length: Math.floor(samples.length / FRAME) }, (_, i) => {
    const frame = samples.subarray(i * FRAME, (i + 1) * FRAME);
    return Math.sqrt(frame.reduce((sum, sample) => sum + sample * sample, 0) / FRAME);
  });
  const quiet = Math.max(...loudness) * 0.02;
  const first = loudness.findIndex((value) => value > quiet);
  const last = loudness.findLastIndex((value) => value > quiet);
  if (first === -1) return null;

  const pauses: { start: number; end: number }[] = [];
  for (let i = first; i <= last; i++) {
    if (loudness[i]! > quiet) continue;
    const start = i;
    while (loudness[i]! <= quiet) i++;
    if (i - start >= SHORTEST_PAUSE) pauses.push({ start, end: i });
  }
  const length = (pause: { start: number; end: number }) => pause.end - pause.start;
  const longest = [...pauses].sort((a, b) => length(b) - length(a));
  const cuts = longest.slice(0, sentences.length - 1);
  if (cuts.length < sentences.length - 1) return null;
  // A pause inside a sentence must be clearly shorter than the pauses between sentences.
  const next = longest[sentences.length - 1];
  if (next && cuts.length > 0 && length(cuts.at(-1)!) < length(next) * 1.3) return null;

  cuts.sort((a, b) => a.start - b.start);
  const pieces = sentences.map((_, i) => {
    const from = Math.max(0, (cuts[i - 1]?.end ?? first) - MARGIN);
    const to = Math.min(loudness.length, (cuts[i]?.start ?? last + 1) + MARGIN);
    return samples.slice(from * FRAME, to * FRAME);
  });
  // Every sentence must be read at about the same speed. Otherwise a cut is in the wrong place.
  const pace = pieces.map((piece, i) => piece.length / (sentences[i]!.length + 6));
  const average = pieces.reduce((sum, piece) => sum + piece.length, 0) / sentences.reduce((sum, text) => sum + text.length + 6, 0);
  return pace.every((value) => value > average * 0.5 && value < average * 1.9) ? pieces : null;
}
