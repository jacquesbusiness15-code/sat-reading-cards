import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';
import { cleanWord, sentenceAround, wordKey, wordPieces } from '../lib/words';

/** Vocabulary mode: what happens when a word is tapped, and which words are saved already. */
export interface WordTap {
  onWord?: (word: string, sentence: string) => void;
  /** Saved words (see `wordKey`), shown underlined. */
  marked?: Set<string>;
  /** Words of the same family as a saved word, shown underlined without the tint. */
  related?: Set<string>;
  markColor?: string;
}

/**
 * `text` (which starts at `offset` in `full`, its paragraph) as one nested Text per word. Only nested Texts, no
 * boxes or padding, so the lines break exactly as before.
 */
export function tappableWords(text: string, full: string, offset: number, tap: WordTap, key = ''): ReactNode[] {
  const { onWord, marked, related, markColor = '#4C8DFF' } = tap;
  if (!onWord) return [text];
  return wordPieces(text).map((p, i) => {
    if (!p.word) return p.text;
    const k = wordKey(p.text);
    const saved = marked?.has(k);
    const kin = !saved && related?.has(k);
    return (
      <Text
        key={`${key}${i}`}
        suppressHighlighting={false}
        onPress={() => {
          const sentence = sentenceAround(full, offset + p.start);
          const word = cleanWord(p.text, sentence);
          if (word) onWord(word, sentence);
        }}
        style={saved ? [styles.saved, { textDecorationColor: markColor, backgroundColor: `${markColor}24` }] : kin ? [styles.saved, { textDecorationColor: markColor }] : undefined}
      >
        {p.text}
      </Text>
    );
  });
}

const styles = StyleSheet.create({
  saved: { textDecorationLine: 'underline', textDecorationStyle: 'solid' },
});
