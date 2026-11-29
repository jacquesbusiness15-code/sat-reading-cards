import { useSyncExternalStore } from 'react';
import { persisted } from './persisted';
import { didntKnow, knew, localDay, type Scheduled } from './srs';
import { questions, type Letter, type Question } from './texts';

/** How a practice question is scheduled, in the same Leitner boxes as the word cards. */
export interface QuestionProgress extends Scheduled {
  id: string;
  /** The choice picked the last time. */
  lastPick?: Letter;
  tries: number;
  right: number;
}

/** Progress per question id, kept on the phone. A question with no entry has never been answered and is due. */
const store = persisted<Record<string, QuestionProgress>>('practice', {});

export const usePractice = store.use;

const fresh = (id: string): QuestionProgress => ({ id, box: 0, due: '', tries: 0, right: 0 });

/** Questions due today or earlier, never-answered ones included, the longest-waiting first, then in file order. */
export function dueQuestions(progress: Record<string, QuestionProgress>, today: string): Question[] {
  return questions
    .map((q, i) => ({ q, i, due: progress[q.id]?.due ?? '' }))
    .filter((x) => x.due <= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.i - b.i))
    .map((x) => x.q);
}

/** The next date a question comes back, if none is due now. */
export function nextDue(progress: Record<string, QuestionProgress>): string | undefined {
  return Object.values(progress)
    .map((p) => p.due)
    .sort()[0];
}

// A question picked in "Your questions", for the Practice tab to show next.
let opening: string | undefined;
const openSubs = new Set<() => void>();
const setOpening = (id: string | undefined) => {
  opening = id;
  for (const l of [...openSubs]) l();
};
export const openQuestion = (id: string) => setOpening(id);
export const clearOpenQuestion = () => setOpening(undefined);
export const useOpenQuestion = () =>
  useSyncExternalStore(
    (l) => {
      openSubs.add(l);
      return () => void openSubs.delete(l);
    },
    () => opening,
    () => opening,
  );

export type QuestionStatus = 'wrong' | 'right' | 'new';

/** The four SAT Reading and Writing question types, in test order, each with its tag colour. */
export const DOMAINS = [
  { name: 'Craft and Structure', color: '#C9A66B' },
  { name: 'Information and Ideas', color: '#7FA8D6' },
  { name: 'Standard English Conventions', color: '#6FB3A8' },
  { name: 'Expression of Ideas', color: '#A98BCF' },
] as const;
export const domainColor = (name: string) => DOMAINS.find((d) => d.name === name)?.color ?? '#A1A1A6';

export const STATUSES: { key: QuestionStatus; label: string; color: string }[] = [
  { key: 'wrong', label: 'Wrong', color: '#C98282' },
  { key: 'right', label: 'Right', color: '#7FB58E' },
  { key: 'new', label: 'Not studied', color: '#636366' },
];

/** Which questions Practice shows. An empty list means all of them. */
export type Level = 'hard' | 'standard';
export const LEVELS: { key: Level; label: string; color: string }[] = [
  { key: 'hard', label: 'Hard', color: '#D97B5B' },
  { key: 'standard', label: 'Standard', color: '#8E8E93' },
];
export const HARD_COLOR = LEVELS[0]!.color;
export const questionLevel = (q: Question): Level => (q.hard ? 'hard' : 'standard');

export interface PracticeFilter {
  domains: string[];
  statuses: QuestionStatus[];
  /** Missing in filters saved before the hard batch. */
  levels?: Level[];
}
export const NO_FILTER: PracticeFilter = { domains: [], statuses: [], levels: [] };
const filterStore = persisted<PracticeFilter>('practiceFilter', NO_FILTER);
export const usePracticeFilter = filterStore.use;
export const setPracticeFilter = (f: PracticeFilter) => filterStore.set(f);
export const isFiltered = (f: PracticeFilter) => f.domains.length > 0 || f.statuses.length > 0 || !!f.levels?.length;

export function matchesFilter(q: Question, p: QuestionProgress | undefined, f: PracticeFilter): boolean {
  return (
    (!f.domains.length || f.domains.includes(q.domain)) &&
    (!f.statuses.length || f.statuses.includes(questionStatus(q, p))) &&
    (!f.levels?.length || f.levels.includes(questionLevel(q)))
  );
}

/** "Craft and Structure · Wrong", or "2 types" when several are picked. */
export function filterLabel(f: PracticeFilter): string {
  const parts: string[] = [];
  if (f.domains.length === 1) parts.push(f.domains[0]!);
  else if (f.domains.length > 1) parts.push(`${f.domains.length} types`);
  if (f.levels?.length === 1) parts.push(LEVELS.find((x) => x.key === f.levels![0])!.label);
  if (f.statuses.length) parts.push(f.statuses.map((s) => STATUSES.find((x) => x.key === s)!.label).join(', '));
  return parts.join(' · ') || 'All questions';
}

/** Where a question stands, by the choice picked the last time it was answered. */
export function questionStatus(q: Question, p: QuestionProgress | undefined): QuestionStatus {
  if (!p || !p.tries) return 'new';
  return p.lastPick === q.answer ? 'right' : 'wrong';
}

/** Stores an answered question: "Got it" moves it up a box, "Again" back to the first box (still due today). */
export function answerQuestion(q: Question, pick: Letter | undefined, known: boolean, today = localDay()): QuestionProgress {
  const cur = store.get()[q.id] ?? fresh(q.id);
  const counted = { ...cur, lastPick: pick, tries: cur.tries + 1, right: cur.right + (pick === q.answer ? 1 : 0) };
  const next = known ? knew(counted, today) : didntKnow(counted, today);
  store.set((all) => ({ ...all, [q.id]: next }));
  return next;
}

