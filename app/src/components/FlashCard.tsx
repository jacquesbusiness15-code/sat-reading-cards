import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useImperativeHandle, useState, type Ref } from 'react';
import { PixelRatio, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { say } from '../lib/speak';
import type { VocabCard } from '../lib/srs';
import { cardEntry, wordLines } from '../lib/vocab';
import { excerpt } from '../lib/words';
import { CARD, fonts } from '../theme';

/** How far a card is dragged before letting go throws it. */
const THROW = 110;
/** A fling this fast throws it from anywhere. */
const FLING = 800;

export interface FlashCardHandle {
  /** Throws the card as if swiped (for the buttons under it). */
  swipe(known: boolean): void;
  flip(): void;
}

const buzz = (known: boolean) => void Haptics.impactAsync(known ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
const tick = () => void Haptics.selectionAsync().catch(() => undefined);

/** The speaker sits in the top right corner of the card; a tap inside this square says the word instead of turning the card. */
const SPEAK_ZONE = 76;

/** The word on the front; tap to turn it over, swipe right when you knew it, left to see it again. */
export function FlashCard({ card, source, onAnswer, ref }: { card: VocabCard; source?: string; onAnswer: (known: boolean) => void; ref?: Ref<FlashCardHandle> }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const armed = useSharedValue(0);
  const gone = useSharedValue(false);
  const cardWidth = useSharedValue(0);
  const lines = wordLines(cardEntry(card));
  const speak = () => say(card.word);

  const finish = (known: boolean) => onAnswer(known);

  const fly = (known: boolean) => {
    'worklet';
    if (gone.value) return;
    gone.value = true;
    runOnJS(buzz)(known);
    x.value = withTiming((known ? 1 : -1) * width * 1.5, { duration: 250 }, () => runOnJS(finish)(known));
  };
  const flipCard = () => {
    'worklet';
    turn.value = withTiming(turn.value >= 90 ? 0 : 180, { duration: 380 });
    runOnJS(tick)();
  };

  useImperativeHandle(ref, () => ({ swipe: (known) => fly(known), flip: () => flipCard() }));

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY * 0.3;
      // A small tick when the card would be thrown if let go now.
      const side = Math.abs(e.translationX) > THROW ? Math.sign(e.translationX) : 0;
      if (side !== armed.value) {
        armed.value = side;
        if (side) runOnJS(tick)();
      }
    })
    .onEnd((e) => {
      const throwIt = Math.abs(e.translationX) > THROW || (Math.abs(e.velocityX) > FLING && Math.sign(e.velocityX) === Math.sign(e.translationX));
      if (throwIt) {
        fly(e.translationX > 0);
      } else {
        x.value = withSpring(0, { damping: 16, stiffness: 180 });
        y.value = withSpring(0, { damping: 16, stiffness: 180 });
      }
      armed.value = 0;
    });
  const tap = Gesture.Tap().onEnd((e, ok) => {
    if (!ok) return;
    if (cardWidth.value > 0 && e.x > cardWidth.value - SPEAK_ZONE && e.y < SPEAK_ZONE) runOnJS(speak)();
    else flipCard();
  });
  const gesture = Gesture.Race(pan, tap);

  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${x.value / 22}deg` }],
  }));
  const front = useAnimatedStyle(() => ({
    opacity: turn.value < 90 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: turn.value >= 90 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value + 180}deg` }],
  }));
  const yes = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, THROW], [0, 1], 'clamp') }));
  const no = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-THROW, 0], [1, 0], 'clamp') }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.wrap, moving]} onLayout={(e) => (cardWidth.value = e.nativeEvent.layout.width)}>
        <Animated.View style={[styles.face, front]}>
          <Speaker word={card.word} />
          <Text style={styles.hint}>WORD</Text>
          <View style={styles.center}>
            <Text style={styles.word} adjustsFontSizeToFit numberOfLines={2}>
              {card.word}
            </Text>
          </View>
          <View style={styles.tapRow}>
            <Ionicons name="sync-outline" size={15} color={CARD.faint} />
            <Text style={styles.tap}>Tap to turn over</Text>
          </View>
        </Animated.View>
        <Animated.View style={[styles.face, styles.backFace, back]}>
          <Speaker word={card.word} />
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_SCALE}>{card.pos ? card.pos.toUpperCase() : 'MEANING'}</Text>
          <Text style={styles.backWord} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={2}>
            {card.word}
          </Text>
          <View style={styles.answer}>
            <Text style={styles.definition} maxFontSizeMultiplier={MAX_SCALE}>{card.definition}</Text>
          </View>
          {lines.map((l) => (
            <View key={l.label} style={styles.extra}>
              <Text style={styles.extraLabel} maxFontSizeMultiplier={MAX_SCALE}>{l.label.toUpperCase()}</Text>
              <Text style={styles.extraText} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={2}>
                {l.text}
              </Text>
            </View>
          ))}
          <Example sentence={card.sentence} word={card.surface ?? card.word} source={source} />
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampYes, yes]} pointerEvents="none">
          <Text style={[styles.stampText, { color: CARD.yes }]}>Knew it</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.stampNo, no]} pointerEvents="none">
          <Text style={[styles.stampText, { color: CARD.no }]}>Again</Text>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

