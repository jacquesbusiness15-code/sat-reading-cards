import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotChip } from '../components/PracticeFilter';
import { Stimulus } from '../components/QuestionCard';
import { useToast } from '../components/Toast';
import { Press } from '../components/ui';
import { useWordTap } from '../components/useWordTap';
import { tappableWords } from '../components/Words';
import {
  buildMock,
  buildRush,
  DOMAINS,
  filterLabel,
  formatTime,
  isFiltered,
  LEVELS,
  matchesFilter,
  MOCK_MINUTES,
  NO_FILTER,
  RUSH_MINUTES,
  RUSH_SIZE,
  rushScore,
  saveMock,
  setRushFilter,
  STATUSES,
  TARGET_SECONDS,
  useMocks,
  usePractice,
  useRushes,
  useRushFilter,
  type MockResult,
} from '../lib/practice';
import { LETTERS, questions, question as questionById, type Letter, type Question } from '../lib/texts';
import { CARD, fonts, type Theme, type, useTheme } from '../theme';

/** A mock module: 27 questions in the test's order, 32 minutes, then the score and every solution. */
export default function Mock() {
  return <TimedModule kind="mock" />;
}

/**
 * A timed set of questions with no answers until the end. "mock" is a full module; "rush" is a question rush:
 * 10 questions from your own filter in 12 minutes, scored 0 to 100.
 */
