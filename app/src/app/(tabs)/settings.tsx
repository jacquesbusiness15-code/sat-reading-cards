import * as Updates from 'expo-updates';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press, Chip } from '../../components/ui';
import { updateNow } from '../../components/UpdateBanner';
import { setSettings, TEXT_SIZES, useSettings, type Settings } from '../../lib/settings';
import { passages } from '../../lib/texts';
import { dueCards, localDay, useVocab } from '../../lib/vocab';
import { fonts, type Theme, type, useTheme } from '../../theme';

/** A word counts as learned once it has reached the one-week box. */
const LEARNED_BOX = 4;

const THEMES: { value: Settings['theme']; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

/** You: progress and reading preferences. */
export default function You() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const cards = useVocab();
  const due = dueCards(cards, localDay()).length;
  const learned = cards.filter((c) => c.box >= LEARNED_BOX).length;
  const { isUpdatePending } = Updates.useUpdates();
  const [checking, setChecking] = useState(false);
  const [updateNote, setUpdateNote] = useState('');
  const check = async () => {
    setChecking(true);
    setUpdateNote(await updateNow(isUpdatePending));
    setChecking(false);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 28 }}>
      <Text style={[type.title, { color: theme.text }]}>You</Text>
      <View style={styles.tiles}>
        <Tile theme={theme} value={cards.length} label="Words saved" />
        <Tile theme={theme} value={due} label="Due today" />
        <Tile theme={theme} value={learned} label="Learned" />
      </View>

      <Text style={[type.section, styles.section, { color: theme.muted }]}>Appearance</Text>
      <View style={styles.chips}>
        {THEMES.map((t) => (
          <Chip key={t.value} theme={theme} label={t.label} active={settings.theme === t.value} onPress={() => setSettings({ theme: t.value })} />
        ))}
      </View>

      <Text style={[type.section, styles.section, { color: theme.muted }]}>Reading text size</Text>
      <View style={styles.chips}>
        {TEXT_SIZES.map((s, i) => (
          <Chip key={s.label} theme={theme} label={s.label} active={settings.textSize === i} onPress={() => setSettings({ textSize: i as 0 | 1 | 2 })} />
        ))}
      </View>

      <Text style={[type.section, styles.section, { color: theme.muted }]}>How review works</Text>
      <Text style={[styles.note, { color: theme.muted }]}>
        A word you knew comes back after 1, 2, 4, 7, 15, 30, 60 and then 120 days. A word you did not know starts again the same day.
      </Text>

      <Text style={[type.section, styles.section, { color: theme.muted }]}>Updates</Text>
      <Text style={[styles.note, { color: theme.muted }]}>New passages and app changes arrive by themselves when the phone is online.</Text>
      <Press onPress={() => void check()} disabled={checking} style={[styles.update, { backgroundColor: theme.pill, borderColor: theme.line }]}>
        {checking ? <ActivityIndicator size="small" color={theme.muted} /> : null}
        <Text style={[styles.updateText, { color: theme.text }]}>{checking ? 'Checking…' : 'Check for updates'}</Text>
      </Press>
      {updateNote ? <Text style={[styles.updateNote, { color: theme.muted }]}>{updateNote}</Text> : null}

      <Text style={[styles.footer, { color: theme.faint }]}>
        {passages.length} passages in this version. Your words stay on this phone.
      </Text>
    </ScrollView>
  );
}

function Tile({ theme, value, label }: { theme: Theme; value: number; label: string }) {
  return (
    <View style={[styles.tile, { backgroundColor: theme.pill, borderColor: theme.line }]}>
      <Text style={[styles.tileValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: theme.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 10, marginTop: 18 },
  tile: { flex: 1, borderRadius: 16, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 14, gap: 2 },
  tileValue: { fontFamily: fonts.heavy, fontSize: 26, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  tileLabel: { fontFamily: fonts.medium, fontSize: 12.5 },
  section: { marginTop: 30, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  update: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderRadius: 22, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 11, marginTop: 12 },
  updateText: { fontFamily: fonts.semibold, fontSize: 15 },
  updateNote: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, marginTop: 10 },
  footer: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, marginTop: 36 },
});
