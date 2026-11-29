/** Splitting text into tappable words for vocabulary mode, without changing how it lays out. */

const WORD = /[\p{L}\p{M}][\p{L}\p{M}\p{N}'’-]*[\p{L}\p{M}\p{N}]|[\p{L}\p{M}]/gu;

export interface Piece {
  text: string;
  /** Where it starts in the text. */
  start: number;
  word: boolean;
}

/** The text cut once into words and what lies between them; joined back it is the same text. */
export function wordPieces(text: string): Piece[] {
  const out: Piece[] = [];
  let cursor = 0;
  for (const m of text.matchAll(WORD)) {
    const at = m.index!;
    if (at > cursor) out.push({ text: text.slice(cursor, at), start: cursor, word: false });
    out.push({ text: m[0], start: at, word: true });
    cursor = at + m[0].length;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), start: cursor, word: false });
  return out;
}

const END = /[.!?…。！？]["”’)\]]*(?=\s|$)|\n/g;

/** The sentence around position `at`. */
export function sentenceAround(text: string, at: number): string {
  let from = 0;
  let to = text.length;
  for (const m of text.matchAll(END)) {
    const end = m.index! + m[0].length;
    if (end <= at) from = end;
    else {
      to = end;
      break;
    }
  }
  return text.slice(from, to).replace(/\s+/g, ' ').trim();
}

/**
 * The word as it goes on a card: no punctuation or possessive "'s", and lower case unless it's a name (a
 * capital in the middle of a sentence) or an acronym.
 */
export function cleanWord(raw: string, sentence: string): string {
  let w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/['’]s$/u, '');
  if (!w) return '';
  const acronym = w.length > 1 && w === w.toLocaleUpperCase();
  const startsSentence = sentence.replace(/^[^\p{L}\p{N}]+/u, '').startsWith(w);
  if (!acronym && (startsSentence || w[0] === w[0]!.toLocaleLowerCase())) w = w.toLocaleLowerCase();
  return w;
}

/** How words are matched against the saved ones. */
export const wordKey = (w: string) => cleanWord(w, w).toLocaleLowerCase();

export interface Excerpt {
  /** Text before the word, starting with "…" when the sentence was cut there. */
  before: string;
  /** The word exactly as written in the sentence; empty when it could not be found. */
  word: string;
  /** Text after the word, ending with "…" when the sentence was cut there. */
  after: string;
}

const CLAUSE_END = /[,;:—–]/;

/**
 * The part of `sentence` around `word`, at most about `maxWords` words: whole clauses where they fit, cut at
 * commas and the like, with "…" where something was left out. The word is found as a whole word ("it" never
 * inside "with"); a card saved under its dictionary form ("vitiate") also finds "vitiates".
 */
export function excerpt(sentence: string, word: string, maxWords: number): Excerpt {
  const pieces = wordPieces(sentence);
  const words = pieces.filter((p) => p.word);
  const key = wordKey(word);
  const stem = key.slice(0, Math.max(4, key.length - 2));
  const hit = words.find((p) => wordKey(p.text) === key) ?? (key.length >= 4 ? words.find((p) => wordKey(p.text).startsWith(stem)) : undefined);
  const tidy = (s: string) => s.replace(/\s+/g, ' ');

  if (!hit) {
    // The word is not in the sentence: show its beginning only.
    const cut = words.length > maxWords ? words[maxWords - 1]! : undefined;
    return { before: '', word: '', after: cut ? `${tidy(sentence.slice(0, cut.start + cut.text.length))} …` : sentence };
  }
  if (words.length <= maxWords) {
    return { before: tidy(sentence.slice(0, hit.start)), word: hit.text, after: tidy(sentence.slice(hit.start + hit.text.length)) };
  }

  // Clauses: runs of words between commas, semicolons, colons and dashes.
  const clauses: { first: number; last: number }[] = [];
  let first = 0;
  words.forEach((w, i) => {
    const next = words[i + 1];
    const gap = next ? sentence.slice(w.start + w.text.length, next.start) : '';
    if (!next || CLAUSE_END.test(gap)) {
      clauses.push({ first, last: i });
      first = i + 1;
    }
  });
  const at = words.indexOf(hit);
  let c = clauses.findIndex((cl) => cl.first <= at && at <= cl.last);
  let lo = clauses[c]!.first;
  let hi = clauses[c]!.last;
  if (hi - lo + 1 > maxWords) {
    // One long clause: a window of words centred on the word.
    const half = Math.floor((maxWords - 1) / 2);
    lo = Math.max(lo, at - half);
    hi = Math.min(hi, lo + maxWords - 1);
    lo = Math.max(clauses[c]!.first, hi - maxWords + 1);
  } else {
    // Add whole neighbouring clauses, nearer side first, while they fit.
    let before = c - 1;
    let after = c + 1;
    for (;;) {
      const prev = clauses[before];
      const next = clauses[after];
      const canPrev = prev && hi - prev.first + 1 <= maxWords;
      const canNext = next && next.last - lo + 1 <= maxWords;
      if (!canPrev && !canNext) break;
      // Prefer the side with less context so far, so the word stays near the middle.
      if (canPrev && (!canNext || at - lo <= hi - at)) {
        lo = prev!.first;
        before--;
      } else {
        hi = next!.last;
        after++;
      }
    }
    c = -1;
  }
  const startAt = lo === 0 ? 0 : words[lo]!.start;
  const endAt = hi === words.length - 1 ? sentence.length : words[hi]!.start + words[hi]!.text.length;
  const head = lo === 0 ? '' : '… ';
  // A cut end drops the comma or dash it stopped at.
  const tail = hi === words.length - 1 ? '' : ' …';
  return {
    before: head + tidy(sentence.slice(startAt, hit.start)),
    word: hit.text,
    after: tidy(sentence.slice(hit.start + hit.text.length, endAt)) + tail,
  };
}
