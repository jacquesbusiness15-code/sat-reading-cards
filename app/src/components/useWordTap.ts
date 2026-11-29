import * as Haptics from 'expo-haptics';
import { useCallback, useMemo } from 'react';
import type { Question } from '../lib/texts';
import { tapWord, useMarked, wordLines } from '../lib/vocab';
import type { ToastNote } from './Toast';
import type { WordTap } from './Words';

/** Tapping a word in a question: saves it as a flashcard and shows its meaning in the toast. */
export function useWordTap(q: Question | undefined, show: (note: ToastNote) => void): WordTap {
  const { marked, related } = useMarked(q);
  const qid = q?.id;
  const onWord = useCallback(
    (word: string, sentence: string) => {
      if (!qid) return;
      const hit = tapWord(word, sentence, qid);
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
    [qid, show],
  );
  return useMemo(() => ({ onWord, marked, related, markColor: '#4C8DFF' }), [onWord, marked, related]);
}
