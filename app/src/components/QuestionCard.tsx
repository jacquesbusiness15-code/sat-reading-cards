import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Fragment, useEffect, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { domainColor, HARD_COLOR } from '../lib/practice';
import { Chart } from './Chart';
import { LETTERS, type Letter, type Question } from '../lib/texts';
import { CARD, fonts } from '../theme';
import { Press } from './ui';
import { tappableWords, type WordTap } from './Words';

/** How far the back is dragged before letting go throws it, and how fast a fling throws it from anywhere. */
const THROW = 110;
const FLING = 800;
const MAX_SCALE = 1.3;

export interface QuestionCardHandle {
  /** Throws the card as if swiped (for the buttons under it). */
  swipe(known: boolean): void;
}

const buzz = (known: boolean) => void Haptics.impactAsync(known ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);

/**
 * A practice question as a flashcard. Front: the text, the question and the four choices; tap a letter to choose,
 * tap any word to save it. Back (once `flipped`): right or wrong, the answer, and why each other choice is a trap.
 * Once `checked`, the choice is locked, the front marks the answer, the card can be turned either way, and a swipe
 * right means "Got it", left "Again".
 */
export function QuestionCard({
  question: q,
  pick,
  onPick,
  flipped,
  checked,
  tap,
  onAnswer,
  ref,
}: {
  question: Question;
  pick?: Letter;
  onPick: (letter: Letter) => void;
  flipped: boolean;
  checked: boolean;
  tap: WordTap;
  onAnswer: (known: boolean) => void;
  ref?: Ref<QuestionCardHandle>;
}) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const gone = useSharedValue(false);

  useEffect(() => {
    turn.value = withTiming(flipped ? 180 : 0, { duration: 380 });
  }, [flipped, turn]);

  const finish = (known: boolean) => onAnswer(known);
  const fly = (known: boolean) => {
    'worklet';
    if (gone.value) return;
    gone.value = true;
    runOnJS(buzz)(known);
    x.value = withTiming((known ? 1 : -1) * width * 1.5, { duration: 250 }, () => runOnJS(finish)(known));
  };
  useImperativeHandle(ref, () => ({ swipe: (known) => fly(known) }));

  // Only an answered card can be thrown; vertical drags scroll it.
  const pan = Gesture.Pan()
    .enabled(checked)
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY * 0.2;
    })
    .onEnd((e) => {
      const throwIt = Math.abs(e.translationX) > THROW || (Math.abs(e.velocityX) > FLING && Math.sign(e.velocityX) === Math.sign(e.translationX));
      if (throwIt) fly(e.translationX > 0);
      else {
        x.value = withSpring(0, { damping: 16, stiffness: 180 });
        y.value = withSpring(0, { damping: 16, stiffness: 180 });
      }
    });

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${x.value / 24}deg` }] }));
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 90 ? 1 : 0, transform: [{ perspective: 1400 }, { rotateY: `${turn.value}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value >= 90 ? 1 : 0, transform: [{ perspective: 1400 }, { rotateY: `${turn.value + 180}deg` }] }));
  const yes = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, THROW], [0, 1], 'clamp') }));
  const no = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-THROW, 0], [1, 0], 'clamp') }));

  const right = pick === q.answer;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, moving]}>
        <Animated.View style={[styles.face, front]} pointerEvents={flipped ? 'none' : 'auto'}>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TypeTag q={q} />
            <Stimulus q={q} tap={tap} />
            <Text style={styles.stem} maxFontSizeMultiplier={MAX_SCALE}>
              {tappableWords(q.question, q.question, 0, tap, 'q-')}
            </Text>
            <View style={styles.choices}>
              {LETTERS.map((l) => {
                const on = pick === l;
                const mark = checked && (l === q.answer ? CARD.yes : on ? CARD.no : undefined);
                return (
                  <View key={l} style={[styles.choice, on && styles.choiceOn, mark ? { borderColor: mark } : null]}>
                    <Press
                      onPress={() => onPick(l)}
                      disabled={checked}
                      label={`Choose ${l}`}
                      style={[styles.bubble, on && styles.bubbleOn, mark ? { borderColor: mark, backgroundColor: on ? mark : 'transparent' } : null]}
                      hitSlop={10}
                    >
                      <Text style={[styles.bubbleText, on && styles.bubbleTextOn]} maxFontSizeMultiplier={MAX_SCALE}>
                        {l}
                      </Text>
                    </Press>
                    <Text style={styles.choiceText} maxFontSizeMultiplier={MAX_SCALE}>
                      {tappableWords(q.choices[l], q.choices[l], 0, tap, `${l}-`)}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.foot} maxFontSizeMultiplier={MAX_SCALE}>
              {checked ? 'Flip the card to see the solution again' : 'Tap a letter to choose · tap any word to save it'}
            </Text>
          </ScrollView>
        </Animated.View>

        <Animated.View style={[styles.face, back]} pointerEvents={flipped ? 'auto' : 'none'}>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TypeTag q={q} />
            <Text style={[styles.verdict, { color: right ? CARD.yes : CARD.no }]} maxFontSizeMultiplier={MAX_SCALE}>
              {right ? 'Correct' : 'Not quite'}
            </Text>
            <Text style={styles.picked} maxFontSizeMultiplier={MAX_SCALE}>
              {pick ? `You chose ${pick} · ` : ''}Answer {q.answer}
            </Text>
            <View style={styles.answer}>
              <Text style={styles.answerLetter} maxFontSizeMultiplier={MAX_SCALE}>
                {q.answer}
              </Text>
              <Text style={styles.answerText} maxFontSizeMultiplier={MAX_SCALE}>
                {q.choices[q.answer]}
              </Text>
            </View>
            <Text style={styles.body} maxFontSizeMultiplier={MAX_SCALE}>
              {q.explanation}
            </Text>
            <Text style={[styles.hint, { marginTop: 6 }]} maxFontSizeMultiplier={MAX_SCALE}>
              WHY THE OTHERS ARE WRONG
            </Text>
            {LETTERS.filter((l) => l !== q.answer).map((l) => (
              <View key={l} style={[styles.trap, l === pick && styles.trapPicked]}>
                <Text style={styles.trapHead} maxFontSizeMultiplier={MAX_SCALE}>
                  <Text style={[styles.trapLetter, l === pick && { color: CARD.no }]}>{l} </Text>
                  {q.choices[l]}
                </Text>
                <Text style={styles.trapWhy} maxFontSizeMultiplier={MAX_SCALE}>
                  {q.why[l]}
                </Text>
              </View>
            ))}
          </ScrollView>
        </Animated.View>

        <Animated.View style={[styles.stamp, styles.stampYes, yes]} pointerEvents="none">
          <Text style={[styles.stampText, { color: CARD.yes }]}>Got it</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampNo, no]} pointerEvents="none">
          <Text style={[styles.stampText, { color: CARD.no }]}>Again</Text>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

/** The question's text: paragraphs, "Text 1"/"Text 2", or a student's notes, plus a table if it has one. */
export function Stimulus({ q, tap }: { q: Question; tap: WordTap }) {
  const notes = q.blocks.some((b) => b.kind === 'note');
  return (
    <View style={notes ? styles.notes : styles.blocks}>
      {q.blocks.map((b, i) => (
        <View key={i} style={b.kind === 'note' ? styles.note : undefined}>
          {b.label ? (
            <Text style={styles.label} maxFontSizeMultiplier={MAX_SCALE}>
              {b.label}
            </Text>
          ) : null}
          {b.kind === 'note' ? <Text style={styles.dot}>•</Text> : null}
          <Text style={[styles.passage, b.kind === 'note' && { flex: 1 }]} maxFontSizeMultiplier={MAX_SCALE}>
            {underlined(b.text, tap, `b${i}-`)}
          </Text>
        </View>
      ))}
      {q.table ? <Table table={q.table} /> : null}
      {q.chart ? (
        <View style={styles.chart}>
          <Chart chart={q.chart} colors={CARD} maxScale={MAX_SCALE} />
        </View>
      ) : null}
    </View>
  );
}

/** Tappable words, with the parts written in [[ ]] underlined. */
function underlined(text: string, tap: WordTap, key: string): ReactNode[] {
  const full = text.replace(/\[\[|\]\]/g, '');
  const out: ReactNode[] = [];
  let offset = 0;
  text.split(/(\[\[[\s\S]*?\]\])/).forEach((part, i) => {
    if (!part) return;
    const under = part.startsWith('[[') && part.endsWith(']]');
    const plain = under ? part.slice(2, -2) : part;
    const words = tappableWords(plain, full, offset, tap, `${key}${i}-`);
    out.push(
      under ? (
        <Text key={i} style={styles.underline}>
          {words}
        </Text>
      ) : (
        <Fragment key={i}>{words}</Fragment>
      ),
    );
    offset += plain.length;
  });
  return out;
}

function Table({ table }: { table: NonNullable<Question['table']> }) {
  return (
    <View style={styles.table}>
      <Text style={styles.tableTitle} maxFontSizeMultiplier={MAX_SCALE}>
        {table.title}
      </Text>
      {[table.columns, ...table.rows].map((row, r) => (
        <View key={r} style={[styles.tableRow, r === 0 && styles.tableHead]}>
          {row.map((cell, c) => (
            <Text key={c} style={[styles.cell, c === 0 && styles.cellFirst, r === 0 && styles.cellHead]} maxFontSizeMultiplier={MAX_SCALE}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The question type (one of the four SAT areas) in its colour, and the skill under it. */
export function TypeTag({ q }: { q: Question }) {
  const color = domainColor(q.domain);
  return (
    <View style={styles.tag}>
      <View style={styles.tagRow}>
        <View style={[styles.tagPill, { borderColor: `${color}66`, backgroundColor: `${color}1F` }]}>
          <View style={[styles.tagDot, { backgroundColor: color }]} />
          <Text style={[styles.tagText, { color }]} maxFontSizeMultiplier={MAX_SCALE}>
            {q.domain}
          </Text>
        </View>
        {q.hard ? (
          <View style={[styles.tagPill, { borderColor: HARD_COLOR, backgroundColor: `${HARD_COLOR}26` }]}>
            <Ionicons name="flame" size={12} color={HARD_COLOR} />
            <Text style={[styles.tagText, { color: HARD_COLOR }]} maxFontSizeMultiplier={MAX_SCALE}>
              Hard
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.hint} maxFontSizeMultiplier={MAX_SCALE}>
        {q.skill.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { gap: 8, alignItems: 'flex-start' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  tagDot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontFamily: fonts.bold, fontSize: 12.5 },
  wrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  face: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: CARD.line,
    backgroundColor: CARD.face,
    overflow: 'hidden',
    backfaceVisibility: 'hidden',
  },
  scroll: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 26, gap: 14 },
  hint: { fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: 0.9, color: CARD.faint },
  blocks: { gap: 12 },
  notes: { gap: 6 },
  note: { flexDirection: 'row', gap: 8 },
  dot: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: CARD.muted },
  label: { fontFamily: fonts.bold, fontSize: 13, color: CARD.muted, marginBottom: 2 },
  passage: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24.5, color: CARD.text },
  underline: { textDecorationLine: 'underline' },
  stem: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 22, color: CARD.text, marginTop: 4 },
  choices: { gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: CARD.line, paddingVertical: 11, paddingLeft: 10, paddingRight: 14 },
  choiceOn: { borderColor: CARD.text, backgroundColor: '#252527' },
  bubble: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: CARD.muted, alignItems: 'center', justifyContent: 'center' },
  bubbleOn: { backgroundColor: CARD.text, borderColor: CARD.text },
  bubbleText: { fontFamily: fonts.bold, fontSize: 14, color: CARD.text },
  bubbleTextOn: { color: CARD.face },
  choiceText: { flex: 1, fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22.5, color: CARD.text, paddingTop: 3 },
  foot: { fontFamily: fonts.medium, fontSize: 12.5, color: CARD.faint, textAlign: 'center' },
  verdict: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 37, letterSpacing: -0.6 },
  picked: { fontFamily: fonts.semibold, fontSize: 14, color: CARD.muted, marginTop: -8 },
  answer: { flexDirection: 'row', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: CARD.yes, backgroundColor: '#1F2A22', paddingHorizontal: 14, paddingVertical: 12 },
  answerLetter: { fontFamily: fonts.heavy, fontSize: 17, lineHeight: 23, color: CARD.yes },
  answerText: { flex: 1, fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 22.5, color: CARD.text },
  body: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 23, color: CARD.text },
  trap: { gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CARD.line, paddingTop: 10 },
  trapPicked: { borderLeftWidth: 2, borderLeftColor: CARD.no, paddingLeft: 10 },
  trapHead: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: CARD.muted },
  trapLetter: { fontFamily: fonts.bold, color: CARD.text },
  trapWhy: { fontFamily: fonts.medium, fontSize: 14.5, lineHeight: 21, color: CARD.text },
  chart: { borderRadius: 12, borderWidth: 1, borderColor: CARD.line, padding: 10, marginTop: 4 },
  table: { borderRadius: 12, borderWidth: 1, borderColor: CARD.line, overflow: 'hidden', marginTop: 4 },
  tableTitle: { fontFamily: fonts.semibold, fontSize: 13, color: CARD.muted, paddingHorizontal: 10, paddingVertical: 8 },
  tableRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CARD.line },
  tableHead: { backgroundColor: '#252527' },
  cell: { flex: 1, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: CARD.text, paddingHorizontal: 8, paddingVertical: 7, textAlign: 'right' },
  cellFirst: { flex: 0.8, textAlign: 'left' },
  cellHead: { fontFamily: fonts.semibold, fontSize: 12, color: CARD.muted },
  stamp: { position: 'absolute', top: 22, borderWidth: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: CARD.face },
  stampYes: { left: 20, borderColor: CARD.yes, transform: [{ rotate: '-10deg' }] },
  stampNo: { right: 20, borderColor: CARD.no, transform: [{ rotate: '10deg' }] },
  stampText: { fontFamily: fonts.heavy, fontSize: 20, letterSpacing: 0.4, textTransform: 'uppercase' },
});
