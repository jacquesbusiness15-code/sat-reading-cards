import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuestionCard, type QuestionCardHandle } from '../../components/QuestionCard';
import { useToast } from '../../components/Toast';
import { useWordTap } from '../../components/useWordTap';
import { IconButton, Notice, Press } from '../../components/ui';
import { FilterPill, FilterSheet } from '../../components/PracticeFilter';
import { answerQuestion, clearOpenQuestion, formatTime, logAttempts, TARGET_SECONDS, dueQuestions, isFiltered, matchesFilter, nextDue, useOpenQuestion, usePractice, usePracticeFilter } from '../../lib/practice';
import { question, questions, type Letter } from '../../lib/texts';
import { localDay } from '../../lib/vocab';
import { CARD, fonts, type Theme, type, useTheme } from '../../theme';
import { dueLabel } from './review';

/** Practice: SAT Reading and Writing questions as flashcards. Choose, check, then "Got it" or "Again". */
export default function Practice() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const progress = usePractice();
  const today = localDay();
  const handle = useRef<QuestionCardHandle>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  // When each question was last answered here, so one sent back with "Again" waits behind the others.
  const [seen, setSeen] = useState<Record<string, number>>({});
  const [count, setCount] = useState({ known: 0, again: 0 });
  const [pick, setPick] = useState<Letter>();
  const [checked, setChecked] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const { toast, show, hide } = useToast(18);
  // A question opened from "Your questions": shown first, due or not, until it is answered.
  const opened = useOpenQuestion();
  const [focus, setFocus] = useState<string>();
  useEffect(() => {
    if (!opened) return;
    setFocus(opened);
    setPick(undefined);
    setChecked(false);
    setFlipped(false);
    clearOpenQuestion();
  }, [opened]);

  const filter = usePracticeFilter();
  const [filtering, setFiltering] = useState(false);
  // Questions answered "Got it" in this session: with a Wrong/Right/Not studied filter they would otherwise come straight back.
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const queue = useMemo(() => {
    // Type alone narrows today's due questions; Wrong/Right/Not studied shows every match, due or not, the due ones first.
    const pool = filter.statuses.length ? dueQuestions(progress, '9999-12-31').filter((x) => !gone.has(x.id)) : dueQuestions(progress, today);
    return pool.filter((x) => matchesFilter(x, progress[x.id], filter)).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  }, [progress, today, seen, filter, gone]);
  const picked = question(focus);
  const q = picked ?? queue[0];
  const answered = count.known + count.again;
  // When the current card appeared, for the clock; `usedMs` freezes it once the answer is checked.
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [usedMs, setUsedMs] = useState<number>();
  useEffect(() => {
    setShownAt(Date.now());
    setUsedMs(undefined);
  }, [q?.id, answered]);
  const tap = useWordTap(q, show);

  const onPick = (l: Letter) => {
    setPick(l);
    hide();
    void Haptics.selectionAsync().catch(() => undefined);
  };
  const check = () => {
    if (!q || !pick) return;
    const ms = Date.now() - shownAt;
    setUsedMs(ms);
    logAttempts([{ id: q.id, at: Date.now(), day: today, right: pick === q.answer, ms, mode: 'practice' }]);
    hide();
    setChecked(true);
    setFlipped(true);
    void Haptics.notificationAsync(pick === q.answer ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  };
  const onAnswer = (known: boolean) => {
    if (!q) return;
    hide();
    answerQuestion(q, pick, known, today);
    if (known) setGone((g) => new Set(g).add(q.id));
    setSeen((s) => ({ ...s, [q.id]: answered + 1 }));
    setCount((c) => (known ? { ...c, known: c.known + 1 } : { ...c, again: c.again + 1 }));
    setPick(undefined);
    setChecked(false);
    setFlipped(false);
    setFocus(undefined);
  };
  const turn = () => {
    hide();
    setFlipped((f) => !f);
    void Haptics.selectionAsync().catch(() => undefined);
  };
  const onLayout = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const cardW = Math.max(0, Math.min(area.w - 32, 640));
  const cardH = Math.max(0, area.h - 12);
  const right = !!q && pick === q.answer;

  let body;
  if (!questions.length) {
    body = <Notice theme={theme} title="No questions yet" body="Ask for SAT practice questions in Claude Code." />;
  } else if (!q) {
    const next = nextDue(progress);
    body = (
      <Notice
        theme={theme}
        title={answered ? 'Session complete' : isFiltered(filter) ? 'No questions match' : 'Nothing due today'}
        body={`${answered ? `${count.known} got, ${count.again} to repeat. ` : ''}${isFiltered(filter) ? 'Change the filter to see more questions.' : next ? `Your next question comes back ${dueLabel(next, today).toLowerCase()}.` : ''}`}
        action={
          <Press onPress={() => router.navigate('/review')} style={[styles.button, { backgroundColor: theme.inverse }]}>
            <Text style={[styles.buttonText, { color: theme.onInverse }]}>Review your words</Text>
          </Press>
        }
      />
    );
  } else {
    body = (
      <>
        <View style={styles.deck} onLayout={onLayout}>
          {cardW > 0 ? (
            <View style={{ width: cardW, height: cardH }}>
              <QuestionCard key={`${q.id}-${answered}`} ref={handle} question={q} pick={pick} onPick={onPick} flipped={flipped} checked={checked} tap={tap} onAnswer={onAnswer} />
            </View>
          ) : null}
        </View>
        <View style={styles.buttons}>
          {checked ? (
            <>
              <Answer theme={theme} icon="close" label="Again" tint={CARD.no} strong={!right} onPress={() => handle.current?.swipe(false)} />
              <Press onPress={turn} label={flipped ? 'Show question' : 'Show solution'} style={[styles.flip, { backgroundColor: theme.pill, borderColor: theme.line }]}>
                <Ionicons name="sync" size={22} color={theme.text} />
              </Press>
              <Answer theme={theme} icon="checkmark" label="Got it" tint={CARD.yes} strong={right} onPress={() => handle.current?.swipe(true)} />
            </>
          ) : (
            <Press onPress={check} disabled={!pick} label="Check" style={[styles.check, { backgroundColor: pick ? theme.inverse : theme.pill, borderColor: theme.line }]}>
              <Text style={[styles.checkText, { color: pick ? theme.onInverse : theme.faint }]}>{pick ? `Check ${pick}` : 'Choose an answer'}</Text>
            </Press>
          )}
        </View>
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 12 }}>
      <View style={styles.head}>
        <Text style={[type.title, { color: theme.text }]}>Practice</Text>
        {questions.length ? (
          <View style={styles.headRight}>
            <IconButton theme={theme} icon="flash-outline" label="Question rush" onPress={() => router.push('/rush')} />
            <IconButton theme={theme} icon="timer-outline" label="Mock module" onPress={() => router.push('/mock')} />
            <IconButton theme={theme} icon="stats-chart-outline" label="Your stats" onPress={() => router.push('/stats')} />
            <IconButton theme={theme} icon="list" label="Your questions" onPress={() => router.push('/questions')} />
          </View>
        ) : null}
      </View>
      {questions.length ? (
        <View style={styles.filterRow}>
          <View style={styles.filterPill}>
            <FilterPill onPress={() => setFiltering(true)} />
          </View>
          {q ? (
            <View style={styles.status}>
              <Text style={[styles.counter, { color: theme.faint }]} numberOfLines={1}>
                {picked && !queue.some((x) => x.id === picked.id) ? 'From your list' : `${queue.length} ${filter.statuses.length ? 'to go' : 'due'}${count.known ? ` · ${count.known} got` : ''}`}
              </Text>
              <Clock theme={theme} since={shownAt} stopped={usedMs} />
            </View>
          ) : null}
        </View>
      ) : null}
      {body}
      {toast}
      {filtering ? <FilterSheet onClose={() => setFiltering(false)} /> : null}
    </View>
  );
}

