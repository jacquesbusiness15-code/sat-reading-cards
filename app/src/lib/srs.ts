/**
 * Spaced repetition (Leitner boxes), as pure functions so they're easy to check. A card starts in box 0, due
 * today. Known: it moves up a box and comes back after that box's interval. Not known: back to box 0 and to the
 * end of today's queue, until it is known (then box 1, tomorrow).
 */

/** Days until a card in each box is due again. */
export const INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60, 120] as const;
export const LAST_BOX = INTERVALS.length - 1;

export interface VocabCard {
  id: string;
  word: string;
  definition?: string;
  pos?: string;
  /** The sentence it was found in. */
  sentence?: string;
  /** The passage it was found in. */
  textId?: string;
  /** The word as written in that sentence. */
  surface?: string;
  box: number;
  /** Local date, YYYY-MM-DD. */
  due: string;
  addedAt: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The local date as YYYY-MM-DD. */
export function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `day` plus `n` days (local calendar, so daylight saving changes don't shift it). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d + n, 12));
}

export function newCard(word: string, extra: Partial<Omit<VocabCard, 'word' | 'box' | 'due'>>, today: string, now = Date.now()): VocabCard {
  return {
    id: extra.id ?? `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    word,
    ...extra,
    box: 0,
    due: today,
    addedAt: extra.addedAt ?? now,
  };
}

/** Cards due today or earlier, oldest due first (then the ones added first). */
export function dueCards(cards: VocabCard[], today: string): VocabCard[] {
  return cards.filter((c) => c.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.addedAt - b.addedAt));
}

/** Anything scheduled in the boxes: word cards and practice questions. */
export interface Scheduled {
  box: number;
  due: string;
}

/** Known: one box up and due after that box's interval. */
export function knew<T extends Scheduled>(card: T, today: string): T {
  const box = Math.min(card.box + 1, LAST_BOX);
  return { ...card, box, due: addDays(today, INTERVALS[box]!) };
}

/** Not known: back to the first box, still due today. */
export function didntKnow<T extends Scheduled>(card: T, today: string): T {
  return { ...card, box: 0, due: today };
}

/** A study session: the ids still to go (front first) and how it went so far. */
export interface Session {
  queue: string[];
  total: number;
  known: number;
  again: number;
}

export function startSession(cards: VocabCard[], today: string): Session {
  const queue = dueCards(cards, today).map((c) => c.id);
  return { queue, total: queue.length, known: 0, again: 0 };
}

/** The front card answered: known leaves the queue, not known goes to its end. */
export function answer(session: Session, id: string, known: boolean): Session {
  const rest = session.queue.filter((q) => q !== id);
  return known
    ? { ...session, queue: rest, known: session.known + 1 }
    : { ...session, queue: [...rest, id], again: session.again + 1 };
}
