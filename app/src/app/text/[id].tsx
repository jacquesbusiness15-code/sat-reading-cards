import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../../components/Toast';
import { Notice, Press } from '../../components/ui';
import { tappableWords, type WordTap } from '../../components/Words';
import { markOpened, setSettings, TEXT_SIZES, useSettings } from '../../lib/settings';
import { passage, passages } from '../../lib/texts';
import { tapWord, useMarked, useVocab, wordLines } from '../../lib/vocab';
import { fonts, type, useArticleTheme } from '../../theme';

/** A passage, laid out like an Instantly article; every word in it can be tapped to save it as a flashcard. */
export default function Reader() {
  const theme = useArticleTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const settings = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const text = passage(id);
  const { marked, related } = useMarked(text);
  const cards = useVocab();
  const { toast, show } = useToast(insets.bottom + 18);
  const textId = text?.id;

  useEffect(() => {
    if (textId) markOpened(textId);
  }, [textId]);

  const onWord = useCallback(
    (word: string, sentence: string) => {
      if (!textId) return;
      const hit = tapWord(word, sentence, textId);
      if (hit.kind === 'basic') {
        show({ title: word, tag: 'basic word', speak: word, lines: hit.de ? [{ label: 'German', text: hit.de }] : undefined });
        return;
      }
      void Haptics.impactAsync(hit.kind === 'added' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft).catch(() => undefined);
      show({
        title: hit.entry.lemma,
        tag: hit.kind === 'added' ? `${hit.entry.pos} · added` : hit.entry.pos,
        body: hit.entry.definition,
        lines: wordLines(hit.entry),
        speak: hit.entry.lemma,
        icon: hit.kind === 'added' ? 'add-circle' : 'bookmark',
      });
    },
    [textId, show],
  );
  const tap: WordTap = useMemo(() => ({ onWord, marked, related, markColor: theme.accent }), [onWord, marked, related, theme.accent]);

  const mine = useMemo(() => cards.filter((c) => c.textId === textId), [cards, textId]);
  const index = text ? passages.indexOf(text) : -1;
  const next = index >= 0 ? passages[index + 1] : undefined;
  const prev = index > 0 ? passages[index - 1] : undefined;
  const goTo = (to: string) => router.replace({ pathname: '/text/[id]', params: { id: to } });
  const size = TEXT_SIZES[settings.textSize];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Press onPress={() => router.back()} label="Back" style={styles.headerBtn}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Press>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {text?.subject ?? ''}
        </Text>
        <View style={styles.headerRight}>
          <Press
            onPress={() => setSettings({ textSize: ((settings.textSize + 1) % TEXT_SIZES.length) as 0 | 1 | 2 })}
            label="Text size"
            style={styles.headerBtn}
          >
            <Ionicons name="text" size={21} color={theme.text} />
          </Press>
          <Press onPress={() => router.navigate('/review')} label="Review flashcards" style={styles.headerBtn}>
            <Ionicons name="albums-outline" size={22} color={theme.text} />
          </Press>
        </View>
      </View>

      {!text ? (
        <Notice theme={theme} title="This passage is not in the app" body="It may have been replaced by a newer version." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
          <Animated.View key={text.id} entering={FadeInDown.duration(260)} style={styles.column}>
            <Text style={[type.title, { color: theme.text }]}>{text.title}</Text>
            <View style={styles.byline}>
              <View style={[styles.avatar, { backgroundColor: theme.pill }]}>
                <Ionicons name="book" size={15} color={theme.text} />
              </View>
              <View style={styles.meta}>
                <Text style={[styles.metaStrong, { color: theme.text }]}>
                  {text.words} words · about {Math.max(1, Math.round(text.words / 130))} min
                </Text>
                <Text style={[styles.metaText, { color: theme.faint }]}>
                  {mine.length ? `${mine.length} ${mine.length === 1 ? 'word' : 'words'} saved` : 'Tap any word to save it'}
                </Text>
              </View>
            </View>

            <View style={[styles.rule, { backgroundColor: theme.line }]} />

            {text.paragraphs.map((p, i) => (
              // Rebuilt whenever the marking changes, so Android redraws every underline in a long paragraph.
              <Text key={`${i}-${marked.size}-${related.size}`} style={[type.body, { color: theme.text, fontSize: size.fontSize, lineHeight: size.lineHeight }]}>
                {tappableWords(p, p, 0, tap, `${i}-`)}
              </Text>
            ))}

            {mine.length ? (
              <View style={styles.block}>
                <Text style={[type.heading, { color: theme.text }]}>Your words</Text>
                {mine.map((c) => (
                  <View key={c.id} style={[styles.word, { borderColor: theme.line }]}>
                    <View style={styles.wordHead}>
                      <Text style={[styles.wordName, { color: theme.text }]}>{c.word}</Text>
                      {c.pos ? <Text style={[styles.wordPos, { color: theme.faint }]}>{c.pos}</Text> : null}
                    </View>
                    <Text style={[styles.wordDef, { color: theme.muted }]}>{c.definition}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {next || prev ? (
              <View style={styles.nav}>
                {next ? (
                  <Press onPress={() => goTo(next.id)} style={[styles.next, { backgroundColor: theme.pill }]} label="Next passage" hitSlop={0}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[styles.nextLabel, { color: theme.muted }]}>Next passage</Text>
                      <Text style={[styles.nextTitle, { color: theme.text }]} numberOfLines={2}>
                        {next.title}
                      </Text>
                    </View>
                    <Ionicons name="arrow-down" size={22} color={theme.text} />
                  </Press>
                ) : null}
                {prev ? (
                  <Press onPress={() => goTo(prev.id)} style={styles.prev} label="Previous passage">
                    <Ionicons name="arrow-up" size={16} color={theme.muted} />
                    <Text style={[styles.nextLabel, { color: theme.muted }]}>Previous passage</Text>
                  </Press>
                ) : null}
              </View>
            ) : null}
          </Animated.View>
        </ScrollView>
      )}
      {toast}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 16, paddingLeft: 40 },
  headerRight: { flexDirection: 'row', minWidth: 40, justifyContent: 'flex-end', alignItems: 'center' },
  column: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, gap: 18 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: -6 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  meta: { flex: 1, gap: 2 },
  metaStrong: { fontFamily: fonts.semibold, fontSize: 14 },
  metaText: { fontFamily: fonts.medium, fontSize: 13.5 },
  rule: { height: StyleSheet.hairlineWidth },
  block: { gap: 10, marginTop: 6 },
  word: { gap: 3, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  wordHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  wordName: { fontFamily: fonts.semibold, fontSize: 15.5 },
  wordPos: { fontFamily: fonts.medium, fontSize: 13, fontStyle: 'italic' },
  wordDef: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  nav: { gap: 10, marginTop: 8 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16 },
  nextLabel: { fontFamily: fonts.semibold, fontSize: 13 },
  nextTitle: { fontFamily: fonts.bold, fontSize: 16.5, lineHeight: 21 },
  prev: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
});
