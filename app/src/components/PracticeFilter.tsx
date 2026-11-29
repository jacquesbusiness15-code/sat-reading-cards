import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DOMAINS, filterLabel, isFiltered, LEVELS, matchesFilter, NO_FILTER, setPracticeFilter, STATUSES, usePractice, usePracticeFilter, type PracticeFilter } from '../lib/practice';
import { questions } from '../lib/texts';
import { fonts, useTheme, type Theme } from '../theme';
import { Press } from './ui';

/** The labelled filter button above the deck: says "All questions", or what is filtered right now. */
export function FilterPill({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const f = usePracticeFilter();
  const on = isFiltered(f);
  const fg = on ? theme.onInverse : theme.text;
  return (
    <Press
      onPress={onPress}
      label="Filter"
      style={[styles.pill, on ? { backgroundColor: theme.inverse, borderColor: theme.inverse } : { backgroundColor: theme.pill, borderColor: theme.line }]}
    >
      <Ionicons name="options-outline" size={16} color={fg} />
      <Text style={[styles.pillText, { color: fg }]} numberOfLines={1}>
        {filterLabel(f)}
      </Text>
      <Ionicons name="chevron-down" size={14} color={fg} />
    </Press>
  );
}

/** Pick question types and how you last answered; applies at once, the count shows how many questions are left. */
export function FilterSheet({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const f = usePracticeFilter();
  const progress = usePractice();
  const count = useMemo(() => questions.filter((q) => matchesFilter(q, progress[q.id], f)).length, [progress, f]);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const set = (next: PracticeFilter) => setPracticeFilter(next);

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: theme.pill, borderColor: theme.line, paddingBottom: insets.bottom + 14 }]}>
        <View style={[styles.handle, { backgroundColor: theme.line }]} />
        <ScrollView style={{ maxHeight: height * 0.7 }} contentContainerStyle={styles.scroll}>
          <Text style={[styles.section, { color: theme.faint }]}>Question type</Text>
          <View style={styles.chips}>
            {DOMAINS.map((d) => (
              <DotChip key={d.name} theme={theme} label={d.name} color={d.color} active={f.domains.includes(d.name)} onPress={() => set({ ...f, domains: toggle(f.domains, d.name) })} />
            ))}
          </View>
          <Text style={[styles.section, { color: theme.faint }]}>Difficulty</Text>
          <View style={styles.chips}>
            {LEVELS.map((l) => (
              <DotChip key={l.key} theme={theme} label={l.label} color={l.color} active={!!f.levels?.includes(l.key)} onPress={() => set({ ...f, levels: toggle(f.levels ?? [], l.key) })} />
            ))}
          </View>
          <Text style={[styles.section, { color: theme.faint }]}>Your answers</Text>
          <View style={styles.chips}>
            {STATUSES.map((s) => (
              <DotChip key={s.key} theme={theme} label={s.label} color={s.color} active={f.statuses.includes(s.key)} onPress={() => set({ ...f, statuses: toggle(f.statuses, s.key) })} />
            ))}
          </View>
          {f.statuses.length ? (
            <Text style={[styles.note, { color: theme.muted }]}>With Wrong, Right or Not studied on, Practice shows every matching question, due or not.</Text>
          ) : null}
        </ScrollView>
        <View style={styles.row}>
          <Text style={[styles.count, { color: theme.muted }]}>
            {count} {count === 1 ? 'question' : 'questions'}
          </Text>
          {isFiltered(f) ? (
            <Press onPress={() => set(NO_FILTER)} style={[styles.btn, { borderColor: theme.line }]}>
              <Text style={[styles.btnText, { color: theme.muted }]}>Reset</Text>
            </Press>
          ) : null}
          <Press onPress={onClose} style={[styles.btn, { backgroundColor: theme.inverse, borderColor: theme.inverse }]}>
            <Text style={[styles.btnText, { color: theme.onInverse }]}>Done</Text>
          </Press>
        </View>
      </View>
    </Modal>
  );
}

/** A toggle chip with a coloured dot. */
export function DotChip({ theme, label, color, active, count, onPress }: { theme: Theme; label: string; color: string; active: boolean; count?: number; onPress: () => void }) {
  return (
    <Press
      onPress={onPress}
      label={count == null ? label : `${label}, ${count}`}
      style={[styles.chip, { borderColor: active ? theme.inverse : theme.line, backgroundColor: active ? theme.inverse : 'transparent' }]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color: active ? theme.onInverse : theme.text }]}>{label}</Text>
      {count == null ? null : <Text style={[styles.chipCount, { color: active ? theme.onInverse : theme.faint }]}>{count}</Text>}
    </Press>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', height: 36, paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, alignSelf: 'flex-start' },
  pillText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13.5 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, paddingHorizontal: 18, paddingTop: 10, gap: 10 },
  handle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginBottom: 4 },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 18, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  chipCount: { fontFamily: fonts.medium, fontSize: 13.5 },
  note: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  scroll: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  count: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  btn: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 16, height: 38, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: fonts.semibold, fontSize: 14 },
});
