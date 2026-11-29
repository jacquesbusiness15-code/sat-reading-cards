import { useMemo } from 'react';
import { persisted } from './persisted';
import { didntKnow, knew, localDay, newCard, type VocabCard } from './srs';
import { basicGerman, family, lookup, type GlossaryEntry } from './texts';
import { wordKey } from './words';

export * from './srs';

/** The saved words, kept on the phone. */
const store = persisted<VocabCard[]>('vocab', []);

export const useVocab = store.use;

export function findCard(lemma: string): VocabCard | undefined {
  const key = wordKey(lemma);
  return store.get().find((c) => wordKey(c.word) === key);
}

/**
 * The words of a passage (or a practice question) to underline, as written there: `marked` are saved themselves, `related` belong to the
 * family of a saved word ("enclosed" once "enclosure" is saved).
 */
export function useMarked(text: { glossary: Record<string, GlossaryEntry> } | undefined): { marked: Set<string>; related: Set<string> } {
  const cards = store.use();
  return useMemo(() => {
    const saved = new Set(cards.map((c) => wordKey(c.word)));
    const families = new Set(cards.map((c) => family(c.word)));
    const marked = new Set<string>();
    const related = new Set<string>();
    if (text)
      for (const [key, entry] of Object.entries(text.glossary)) {
        if (saved.has(wordKey(entry.lemma))) marked.add(key);
        else if (families.has(family(entry.lemma))) related.add(key);
      }
    return { marked, related };
  }, [cards, text]);
}

export function saveCard(card: VocabCard) {
  store.set((cur) => cur.map((c) => (c.id === card.id ? card : c)));
}

export function removeCard(id: string) {
  store.set((cur) => cur.filter((c) => c.id !== id));
}

/** Answers a card and stores its new box and due date. */
export function answerCard(card: VocabCard, known: boolean, today = localDay()): VocabCard {
  const next = known ? knew(card, today) : didntKnow(card, today);
  saveCard(next);
  return next;
}

/** The card's glossary entry as it is now, for what the card itself does not store (synonyms, German). */
export function cardEntry(card: VocabCard): GlossaryEntry | undefined {
  return card.textId ? lookup(card.textId, card.surface ?? card.word) : undefined;
}

/** The lines shown under a meaning: English synonyms and the German translation. */
export function wordLines(entry: GlossaryEntry | undefined): { label: string; text: string }[] {
  const lines: { label: string; text: string }[] = [];
  if (entry?.synonyms?.length) lines.push({ label: 'Synonyms', text: entry.synonyms.join(', ') });
  if (entry?.de) lines.push({ label: 'German', text: entry.de });
  return lines;
}

export type Tapped =
  | { kind: 'added' | 'saved'; card: VocabCard; entry: GlossaryEntry }
  /** A basic word (the, of, …) that has no card. */
  | { kind: 'basic'; de?: string };

/** A word tapped in a passage becomes a flashcard with the meaning it has there (once per word). */
export function tapWord(word: string, sentence: string, textId: string): Tapped {
  const entry = lookup(textId, word);
  if (!entry) return { kind: 'basic', de: basicGerman(word) };
  const existing = findCard(entry.lemma);
  if (existing) return { kind: 'saved', card: existing, entry };
  const card = newCard(entry.lemma, { definition: entry.definition, pos: entry.pos, sentence, textId, surface: word }, localDay());
  store.set((cur) => [card, ...cur]);
  return { kind: 'added', card, entry };
}
