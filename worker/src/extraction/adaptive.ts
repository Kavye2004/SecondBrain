import { pcmWaveHeader } from "./normalize-m4a.js";
import { AudioContentError } from "./audio-content-error.js";

type Span = { start: number; end: number };
type Cue = Span & { text: string };
type Batch = { parts: Span[] };
const bytesPerMs = 32;

// 16 kHz mono PCM. Activity is an energy estimate, never proof of speech.
export function activity(pcm: Buffer): Span[] {
  const peaks: number[] = [];
  for (let p = 0; p < pcm.length; p += 640) {
    let peak = 0;
    for (let i = p; i + 1 < Math.min(p + 640, pcm.length); i += 2)
      peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
    peaks.push(peak);
  }
  const threshold = Math.max(100, Math.min(1500, Math.max(...peaks) * .06));
  const spans: Span[] = [];
  peaks.forEach((peak, i) => {
    if (peak < threshold) return;
    const start = i * 20, end = Math.min(start + 20, Math.ceil(pcm.length / bytesPerMs));
    const last = spans.at(-1);
    if (last && start - last.end < 380) last.end = end;
    else spans.push({ start, end });
  });
  return spans.filter(s => s.end - s.start >= 120);
}

function timestamp(ms: number) {
  return new Date(ms).toISOString().slice(11, 23).replace(".", ",");
}

function words(text: string) {
  return text.normalize("NFC").toLowerCase().replace(/[\s\p{P}]+/gu, "");
}

// A repeated phrase inside a single line can bypass line-count checks.
// Compare words, including combining marks, without any language-specific fixes.
export function loop(text: string) {
  const tokens = text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  for (let n = 2; n <= Math.min(32, Math.floor(tokens.length / 3)); n++) {
    let run = 0;
    for (let i = n; i < tokens.length; i++) {
      run = tokens[i] === tokens[i - n] ? run + 1 : 0;
      if (run >= 2 * n) return true;
    }
  }
  return false;
}

function digits(text: string) {
  return JSON.stringify(text.match(/\p{N}+/gu) ?? []);
}

function lines(text: string) {
  return text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

export function plan(spans: Span[]): Batch[] {
  const batches: Batch[] = [];
  for (const s of spans) {
    const group = batches.at(-1)?.parts;
    if (!group || group.length >= 3 || s.end - group[0].start > 8300 ||
        s.start - group[group.length - 1].end > 1600) batches.push({ parts: [s] });
    else group.push(s);
  }
  return batches;
}

// Only use the canonical WAV written by decodeMedia. Return null to retain
// normal full-file decoding for dense speech, music or excessive fragmentation.
export async function adaptive(wav: Buffer, decode: (chunk: Buffer) => Promise<string>) {
  if (wav.toString("ascii", 36, 40) !== "data" || wav.readUInt32LE(40) !== wav.length - 44)
    throw Error("Expected a normalized WAV.");
  const pcm = wav.subarray(44);
  const spans = activity(pcm);
  const batches = plan(spans);
  if (spans.length < 2 || batches.length > 16 || spans.some(s => s.end - s.start > 14000)) return null;
  const cues: Cue[] = [];
  const notes: string[] = [];
  let retries = 0;
  async function recognize(parts: Span[]) {
    const first = spans.indexOf(parts[0]), last = first + parts.length - 1;
    const start = parts[0].start, end = parts[parts.length - 1].end;
    // Adjacent windows overlap in the pause, without borrowing a neighbour's words.
    const left = Math.max(0, start - 460, first ? spans[first - 1].end + 20 : 0);
    const right = Math.min(end + 460, spans[last + 1] ? spans[last + 1].start - 20 : Infinity);
    const slice = pcm.subarray(left * bytesPerMs, right * bytesPerMs);
    try { return lines(await decode(Buffer.concat([pcmWaveHeader(slice.length), slice]))); }
    catch (error) {
      if (error instanceof AudioContentError) return [];
      throw error;
    }
  }
  for (const { parts } of batches) {
    const result = await recognize(parts);
    const repeated = new Set(result.map(words)).size < result.length || result.some(loop);
    if (!repeated && result.length === parts.length) {
      parts.forEach((part, i) => cues.push({ ...part, text: result[i] }));
      continue;
    }
    const start = parts[0].start, end = parts[parts.length - 1].end;
    notes.push(timestamp(start) + " · " + (repeated ? "Possible repetition" : "Activity and line counts differ") +
      ". First pass: " + (result.join(" / ") || "(empty)"));
    const original = result.join(" ");
    // A single cue may cover several pauses. Preserve numeric evidence and
    // group the time range instead of splitting it without a reliable mapping.
    if (!repeated && digits(original) !== "[]") {
      notes.push("Kept numeric first pass with grouped timing. Verify the numbers.");
      cues.push({ start, end, text: original });
      continue;
    }
    if (retries + parts.length <= 12) {
      retries += parts.length;
      const attempt: Cue[] = [];
      for (const part of parts) {
        const single = await recognize([part]);
        if (single.length) attempt.push({ ...part, text: single.join(" ") });
      }
      if (attempt.length === parts.length) {
        const revised = attempt.map(c => c.text).join(" ");
        const risky = attempt.some(c => loop(c.text)) || loop(revised) ||
          (digits(original) !== "[]" && digits(original) !== digits(revised));
        if (risky) {
          notes.push("Suspect retry (phrase loop or changed numbers). Alternative: " + revised);
          if (!original || result.some(loop))
            throw new AudioContentError("No reliable pass at " + timestamp(start) + ". Try normal mode.");
          cues.push({ start, end, text: original });
          notes.push("Retained first pass. Review this interval.");
          continue;
        }
        notes.push("Retried each interval. Compare the revised text with the recording.");
        cues.push(...attempt);
        continue;
      }
      notes.push("Incomplete retry. Partial alternatives: " + attempt.map(c => c.text).join(" / "));
    }
    if (result.some(loop)) throw new AudioContentError("Unresolved phrase loop at " + timestamp(start) + ". Try normal mode.");
    if (!result.length) throw new AudioContentError("Unresolved empty interval at " + timestamp(start) + ". Try normal mode.");
    notes.push("Retained first pass. Review this interval.");
    cues.push({ start, end, text: result.join(" ") });
  }
  for (let i = 0; i < cues.length; i++) {
    const key = words(cues[i].text);
    if (key && (cues.slice(Math.max(0, i - 2), i).some(c => words(c.text) === key) ||
        (key.length >= 8 && key.slice(0, key.length / 2) === key.slice(key.length / 2))))
      notes.push(timestamp(cues[i].start) + " · Possible repeated speech retained for review.");
  }
  const text = cues.map(c => c.text).join("\n");
  const srt = cues.map((c, i) => (i + 1) + "\n" + timestamp(c.start) + " --> " + timestamp(c.end) + "\n" + c.text).join("\n\n");
  if (Buffer.byteLength(text) > 32768 || Buffer.byteLength(srt) > 262144)
    throw new AudioContentError("Adaptive output exceeds the transcript limit.");
  const review = [spans.length + " activity intervals, " + batches.length + " windows, " + retries + " retries.",
    "Times are estimated from audio energy. Check wording and alignment against the original.", ...notes].join("\n");
  return { text, srt, review };
}
