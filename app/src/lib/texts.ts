import type { ChartData } from '../components/Chart';
import { wordKey } from './words';

export interface GlossaryEntry {
  /** The dictionary form, shown on the flashcard. */
  lemma: string;
  pos: string;
  definition: string;
  /** English words with nearly the same meaning. */
  synonyms: string[];
  /** The German translation. */
  de: string;
}

export interface Passage {
  id: string;
  title: string;
  subject: string;
  note?: string;
  words: number;
  paragraphs: string[];
  /** Keyed by the word as written in the passage (see `wordKey`). */
  glossary: Record<string, GlossaryEntry>;
}

export type Letter = 'A' | 'B' | 'C' | 'D';
export const LETTERS: Letter[] = ['A', 'B', 'C', 'D'];

/** A practice question in the style of the SAT Reading and Writing section (content/QUESTION-GUIDE.md). */
export interface Question {
  id: string;
  domain: string;
  skill: string;
  /** The text: paragraphs, "Text 1"/"Text 2", or a student's notes (kind "note"). Underlined parts are in [[ ]]. */
  blocks: { label?: string; text: string; kind?: 'p' | 'note' }[];
  table?: { title: string; columns: string[]; rows: string[][] };
  /** A bar or line graph (Command of Evidence, quantitative). */
  chart?: ChartData;
  question: string;
  choices: Record<Letter, string>;
  answer: Letter;
  /** In the hard batch (Hard tag, Difficulty filter). */
  hard?: boolean;
  explanation: string;
  /** Why each wrong choice is wrong. */
  why: Partial<Record<Letter, string>>;
  glossary: Record<string, GlossaryEntry>;
}

// Written by `npm run content` from content/texts/*.json and content/questions/*.json.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const data = require('../../assets/texts.json') as { basic: Record<string, string>; family: Record<string, string>; texts: Passage[]; questions?: Question[] };

export const passages: Passage[] = data.texts;
export const questions: Question[] = data.questions ?? [];

const byId = new Map(passages.map((p) => [p.id, p]));
const questionById = new Map(questions.map((q) => [q.id, q]));

export const passage = (id: string | undefined): Passage | undefined => (id ? byId.get(id) : undefined);
export const question = (id: string | undefined): Question | undefined => (id ? questionById.get(id) : undefined);

/** Where a saved word was found: the passage title, or the question's skill. */
export function sourceTitle(id: string | undefined): string | undefined {
  const q = question(id);
  return q ? `SAT · ${q.skill}` : passage(id)?.title;
}

/** The German for a basic word (the, of, …), which has no glossary entry. */
export const basicGerman = (word: string): string | undefined => data.basic[wordKey(word)];

/** The word family a dictionary form belongs to (content/families.json), or the word itself. */
export const family = (lemma: string): string => data.family[lemma.toLowerCase()] ?? lemma.toLowerCase();

/** The meaning of a word as it is used in a passage or a practice question. */
export function lookup(textId: string, word: string): GlossaryEntry | undefined {
  return (byId.get(textId) ?? questionById.get(textId))?.glossary[wordKey(word)];
}
