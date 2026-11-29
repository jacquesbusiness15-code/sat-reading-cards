import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { say } from '../lib/speak';
import { fonts } from '../theme';
import { Press } from './ui';

export interface ToastNote {
  title: string;
  /** Shown small next to the title, e.g. the part of speech. */
  tag?: string;
  body?: string;
  /** Labelled lines under the body: synonyms, German. */
  lines?: { label: string; text: string }[];
  /** The word the speaker button says aloud. */
  speak?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

/**
 * The panel that floats up from the bottom when a word is tapped. It stays until the next one replaces it, it is
 * tapped, or the screen is left.
 */
export function useToast(bottom = 24): { toast: ReactNode; show: (note: ToastNote) => void; hide: () => void } {
  const [note, setNote] = useState<(ToastNote & { n: number }) | null>(null);
  const show = useCallback((next: ToastNote) => setNote((cur) => ({ ...next, n: (cur?.n ?? 0) + 1 })), []);
  const hide = useCallback(() => setNote(null), []);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);
  const toast = note ? (
    <Animated.View key={note.n} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(160)} style={[styles.wrap, { bottom }]}>
      <Pressable onPress={() => setNote(null)} accessibilityLabel="Close" style={styles.toast}>
        <View style={styles.head}>
          <View style={styles.headText}>
            {note.icon ? <Ionicons name={note.icon} size={17} color="#EDEDED" /> : null}
            <Text style={styles.title} numberOfLines={1}>
              {note.title}
            </Text>
            {note.tag ? (
              <Text style={styles.tag} numberOfLines={1}>
                {note.tag}
              </Text>
            ) : null}
          </View>
          {note.speak ? (
            <Press onPress={() => say(note.speak!)} label={`Hear ${note.speak}`} style={styles.speak} hitSlop={10}>
              <Ionicons name="volume-high" size={19} color="#EDEDED" />
            </Press>
          ) : null}
        </View>
        {note.body ? (
          <Text style={styles.body} numberOfLines={4}>
            {note.body}
          </Text>
        ) : null}
        {note.lines?.map((l) => (
          <Text key={l.label} style={styles.line} numberOfLines={2}>
            <Text style={styles.lineLabel}>{l.label} </Text>
            {l.text}
          </Text>
        ))}
      </Pressable>
    </Animated.View>
  ) : null;
  return { toast, show, hide };
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  toast: {
    gap: 5,
    backgroundColor: '#252527',
    borderColor: '#3A3A3C',
    borderWidth: 1,
    borderRadius: 18,
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#EDEDED', fontFamily: fonts.bold, fontSize: 16, flexShrink: 1 },
  tag: { color: '#A1A1A6', fontFamily: fonts.medium, fontSize: 13, fontStyle: 'italic', flexShrink: 1, paddingRight: 4 },
  speak: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3A3A3C' },
  body: { color: '#EDEDED', fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, paddingRight: 4 },
  line: { color: '#C7C7CC', fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, paddingRight: 4 },
  lineLabel: { color: '#8E8E93', fontFamily: fonts.semibold, fontSize: 12.5 },
});
