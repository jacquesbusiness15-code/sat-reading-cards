import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice, Press } from '../../components/ui';
import { passage } from '../../lib/texts';
import { say } from '../../lib/speak';
import { cardEntry, INTERVALS, localDay, removeCard, useVocab, wordLines, type VocabCard } from '../../lib/vocab';
import { CARD, fonts, type Theme, type, useTheme } from '../../theme';
import { excerpt } from '../../lib/words';
import { dueLabel } from './review';

/** Words: every saved word with its meaning and how far along it is. */
export default function Words() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const cards = useVocab();
  const today = localDay();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const sorted = [...cards].sort((a, b) => b.addedAt - a.addedAt);
    return q ? sorted.filter((c) => c.word.toLocaleLowerCase().includes(q) || c.definition?.toLocaleLowerCase().includes(q)) : sorted;
  }, [cards, query]);

  const remove = (c: VocabCard) => {
    const go = () => {
      removeCard(c.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    };
    if (Platform.OS === 'web') go();
    else
      Alert.alert(`Delete “${c.word}”?`, 'It leaves your flashcards.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: go },
      ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 12 }}>
      <View style={styles.head}>
        <Text style={[type.title, { color: theme.text }]}>Words</Text>
        <Text style={[styles.counter, { color: theme.faint }]}>{cards.length} saved</Text>
      </View>
      {cards.length ? (
        <View style={[styles.search, { backgroundColor: theme.pill, borderColor: theme.line }]}>
          <Ionicons name="search" size={17} color={theme.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your words"
            placeholderTextColor={theme.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: theme.text }]}
          />
        </View>
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
        ListEmptyComponent={
          cards.length ? (
            <Notice theme={theme} title="No word matches" body={`Nothing saved contains “${query.trim()}”.`} />
          ) : (
            <Notice theme={theme} title="No words yet" body="Tap words in a passage to save them here." />
          )
        }
        renderItem={({ item }) => {
          const from = passage(item.textId);
          return (
            <View style={[styles.row, { borderColor: theme.line }]}>
              <Press style={styles.rowText} hitSlop={0} disabled={!from} onPress={() => from && router.push({ pathname: '/text/[id]', params: { id: from.id } })}>
                <View style={styles.wordHead}>
                  <Text style={[styles.word, { color: theme.text }]}>{item.word}</Text>
                  {item.pos ? <Text style={[styles.pos, { color: theme.faint }]}>{item.pos}</Text> : null}
                </View>
                <Text style={[styles.definition, { color: theme.text }]}>{item.definition}</Text>
                {wordLines(cardEntry(item)).map((l) => (
                  <Text key={l.label} style={[styles.extra, { color: theme.muted }]}>
                    <Text style={[styles.extraLabel, { color: theme.faint }]}>{l.label} </Text>
                    {l.text}
                  </Text>
                ))}
                {item.sentence ? (
                  <Example theme={theme} sentence={item.sentence} word={item.surface ?? item.word} />
                ) : null}
                <View style={styles.meta}>
                  <Boxes theme={theme} box={item.box} />
                  <Text style={[styles.due, { color: item.due <= today ? theme.text : theme.faint }]}>{dueLabel(item.due, today)}</Text>
                </View>
              </Press>
              <View style={styles.actions}>
                <Press onPress={() => say(item.word)} label={`Hear ${item.word}`} style={styles.trash}>
                  <Ionicons name="volume-high" size={20} color={theme.text} />
                </Press>
                <Press onPress={() => remove(item)} label={`Delete ${item.word}`} style={styles.trash}>
                  <Ionicons name="trash-outline" size={19} color={theme.faint} />
                </Press>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

/** The part of the passage sentence around the word, with the word in bold. */
function Example({ theme, sentence, word }: { theme: Theme; sentence: string; word: string }) {
  const x = excerpt(sentence, word, 16);
  return (
    <Text style={[styles.sentence, { color: theme.muted }]}>
      “{x.before}
      <Text style={{ fontFamily: fonts.semibold, color: theme.text }}>{x.word}</Text>
      {x.after}”
    </Text>
  );
}

/** How far along a word is: one dot per box. */
function Boxes({ theme, box }: { theme: Theme; box: number }) {
  return (
    <View style={styles.boxes}>
      {INTERVALS.slice(1).map((_, i) => (
        <View key={i} style={[styles.box, { backgroundColor: i < box ? CARD.yes : theme.line }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16 },
  counter: { fontFamily: fonts.medium, fontSize: 13.5 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, borderRadius: 22, borderWidth: 1, paddingHorizontal: 14, marginHorizontal: 16, marginTop: 14, marginBottom: 4 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15.5, paddingVertical: 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  row: { flexDirection: 'row', gap: 10, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, gap: 4 },
  wordHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  word: { fontFamily: fonts.bold, fontSize: 18 },
  pos: { fontFamily: fonts.medium, fontSize: 13, fontStyle: 'italic' },
  definition: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  extra: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  extraLabel: { fontFamily: fonts.semibold, fontSize: 12.5 },
  actions: { gap: 6 },
  sentence: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  boxes: { flexDirection: 'row', gap: 3 },
  box: { width: 10, height: 4, borderRadius: 2 },
  due: { fontFamily: fonts.semibold, fontSize: 12.5 },
  trash: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