/** The speaker button; the card's tap gesture handles the touch (see SPEAK_ZONE). */
function Speaker({ word }: { word: string }) {
  return (
    <View style={styles.speak} accessibilityRole="button" accessibilityLabel={`Hear ${word}`}>
      <Ionicons name="volume-high" size={20} color={CARD.text} />
    </View>
  );
}

/** The most words the example shows when there is room. */
const EXAMPLE_WORDS = 26;
/** Card text grows with Android's text size setting up to this factor. */
const MAX_SCALE = 1.3;
/** Average width of a character of the example font, in font sizes (Schibsted Grotesk, a little generous). */
const CHAR_WIDTH = 0.53;

/**
 * The part of the passage sentence around the word, with the word in bold, in the room left at the bottom of
 * the card. On a small phone or with large text there is less room, so the excerpt gets shorter, always around
 * the word, and never cut off in the middle.
 */
function Example({ sentence, word, source }: { sentence?: string; word: string; source?: string }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const scale = Math.min(PixelRatio.getFontScale(), MAX_SCALE);
  const lineHeight = styles.exampleText.lineHeight * scale;
  // The passage title goes at the bottom only when the example still gets two lines; otherwise it is left out.
  const titleHeight = SOURCE_HEIGHT * scale + 12;
  const showSource = !!source && (!sentence || box.h - titleHeight >= 2 * lineHeight + EXAMPLE_PAD);
  const lines = Math.max(1, Math.floor((box.h - EXAMPLE_PAD - (showSource ? titleHeight : 0)) / lineHeight));
  // Characters that fit: lines × characters per line, minus room for words that wrap early and the quote marks.
  const perLine = (box.w - EXAMPLE_INDENT) / (styles.exampleText.fontSize * scale * CHAR_WIDTH);
  const room = lines * perLine * 0.86 - 4;
  let x = excerpt(sentence ?? '', word, EXAMPLE_WORDS);
  for (let n = EXAMPLE_WORDS - 1; n >= 3 && box.h > 0 && (x.before + x.word + x.after).length > room; n--) x = excerpt(sentence ?? '', word, n);
  return (
    // At least two lines, even when that pushes the passage title off the bottom of the card.
    <View style={[styles.fill, { minHeight: sentence ? 2 * lineHeight + EXAMPLE_PAD + 2 : 0 }]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {box.h > 0 && sentence ? (
        <View style={styles.example}>
          <Text style={styles.exampleText} numberOfLines={lines} maxFontSizeMultiplier={MAX_SCALE}>
            “{x.before}
            <Text style={styles.exampleWord}>{x.word}</Text>
            {x.after}”
          </Text>
        </View>
      ) : null}
      {box.h > 0 && showSource ? (
        <Text style={styles.source} maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1}>
          {source}
        </Text>
      ) : null}
    </View>
  );
}

/** The next card, waiting behind the one in front. */
export function CardBehind() {
  return <View style={[styles.wrap, styles.behind]} />;
}

/** Left border plus padding of the example, and the space above it. */
const EXAMPLE_INDENT = 14;
const EXAMPLE_PAD = 4;
/** Line height of the passage title under the example. */
const SOURCE_HEIGHT = 17;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  behind: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: CARD.line,
    backgroundColor: CARD.face,
    opacity: 0.55,
    transform: [{ translateY: 30 }, { scale: 0.94 }],
  },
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
    paddingVertical: 26,
    paddingHorizontal: 24,
    backfaceVisibility: 'hidden',
  },
  backFace: { gap: 12, overflow: 'hidden' },
  speak: { position: 'absolute', top: 16, right: 16, zIndex: 2, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C2C2E' },
  extra: { gap: 2 },
  extraLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.9, color: CARD.faint },
  extraText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: CARD.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.9, color: CARD.faint },
  word: { fontFamily: fonts.heavy, fontSize: 40, lineHeight: 46, letterSpacing: -1, textAlign: 'center', color: CARD.text },
  tapRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tap: { fontFamily: fonts.medium, fontSize: 13.5, color: CARD.faint },
  backWord: { fontFamily: fonts.heavy, fontSize: 28, lineHeight: 33, letterSpacing: -0.5, color: CARD.text, paddingRight: 44 },
  answer: { borderRadius: 16, borderWidth: 1, borderColor: CARD.line, backgroundColor: '#252527', paddingHorizontal: 16, paddingVertical: 14 },
  definition: { fontFamily: fonts.medium, fontSize: 17.5, lineHeight: 25, color: CARD.text },
  fill: { flex: 1, minHeight: 0 },
  example: { borderLeftWidth: 2, borderLeftColor: CARD.line, paddingLeft: EXAMPLE_INDENT - 2, marginTop: EXAMPLE_PAD },
  exampleText: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21.5, color: CARD.muted },
  exampleWord: { fontFamily: fonts.bold, color: CARD.text },
  source: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: SOURCE_HEIGHT, color: CARD.faint, marginTop: 'auto' },
  stamp: { position: 'absolute', top: 26, borderWidth: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: CARD.face },
  stampYes: { left: 22, borderColor: CARD.yes, transform: [{ rotate: '-10deg' }] },
  stampNo: { right: 22, borderColor: CARD.no, transform: [{ rotate: '10deg' }] },
  stampText: { fontFamily: fonts.heavy, fontSize: 20, letterSpacing: 0.4, textTransform: 'uppercase' },
});
