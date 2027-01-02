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
  return isInOrder(pieces.map((piece) => piece.length), sentences.map(soundLength)) ? pieces : null;
}

/** About how long a text takes to say. In Tamil a letter with a dot has no vowel, so it adds little. */
function soundLength(text: string): number {
  const tamil = text.match(/[\u0B85-\u0BB9]/g)?.length ?? 0;
  const dots = text.match(/\u0BCD/g)?.length ?? 0;
  const latin = text.match(/[a-z0-9]/gi)?.length ?? 0;
  const stops = text.match(/[.,?!](?= )/g)?.length ?? 0;
  return 2 + tamil - dots * 0.6 + latin / 2.6 + stops * 2;
}

/**
 * Long words must have long pieces. If one cut were missing and another one
 * extra, all pieces between them would belong to the wrong words, and a price
 * could be read wrongly. So the lengths must fit, and fit better than when moved by one.
 */
function isInOrder(lengths: number[], expected: number[]): boolean {
  const average = sum(lengths) / sum(expected);
  if (!lengths.every((length, i) => length > expected[i]! * average * 0.45 && length < expected[i]! * average * 2)) return false;
  if (lengths.length < 6) return true;
  const fit = correlation(lengths, expected);
  return fit > 0.75 && fit > correlation(lengths.slice(1), expected.slice(0, -1)) + 0.1 && fit > correlation(lengths.slice(0, -1), expected.slice(1)) + 0.1;
}
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
function correlation(a: number[], b: number[]): number {
  const [meanA, meanB] = [sum(a) / a.length, sum(b) / b.length];
  const shared = sum(a.map((value, i) => (value - meanA) * (b[i]! - meanB)));
  return shared / Math.sqrt(sum(a.map((value) => (value - meanA) ** 2)) * sum(b.map((value) => (value - meanB) ** 2)));
}
