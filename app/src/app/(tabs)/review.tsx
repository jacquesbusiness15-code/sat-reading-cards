import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardBehind, FlashCard, type FlashCardHandle } from '../../components/FlashCard';
import { Notice, Press } from '../../components/ui';
import { sourceTitle } from '../../lib/texts';
import { addDays, answerCard, dueCards, localDay, useVocab } from '../../lib/vocab';
import { CARD, fonts, type Theme, type, useTheme } from '../../theme';

/** "tomorrow", "in 4 days", or the date. */
export function dueLabel(due: string, today: string): string {
  if (due <= today) return 'Due today';
  if (due === addDays(today, 1)) return 'Tomorrow';
  for (let n = 2; n <= 6; n++) if (due === addDays(today, n)) return `In ${n} days`;
  const [y, m, d] = due.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Review: the flashcards that are due today. */
export default function Review() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const cards = useVocab();
  const today = localDay();
  const handle = useRef<FlashCardHandle>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  // When each card was last answered here, so one sent back with "Again" waits behind the others.
  const [seen, setSeen] = useState<Record<string, number>>({});
  const [count, setCount] = useState({ known: 0, again: 0 });

  const queue = useMemo(
    () => dueCards(cards, today).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0)),
    [cards, today, seen],
  );
  const card = queue[0];
  const answered = count.known + count.again;

  const onAnswer = (known: boolean) => {
    if (!card) return;
    answerCard(card, known, today);
    setSeen((s) => ({ ...s, [card.id]: answered + 1 }));
    setCount((c) => (known ? { ...c, known: c.known + 1 } : { ...c, again: c.again + 1 }));
  };
  const onLayout = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const cardW = Math.max(0, area.w - 32);
  // As tall as the screen allows (the back needs the room), but not a long strip on a tablet.
  const cardH = Math.max(0, Math.min(area.h - 38, cardW * 1.9));

  let body;
  if (!cards.length) {
    body = (
      <Notice
        theme={theme}
        title="No words yet"
        body="Open a passage and tap a word you want to learn. It lands here as a flashcard with its meaning and the sentence you found it in."
        action={<Button theme={theme} label="Choose a passage" onPress={() => router.navigate('/')} />}
      />
    );
  } else if (!card) {
    const next = [...cards].sort((a, b) => (a.due < b.due ? -1 : 1))[0];
    body = (
      <Notice
        theme={theme}
        title={answered ? 'Session complete' : 'Nothing due today'}
        body={`${answered ? `${count.known} known, ${count.again} repeated. ` : ''}${next ? `Your next card comes back ${dueLabel(next.due, today).toLowerCase()}.` : ''}`}
        action={<Button theme={theme} label="Read a passage" onPress={() => router.navigate('/')} />}
      />
    );
  } else {
    body = (
      <>
        <View style={styles.deck} onLayout={onLayout}>
          {cardW > 0 ? (
            <View style={{ width: cardW, height: cardH }}>
              {queue.length > 1 ? <CardBehind /> : null}
              <FlashCard key={`${card.id}-${answered}`} ref={handle} card={card} source={sourceTitle(card.textId)} onAnswer={onAnswer} />
            </View>
          ) : null}
        </View>
        <View style={styles.buttons}>
          <RoundButton theme={theme} icon="close" label="Again" onPress={() => handle.current?.swipe(false)} />
          <RoundButton theme={theme} icon="sync" small label="Turn over" onPress={() => handle.current?.flip()} />
          <RoundButton theme={theme} icon="checkmark" label="Knew it" onPress={() => handle.current?.swipe(true)} />
        </View>
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 12 }}>
      <View style={styles.head}>
        <Text style={[type.title, { color: theme.text }]}>Review</Text>
        {card ? (
          <Text style={[styles.counter, { color: theme.faint }]}>
            {queue.length} due{count.known ? ` · ${count.known} known` : ''}
          </Text>
        ) : null}
      </View>
      {body}
    </View>
  );
}

function Button({ theme, label, onPress }: { theme: Theme; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={[styles.button, { backgroundColor: theme.inverse }]}>
      <Text style={[styles.buttonText, { color: theme.onInverse }]}>{label}</Text>
    </Press>
  );
}

function RoundButton({ theme, icon, label, onPress, small }: { theme: Theme; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; small?: boolean }) {
  const size = small ? 46 : 58;
  const tint = icon === 'checkmark' ? CARD.yes : icon === 'close' ? CARD.no : theme.muted;
  return (
    <Press onPress={onPress} label={label} style={[styles.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.pill, borderColor: theme.line }]}>
      <Ionicons name={icon} size={small ? 20 : 26} color={tint} />
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16 },
  counter: { fontFamily: fonts.medium, fontSize: 13.5 },
  deck: { flex: 1, alignItems: 'center', paddingTop: 12 },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, paddingTop: 10, paddingBottom: 18 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  button: { alignSelf: 'flex-start', borderRadius: 22, paddingHorizontal: 20, paddingVertical: 12, marginTop: 12 },
  buttonText: { fontFamily: fonts.bold, fontSize: 15 },
});