// ---- Answer log: every checked answer, for the stats screen ----

/** One answered question: when, whether it was right, and how long it took (from showing it to checking). */
export interface Attempt {
  id: string;
  /** Epoch ms. */
  at: number;
  /** Local date, YYYY-MM-DD. */
  day: string;
  right: boolean;
  ms: number;
  mode: 'practice' | 'mock' | 'rush';
}

const logStore = persisted<Attempt[]>('practiceLog', []);
export const useAttempts = logStore.use;
export const logAttempts = (list: Attempt[]) => logStore.set((all) => [...all, ...list]);

/** Seconds per question on the real test: 27 questions in 32 minutes. */
export const TARGET_SECONDS = 71;

// ---- Mock module: 27 questions in 32 minutes, in the test's order ----

export const MOCK_MINUTES = 32;

/** Skills of one Reading and Writing module, in the order the test gives them (27 questions). */
export const MOCK_BLUEPRINT: [string, number][] = [
  ['Words in Context', 4],
  ['Text Structure and Purpose', 2],
  ['Cross-Text Connections', 1],
  ['Central Ideas and Details', 2],
  ['Command of Evidence (Textual)', 1],
  ['Command of Evidence (Quantitative)', 2],
  ['Inferences', 2],
  ['Boundaries', 4],
  ['Form, Structure, and Sense', 3],
  ['Transitions', 3],
  ['Rhetorical Synthesis', 3],
];

export interface MockItem {
  id: string;
  pick?: Letter;
  ms: number;
  right: boolean;
}
export interface MockResult {
  at: number;
  day: string;
  /** Time used, ms. */
  ms: number;
  items: MockItem[];
  /** Question rush only: what the rush was filtered to ("Hard", "All questions"). */
  filter?: string;
}

const mockStore = persisted<MockResult[]>('mocks', []);
export const useMocks = mockStore.use;

// ---- Question rush: 10 questions from your own filter, at the test's pace, scored 0 to 100 ----

export const RUSH_SIZE = 10;
/** 10 questions at the test's pace (71 s each) is 11:50; rounded up to 12 minutes. */
export const RUSH_MINUTES = 12;
/** 0 to 100: the share of the rush's questions you got right. */
export const rushScore = (r: MockResult) => (r.items.length ? Math.round((r.items.filter((x) => x.right).length / r.items.length) * 100) : 0);

const rushStore = persisted<MockResult[]>('rushes', []);
export const useRushes = rushStore.use;
/** The rush's own filter, kept apart from the Practice filter; starts on Hard. */
const rushFilterStore = persisted<PracticeFilter>('rushFilter', { domains: [], statuses: [], levels: ['hard'] });
export const useRushFilter = rushFilterStore.use;
export const setRushFilter = (f: PracticeFilter) => rushFilterStore.set(f);

/**
 * Picks up to 10 questions that match the filter, the ones you have answered least often first (at random among
 * equals), then puts them in the test's skill order.
 */
export function buildRush(progress: Record<string, QuestionProgress>, f: PracticeFilter, rand = Math.random): Question[] {
  const order = MOCK_BLUEPRINT.map(([s]) => s);
  const rank = (q: Question) => (order.indexOf(q.skill) + 1 || order.length + 1);
  return questions
    .filter((q) => matchesFilter(q, progress[q.id], f))
    .map((q) => ({ q, k: (progress[q.id]?.tries ?? 0) + rand() * 0.9 }))
    .sort((a, b) => a.k - b.k)
    .slice(0, RUSH_SIZE)
    .map((x) => x.q)
    .sort((a, b) => rank(a) - rank(b));
}

/**
 * Picks a module: for each skill, the questions you have answered least often first (never answered ones before
 * the rest), then at random among equals, so a new mock repeats as little as possible.
 */
export function buildMock(progress: Record<string, QuestionProgress>, rand = Math.random): Question[] {
  const out: Question[] = [];
  for (const [skill, n] of MOCK_BLUEPRINT) {
    const pool = questions
      .filter((q) => q.skill === skill)
      .map((q) => ({ q, k: (progress[q.id]?.tries ?? 0) + rand() * 0.9 }))
      .sort((a, b) => a.k - b.k);
    out.push(...pool.slice(0, n).map((x) => x.q));
  }
  return out;
}

/** Stores a finished mock or rush: the result, each answer in the log, and each question's progress (a miss comes back in Practice today). */
export function saveMock(
  qs: Question[],
  picks: (Letter | undefined)[],
  times: number[],
  startedAt: number,
  ms: number,
  kind: 'mock' | 'rush' = 'mock',
  filter?: string,
  today = localDay(),
): MockResult {
  const items = qs.map((q, i) => ({ id: q.id, pick: picks[i], ms: times[i] ?? 0, right: picks[i] === q.answer }));
  const result: MockResult = { at: startedAt, day: today, ms, items, filter };
  (kind === 'rush' ? rushStore : mockStore).set((all) => [...all, result]);
  // Unanswered questions count in the score but not in the log, so they don't skew the time per question.
  logAttempts(items.filter((it) => it.pick).map((it) => ({ id: it.id, at: startedAt, day: today, right: it.right, ms: it.ms, mode: kind })));
  store.set((all) => {
    const next = { ...all };
    qs.forEach((q, i) => {
      const pick = picks[i];
      if (!pick) return;
      const cur = next[q.id] ?? fresh(q.id);
      const counted = { ...cur, lastPick: pick, tries: cur.tries + 1, right: cur.right + (pick === q.answer ? 1 : 0) };
      next[q.id] = pick === q.answer ? counted : didntKnow(counted, today);
    });
    return next;
  });
  return result;
}

/** 75 → "1:15". */
export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