export function TimedModule({ kind }: { kind: 'mock' | 'rush' }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const progress = usePractice();
  const rush = kind === 'rush';
  const allMocks = useMocks();
  const rushes = useRushes();
  const mocks = rush ? rushes : allMocks;
  const rushFilter = useRushFilter();
  const pool = useMemo(() => questions.filter((q) => matchesFilter(q, progress[q.id], rushFilter)).length, [progress, rushFilter]);
  const minutes = rush ? RUSH_MINUTES : MOCK_MINUTES;
  const LIMIT_MS = minutes * 60 * 1000;
  const warnMs = (rush ? 2 : 5) * 60 * 1000;
  const { toast, show, hide } = useToast(18);

  const [phase, setPhase] = useState<'intro' | 'run' | 'result'>('intro');
  const [qs, setQs] = useState<Question[]>([]);
  const [picks, setPicks] = useState<(Letter | undefined)[]>([]);
  const [flags, setFlags] = useState<boolean[]>([]);
  const [idx, setIdx] = useState(0);
  const [overview, setOverview] = useState(false);
  const [result, setResult] = useState<MockResult>();
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(0);
  // Time spent on each question, added up each time you leave it.
  const times = useRef<number[]>([]);
  const entered = useRef(0);

  const q = qs[idx];
  const tap = useWordTap(q, show);

  const leaveQuestion = () => {
    const t = Date.now();
    times.current[idx] = (times.current[idx] ?? 0) + (t - entered.current);
    entered.current = t;
  };

  const start = () => {
    const list = rush ? buildRush(progress, rushFilter) : buildMock(progress);
    if (!list.length) return;
    setQs(list);
    setPicks(list.map(() => undefined));
    setFlags(list.map(() => false));
    times.current = list.map(() => 0);
    setIdx(0);
    setOverview(false);
    started.current = entered.current = Date.now();
    setNow(Date.now());
    setPhase('run');
  };

  const finish = () => {
    hide();
    leaveQuestion();
    const used = Math.min(LIMIT_MS, Date.now() - started.current);
    setResult(saveMock(qs, picks, times.current, started.current, used, kind, rush ? filterLabel(rushFilter) : undefined));
    setPhase('result');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  // The countdown; the module ends by itself when time is up.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (phase !== 'run') return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - started.current >= LIMIT_MS) finishRef.current();
    }, 1000);
    return () => clearInterval(t);
  }, [phase, LIMIT_MS]);

  const go = (i: number) => {
    if (i < 0 || i >= qs.length) return;
    hide();
    leaveQuestion();
    setIdx(i);
    setOverview(false);
  };
  const pickLetter = (l: Letter) => {
    setPicks((p) => p.map((x, i) => (i === idx ? (x === l ? undefined : l) : x)));
    void Haptics.selectionAsync().catch(() => undefined);
  };

  const quit = () => {
    if (phase !== 'run') return router.back();
    const leave = () => {
      setPhase('intro');
      router.back();
    };
    if (Platform.OS === 'web') leave();
    else
      Alert.alert(rush ? 'Leave the question rush?' : 'Leave the mock module?', 'Your answers so far are not saved.', [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: leave },
      ]);
  };

  const left = Math.max(0, LIMIT_MS - (now - started.current));
  const answeredCount = picks.filter(Boolean).length;

  let body;
  if (phase === 'intro' && rush) {
    body = <RushIntro theme={theme} pool={pool} rushes={rushes} onStart={start} />;
  } else if (phase === 'intro') {
    body = (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={[styles.lead, { color: theme.text }]}>One Reading and Writing module, as on test day.</Text>
        <View style={styles.facts}>
          <Fact theme={theme} icon="list-outline" text="27 questions in the test's order: Craft and Structure, Information and Ideas, Standard English Conventions, Expression of Ideas" />
          <Fact theme={theme} icon="timer-outline" text={`${MOCK_MINUTES} minutes, about ${TARGET_SECONDS} seconds a question; it ends by itself when time is up`} />
          <Fact theme={theme} icon="eye-off-outline" text="No answers until the end. You can skip, go back and flag questions" />
          <Fact theme={theme} icon="refresh-outline" text="Questions you miss come back in Practice today" />
        </View>
        <Press onPress={start} label="Start" style={[styles.primary, { backgroundColor: theme.inverse }]}>
          <Text style={[styles.primaryText, { color: theme.onInverse }]}>Start mock module</Text>
        </Press>
        {mocks.length ? (
          <View style={styles.history}>
            <Text style={[styles.section, { color: theme.faint }]}>Earlier mocks</Text>
            {[...mocks].reverse().map((m) => {
              const right = m.items.filter((x) => x.right).length;
              return (
                <View key={m.at} style={[styles.historyRow, { borderColor: theme.line }]}>
                  <Text style={[styles.historyDate, { color: theme.muted }]}>{new Date(m.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
                  <Text style={[styles.historyScore, { color: theme.text }]}>
                    {right} / {m.items.length}
                  </Text>
                  <Text style={[styles.historyTime, { color: theme.faint }]}>{formatTime(Math.round(m.ms / 1000))}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    );
  } else if (phase === 'run' && q) {
    body = overview ? (
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={[styles.lead, { color: theme.text }]}>
          {answeredCount} of {qs.length} answered
        </Text>
        <View style={styles.grid}>
          {qs.map((_, i) => {
            const done = !!picks[i];
            return (
              <Press
                key={i}
                onPress={() => go(i)}
                label={`Question ${i + 1}${done ? ', answered' : ''}${flags[i] ? ', flagged' : ''}`}
                style={[styles.cell, { borderColor: i === idx ? theme.text : theme.line, backgroundColor: done ? theme.pill : 'transparent' }]}
              >
                <Text style={[styles.cellText, { color: done ? theme.text : theme.faint }]}>{i + 1}</Text>
                {flags[i] ? <Ionicons name="flag" size={11} color="#D9A85B" style={styles.cellFlag} /> : null}
              </Press>
            );
          })}
        </View>
        <Press onPress={finish} label={rush ? 'Finish rush' : 'Finish module'} style={[styles.primary, { backgroundColor: theme.inverse }]}>
          <Text style={[styles.primaryText, { color: theme.onInverse }]}>{rush ? 'Finish rush' : 'Finish module'}</Text>
        </Press>
      </ScrollView>
    ) : (
      <View style={styles.runWrap}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.cardScroll} showsVerticalScrollIndicator={false}>
            <Stimulus q={q} tap={tap} />
            <Text style={styles.stem}>{tappableWords(q.question, q.question, 0, tap, 'q-')}</Text>
            <View style={styles.choices}>
              {LETTERS.map((l) => {
                const on = picks[idx] === l;
                return (
                  <View key={l} style={[styles.choice, on && styles.choiceOn]}>
                    <Press onPress={() => pickLetter(l)} label={`Choose ${l}`} hitSlop={10} style={[styles.bubble, on && styles.bubbleOn]}>
                      <Text style={[styles.bubbleText, on && styles.bubbleTextOn]}>{l}</Text>
                    </Press>
                    <Text style={styles.choiceText}>{tappableWords(q.choices[l], q.choices[l], 0, tap, `${l}-`)}</Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
        <View style={styles.nav}>
          <Press onPress={() => go(idx - 1)} disabled={idx === 0} label="Previous" style={[styles.navBtn, { borderColor: theme.line, opacity: idx === 0 ? 0.4 : 1 }]}>
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </Press>
          <Press onPress={() => setOverview(true)} label="All questions" style={[styles.navMid, { borderColor: theme.line, backgroundColor: theme.pill }]}>
            <Ionicons name="grid-outline" size={17} color={theme.text} />
            <Text style={[styles.navText, { color: theme.text }]}>
              {idx + 1} / {qs.length}
            </Text>
          </Press>
          {idx < qs.length - 1 ? (
            <Press onPress={() => go(idx + 1)} label="Next" style={[styles.navBtn, { borderColor: theme.inverse, backgroundColor: theme.inverse }]}>
              <Ionicons name="chevron-forward" size={20} color={theme.onInverse} />
            </Press>
          ) : (
            <Press onPress={() => setOverview(true)} label="Review and finish" style={[styles.navBtn, { borderColor: theme.inverse, backgroundColor: theme.inverse }]}>
              <Ionicons name="checkmark-done" size={20} color={theme.onInverse} />
            </Press>
          )}
        </View>
      </View>
    );
  } else if (phase === 'result' && result) {
    body = <Results theme={theme} result={result} rush={rush} minutes={minutes} onDone={() => router.back()} onAgain={start} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom }}>
      <View style={styles.head}>
        <Press onPress={quit} label={phase === 'run' ? (rush ? 'Leave rush' : 'Leave mock') : 'Back'} style={styles.back}>
          <Ionicons name={phase === 'run' ? 'close' : 'chevron-back'} size={26} color={theme.text} />
        </Press>
        <Text style={[type.title, styles.title, { color: theme.text }]} numberOfLines={1}>
          {phase === 'run' ? `Question ${idx + 1}` : phase === 'result' ? 'Your result' : rush ? 'Question rush' : 'Mock module'}
        </Text>
        {phase === 'run' ? (
          <View style={styles.headRight}>
            {!overview ? (
              <Press onPress={() => setFlags((f) => f.map((x, i) => (i === idx ? !x : x)))} label={flags[idx] ? 'Remove flag' : 'Flag for review'} style={styles.back}>
                <Ionicons name={flags[idx] ? 'flag' : 'flag-outline'} size={21} color={flags[idx] ? '#D9A85B' : theme.muted} />
              </Press>
            ) : null}
            <View style={[styles.timer, { borderColor: left < warnMs ? CARD.no : theme.line }]}>
              <Text style={[styles.timerText, { color: left < warnMs ? CARD.no : theme.text }]}>{formatTime(Math.ceil(left / 1000))}</Text>
            </View>
          </View>
        ) : null}
      </View>
      {body}
      {toast}
    </View>
  );
}

function Fact({ theme, icon, text }: { theme: Theme; icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={19} color={theme.muted} style={{ marginTop: 1 }} />
      <Text style={[styles.factText, { color: theme.muted }]}>{text}</Text>
    </View>
  );
}

/** The question rush start page: what it is, its own filter (Hard to start with), and earlier scores. */
function RushIntro({ theme, pool, rushes, onStart }: { theme: Theme; pool: number; rushes: MockResult[]; onStart: () => void }) {
  const f = useRushFilter();
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const n = Math.min(RUSH_SIZE, pool);
  const best = rushes.length ? Math.max(...rushes.map(rushScore)) : undefined;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.lead, { color: theme.text }]}>{RUSH_SIZE} questions against the clock, scored from 0 to 100.</Text>
      <View style={styles.facts}>
        <Fact theme={theme} icon="timer-outline" text={`${RUSH_MINUTES} minutes, the test's pace of about ${TARGET_SECONDS} seconds a question; it ends by itself when time is up`} />
        <Fact theme={theme} icon="eye-off-outline" text="No answers until the end. You can skip, go back and flag questions" />
        <Fact theme={theme} icon="trophy-outline" text="Each right answer is worth 10 points; a skipped question counts as wrong" />
      </View>
      <Text style={[styles.section, { color: theme.faint }]}>Question type</Text>
      <View style={styles.chips}>
        {DOMAINS.map((d) => (
          <DotChip key={d.name} theme={theme} label={d.name} color={d.color} active={f.domains.includes(d.name)} onPress={() => setRushFilter({ ...f, domains: toggle(f.domains, d.name) })} />
        ))}
      </View>
      <Text style={[styles.section, { color: theme.faint }]}>Difficulty</Text>
      <View style={styles.chips}>
        {LEVELS.map((l) => (
          <DotChip key={l.key} theme={theme} label={l.label} color={l.color} active={!!f.levels?.includes(l.key)} onPress={() => setRushFilter({ ...f, levels: toggle(f.levels ?? [], l.key) })} />
        ))}
      </View>
      <Text style={[styles.section, { color: theme.faint }]}>Your answers</Text>
      <View style={styles.chips}>
        {STATUSES.map((s) => (
          <DotChip key={s.key} theme={theme} label={s.label} color={s.color} active={f.statuses.includes(s.key)} onPress={() => setRushFilter({ ...f, statuses: toggle(f.statuses, s.key) })} />
        ))}
      </View>
      <View style={styles.poolRow}>
        <Text style={[styles.poolText, { color: pool ? theme.muted : CARD.no }]}>
          {pool === 0
            ? 'No question matches this filter.'
            : pool < RUSH_SIZE
              ? `Only ${pool} ${pool === 1 ? 'question matches' : 'questions match'}; this rush will have ${pool}.`
              : `${pool} questions match · ${filterLabel(f)}`}
        </Text>
        {isFiltered(f) ? (
          <Press onPress={() => setRushFilter(NO_FILTER)} label="Clear filter" style={[styles.clear, { borderColor: theme.line }]}>
            <Text style={[styles.clearText, { color: theme.muted }]}>Clear</Text>
          </Press>
        ) : null}
      </View>
      <Press onPress={onStart} disabled={!pool} label="Start question rush" style={[styles.primary, { backgroundColor: pool ? theme.inverse : theme.pill }]}>
        <Text style={[styles.primaryText, { color: pool ? theme.onInverse : theme.faint }]}>{n === RUSH_SIZE ? 'Start question rush' : `Start rush with ${n}`}</Text>
      </Press>
      {rushes.length ? (
        <View style={styles.history}>
          <Text style={[styles.section, { color: theme.faint }]}>Earlier rushes{best != null ? ` · best ${best}` : ''}</Text>
          {[...rushes].reverse().map((m) => (
            <View key={m.at} style={[styles.historyRow, { borderColor: theme.line }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.historyDate, { color: theme.muted }]}>{new Date(m.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
                {m.filter ? (
                  <Text style={[styles.historyFilter, { color: theme.faint }]} numberOfLines={1}>
                    {m.filter}
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.historyScore, { color: theme.text }]}>{rushScore(m)}</Text>
              <Text style={[styles.historyTime, { color: theme.faint }]}>{formatTime(Math.round(m.ms / 1000))}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

/** The score, the score per question type, then every question with your answer and, when opened, the solution. */
function Results({ theme, result, rush, minutes, onDone, onAgain }: { theme: Theme; result: MockResult; rush: boolean; minutes: number; onDone: () => void; onAgain: () => void }) {
  const [open, setOpen] = useState<number>();
  const right = result.items.filter((x) => x.right).length;
  const items = result.items.map((it) => ({ it, q: questionById(it.id) }));
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.score}>
        {rush ? <Text style={[styles.scoreLabel, { color: theme.faint }]}>Score</Text> : null}
        <Text style={[styles.scoreBig, { color: theme.text }]}>
          {rush ? rushScore(result) : right}
          <Text style={[styles.scoreOf, { color: theme.faint }]}> / {rush ? 100 : result.items.length}</Text>
        </Text>
        <Text style={[styles.scoreSub, { color: theme.muted }]}>
          {rush ? `${right} of ${result.items.length} right` : `${Math.round((right / result.items.length) * 100)}% right`} · {formatTime(Math.round(result.ms / 1000))} of {minutes}:00 used
        </Text>
        {rush && result.filter ? <Text style={[styles.scoreSub, { color: theme.faint }]}>{result.filter}</Text> : null}
      </View>
      <View style={[styles.domains, { borderColor: theme.line }]}>
        {DOMAINS.map((d) => {
          const mine = items.filter((x) => x.q?.domain === d.name);
          if (!mine.length) return null;
          const r = mine.filter((x) => x.it.right).length;
          return (
            <View key={d.name} style={styles.domainRow}>
              <View style={[styles.dot, { backgroundColor: d.color }]} />
              <Text style={[styles.domainName, { color: theme.text }]}>{d.name}</Text>
              <Text style={[styles.domainScore, { color: r === mine.length ? CARD.yes : theme.text }]}>
                {r} / {mine.length}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.section, { color: theme.faint }]}>Every question</Text>
      {items.map(({ it, q }, i) => {
        if (!q) return null;
        const s = Math.round(it.ms / 1000);
        const expanded = open === i;
        return (
          <View key={i} style={[styles.resRow, { borderColor: theme.line }]}>
            <Press hitSlop={0} onPress={() => setOpen(expanded ? undefined : i)} label={`Question ${i + 1}, ${it.right ? 'right' : 'wrong'}`} style={styles.resHead}>
              <Ionicons name={it.right ? 'checkmark-circle' : it.pick ? 'close-circle' : 'remove-circle-outline'} size={20} color={it.right ? CARD.yes : it.pick ? CARD.no : theme.faint} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.resSkill, { color: theme.text }]}>
                  {i + 1}. {q.skill}
                </Text>
                <Text style={[styles.resMeta, { color: theme.muted }]}>
                  {it.pick ? `You chose ${it.pick}` : 'Not answered'} · answer {q.answer} ·{' '}
                  <Text style={{ color: s > TARGET_SECONDS ? '#D9A85B' : theme.muted }}>{formatTime(s)}</Text>
                </Text>
              </View>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={theme.faint} />
            </Press>
            {expanded ? (
              <View style={styles.solution}>
                <Text style={[styles.solText, { color: theme.text }]}>
                  <Text style={{ fontFamily: fonts.bold, color: CARD.yes }}>{q.answer}. </Text>
                  {q.choices[q.answer]}
                </Text>
                <Text style={[styles.solText, { color: theme.muted }]}>{q.explanation}</Text>
                {it.pick && it.pick !== q.answer && q.why[it.pick] ? (
                  <Text style={[styles.solText, { color: theme.muted }]}>
                    <Text style={{ fontFamily: fonts.bold, color: CARD.no }}>Your {it.pick}: </Text>
                    {q.why[it.pick]}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
      <View style={styles.resButtons}>
        <Press onPress={onAgain} label={rush ? 'New rush' : 'New mock'} style={[styles.secondary, { borderColor: theme.line }]}>
          <Text style={[styles.secondaryText, { color: theme.text }]}>{rush ? 'New rush' : 'New mock'}</Text>
        </Press>
        <Press onPress={onDone} label="Done" style={[styles.primary, styles.flex, { backgroundColor: theme.inverse }]}>
          <Text style={[styles.primaryText, { color: theme.onInverse }]}>Done</Text>
        </Press>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, minHeight: 44 },
  title: { flex: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8 },
  timer: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 11, height: 32, justifyContent: 'center' },
  timerText: { fontFamily: fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  page: { padding: 16, paddingBottom: 32, gap: 16 },
  lead: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25 },
  facts: { gap: 12 },
  fact: { flexDirection: 'row', gap: 12 },
  factText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 21.5 },
  primary: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  primaryText: { fontFamily: fonts.bold, fontSize: 16 },
  secondary: { height: 50, borderRadius: 25, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  secondaryText: { fontFamily: fonts.bold, fontSize: 16 },
  flex: { flex: 1 },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 6 },
  history: { gap: 2 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  historyDate: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5 },
  historyFilter: { fontFamily: fonts.medium, fontSize: 12.5, marginTop: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 },
  poolRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  poolText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
  clear: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, height: 32, justifyContent: 'center' },
  clearText: { fontFamily: fonts.semibold, fontSize: 13.5 },
  scoreLabel: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase' },
  historyScore: { fontFamily: fonts.bold, fontSize: 16 },
  historyTime: { width: 56, textAlign: 'right', fontFamily: fonts.medium, fontSize: 13.5, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: 48, height: 48, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  cellText: { fontFamily: fonts.bold, fontSize: 15 },
  cellFlag: { position: 'absolute', top: 3, right: 4 },
  runWrap: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  card: { flex: 1, borderRadius: 22, borderWidth: 1, borderColor: CARD.line, backgroundColor: CARD.face, overflow: 'hidden' },
  cardScroll: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 24, gap: 14 },
  stem: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 22, color: CARD.text, marginTop: 4 },
  choices: { gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: CARD.line, paddingVertical: 11, paddingLeft: 10, paddingRight: 14 },
  choiceOn: { borderColor: CARD.text, backgroundColor: '#252527' },
  bubble: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: CARD.muted, alignItems: 'center', justifyContent: 'center' },
  bubbleOn: { backgroundColor: CARD.text, borderColor: CARD.text },
  bubbleText: { fontFamily: fonts.bold, fontSize: 14, color: CARD.text },
  bubbleTextOn: { color: CARD.face },
  choiceText: { flex: 1, fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22.5, color: CARD.text, paddingTop: 3 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  navBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  navMid: { flex: 1, height: 52, borderRadius: 26, borderWidth: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  navText: { fontFamily: fonts.bold, fontSize: 15.5, fontVariant: ['tabular-nums'] },
  score: { alignItems: 'center', gap: 4, paddingVertical: 8 },
  scoreBig: { fontFamily: fonts.heavy, fontSize: 56, lineHeight: 62, letterSpacing: -1 },
  scoreOf: { fontFamily: fonts.bold, fontSize: 26 },
  scoreSub: { fontFamily: fonts.medium, fontSize: 14.5 },
  domains: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  domainRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  domainName: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5 },
  domainScore: { fontFamily: fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  resRow: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  resHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  resSkill: { fontFamily: fonts.semibold, fontSize: 15 },
  resMeta: { fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  solution: { gap: 8, paddingLeft: 32, paddingTop: 10 },
  solText: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21 },
  resButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
});
