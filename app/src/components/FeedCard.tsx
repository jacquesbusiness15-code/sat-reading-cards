import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Passage } from '../lib/texts';
import { feedColors, fonts, type } from '../theme';
import { Press } from './ui';

function RailButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={styles.rail} label={label}>
      <Ionicons name={icon} size={30} color={feedColors.text} />
      <Text style={styles.railLabel}>{label}</Text>
    </Press>
  );
}

/** The title is set as large as its length allows. */
function headlineStyle(text: string) {
  if (text.length < 55) return type.feedHeadlineBig;
  if (text.length < 95) return { ...type.feedHeadlineBig, fontSize: 35, lineHeight: 39, letterSpacing: -0.8 };
  return { ...type.feedHeadline, fontSize: 30, lineHeight: 34 };
}

/** One passage, full screen, set in big type like a story without a photo in Instantly's feed. */
export const FeedCard = memo(function FeedCard({
  passage,
  height,
  topInset,
  saved,
  opened,
  onOpen,
  onWords,
}: {
  passage: Passage;
  height: number;
  topInset: number;
  /** How many words of this passage are saved as flashcards. */
  saved: number;
  opened: boolean;
  onOpen: () => void;
  onWords: () => void;
}) {
  return (
    <Pressable onPress={onOpen} style={[styles.card, { height }]}>
      <View style={[styles.content, { paddingTop: topInset + 40 }]}>
        <View style={styles.meta}>
          <Text style={styles.topic}>{passage.subject}</Text>
          <Text style={styles.time}>{passage.words} words</Text>
        </View>
        <Text style={[headlineStyle(passage.title), styles.headline]} numberOfLines={9}>
          {passage.title}
        </Text>
        <Text style={styles.summary} numberOfLines={5}>
          {passage.paragraphs[0]}
        </Text>
        <View style={styles.statusRow}>
          <Ionicons name={opened ? 'checkmark-circle' : 'ellipse-outline'} size={17} color={feedColors.muted} />
          <Text style={styles.status} numberOfLines={1}>
            {opened ? 'Opened' : 'Not opened yet'}
            {saved ? ` · ${saved} ${saved === 1 ? 'word' : 'words'} saved` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.railWrap}>
        <RailButton icon="book-outline" label="Read" onPress={onOpen} />
        <RailButton icon={saved ? 'bookmark' : 'bookmark-outline'} label={String(saved)} onPress={onWords} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: feedColors.bg, overflow: 'hidden' },
  content: { flex: 1, justifyContent: 'center', paddingLeft: 18, paddingRight: 86, paddingBottom: 26, gap: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  topic: { fontFamily: fonts.bold, fontSize: 15, color: feedColors.text },
  time: { fontFamily: fonts.medium, fontSize: 14, color: feedColors.muted },
  headline: { color: feedColors.text },
  summary: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22, color: feedColors.muted },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, color: feedColors.muted },
  railWrap: { position: 'absolute', right: 8, bottom: 30, alignItems: 'center', gap: 18 },
  rail: { alignItems: 'center', minWidth: 60 },
  railLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: feedColors.text, marginTop: 3 },
});