/** Time on the current question; amber once past the real test's pace (71 seconds a question). */
function Clock({ theme, since, stopped }: { theme: Theme; since: number; stopped?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (stopped != null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [since, stopped]);
  const s = Math.max(0, Math.floor((stopped ?? now - since) / 1000));
  const slow = s > TARGET_SECONDS;
  const color = slow ? '#D9A85B' : theme.faint;
  return (
    <View style={styles.clock} accessibilityLabel={`${s} seconds on this question`}>
      <Ionicons name="time-outline" size={15} color={color} />
      <Text style={[styles.clockText, { color }]}>{formatTime(s)}</Text>
    </View>
  );
}

/** "Again" or "Got it" under the turned card; the one that matches your answer is filled in. */
function Answer({ theme, icon, label, tint, strong, onPress }: { theme: Theme; icon: keyof typeof Ionicons.glyphMap; label: string; tint: string; strong: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} label={label} style={[styles.answer, { borderColor: strong ? tint : theme.line, backgroundColor: strong ? `${tint}26` : theme.pill }]}>
      <Ionicons name={icon} size={20} color={tint} />
      <Text style={[styles.answerText, { color: theme.text }]}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10 },
  filterPill: { flexShrink: 1 },
  status: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clockText: { fontFamily: fonts.semibold, fontSize: 13.5, fontVariant: ['tabular-nums'] },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counter: { fontFamily: fonts.medium, fontSize: 13.5 },
  deck: { flex: 1, alignItems: 'center', paddingTop: 12 },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14 },
  check: { flex: 1, maxWidth: 420, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  checkText: { fontFamily: fonts.bold, fontSize: 16 },
  flip: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  answer: { flex: 1, maxWidth: 200, height: 52, borderRadius: 26, borderWidth: 1.5, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  answerText: { fontFamily: fonts.bold, fontSize: 16 },
  button: { alignSelf: 'flex-start', borderRadius: 22, paddingHorizontal: 20, paddingVertical: 12, marginTop: 12 },
  buttonText: { fontFamily: fonts.bold, fontSize: 15 },
});
