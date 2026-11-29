import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice, Press } from '../components/ui';
import { domainColor, DOMAINS, HARD_COLOR, openQuestion, questionLevel, questionStatus, setPracticeFilter, usePractice, usePracticeFilter, type QuestionStatus } from '../lib/practice';
import { questions } from '../lib/texts';
import { localDay } from '../lib/vocab';
import { CARD, fonts, type Theme, type, useTheme } from '../theme';
import { dueLabel } from './(tabs)/review';

const TABS: { key: QuestionStatus; label: string; empty: string }[] = [
  { key: 'wrong', label: 'Wrong', empty: 'No question answered wrong. Questions you miss show up here.' },
  { key: 'right', label: 'Right', empty: 'Nothing answered right yet. Questions you get right show up here.' },
  { key: 'new', label: 'Not studied', empty: 'You have answered every question at least once.' },
];

/** The practice questions sorted by how you last answered them: wrong, right, or not studied yet. Tap one to practise it now. */
export default function Questions() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const progress = usePractice();
  const today = localDay();
  // The question types picked here are the same as in the Practice filter.
  const filter = usePracticeFilter();
  const groups = useMemo(() => {
    const g: Record<QuestionStatus, { q: (typeof questions)[number]; n: number }[]> = { wrong: [], right: [], new: [] };
    questions.forEach((q, i) => {
      if ((!filter.domains.length || filter.domains.includes(q.domain)) && (!filter.levels?.length || filter.levels.includes(questionLevel(q)))) g[questionStatus(q, progress[q.id])].push({ q, n: i + 1 });
    });
    return g;
  }, [progress, filter.domains, filter.levels]);
  const toggleDomain = (d: string) =>
    setPracticeFilter({ ...filter, domains: filter.domains.includes(d) ? filter.domains.filter((x) => x !== d) : [...filter.domains, d] });
  const [tab, setTab] = useState<QuestionStatus>(() => (groups.wrong.length ? 'wrong' : groups.new.length ? 'new' : 'right'));
  const active = TABS.find((t) => t.key === tab)!;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 8 }}>
      <View style={styles.head}>
        <Press onPress={() => router.back()} label="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Press>
        <Text style={[type.title, { color: theme.text }]}>Your questions</Text>
      </View>
      <View style={styles.tabs}>
        {TABS.map((t) => {
          const on = t.key === tab;
          const tint = t.key === 'wrong' ? CARD.no : t.key === 'right' ? CARD.yes : theme.faint;
          return (
            <Press
              key={t.key}
              onPress={() => setTab(t.key)}
              label={`${t.label}, ${groups[t.key].length}`}
              style={[styles.tab, { borderColor: on ? theme.inverse : theme.line, backgroundColor: on ? theme.inverse : 'transparent' }]}
            >
              <View style={[styles.dot, { backgroundColor: tint }]} />
              <Text style={[styles.tabText, { color: on ? theme.onInverse : theme.text }]}>{t.label}</Text>
              <Text style={[styles.tabCount, { color: on ? theme.onInverse : theme.faint }]}>{groups[t.key].length}</Text>
            </Press>
          );
        })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.typesBar, { borderColor: theme.line }]} contentContainerStyle={styles.types}>
        <Text style={[styles.typesLabel, { color: theme.faint }]}>TYPE</Text>
        <TypeChip theme={theme} label="All types" active={!filter.domains.length} onPress={() => setPracticeFilter({ ...filter, domains: [] })} />
        {DOMAINS.map((d) => (
          <TypeChip key={d.name} theme={theme} label={d.name} color={d.color} active={filter.domains.includes(d.name)} onPress={() => toggleDomain(d.name)} />
        ))}
        <TypeChip
          theme={theme}
          label="Hard only"
          color={HARD_COLOR}
          active={filter.levels?.length === 1 && filter.levels[0] === 'hard'}
          onPress={() => setPracticeFilter({ ...filter, levels: filter.levels?.length === 1 && filter.levels[0] === 'hard' ? [] : ['hard'] })}
        />
      </ScrollView>
      <FlatList
        data={groups[tab]}
        keyExtractor={(x) => x.q.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
        ListEmptyComponent={<Notice theme={theme} title="Nothing here" body={active.empty} />}
        renderItem={({ item: { q, n } }) => {
          const p = progress[q.id];
          const text = (q.blocks[0]?.text ?? q.question).replace(/\[\[|\]\]/g, '');
          return (
            <Press
              hitSlop={0}
              label={`Practise question ${n}`}
              onPress={() => {
                openQuestion(q.id);
                if (router.canGoBack()) router.back();
                else router.replace('/practice');
              }}
              style={[styles.row, { borderColor: theme.line }]}
            >
              <View style={styles.rowText}>
                <Text style={[styles.skill, { color: theme.faint }]}>
                  {q.hard ? <Text style={{ color: HARD_COLOR }}>Hard · </Text> : null}
                  <Text style={{ color: domainColor(q.domain) }}>{q.domain}</Text> · {q.skill} · #{n}
                </Text>
                <Text numberOfLines={2} style={[styles.preview, { color: theme.text }]}>
                  {text}
                </Text>
                {p && p.tries ? (
                  <Text style={[styles.meta, { color: theme.muted }]}>
                    {tab === 'wrong' ? (
                      <>
                        You chose <Text style={{ color: CARD.no, fontFamily: fonts.bold }}>{p.lastPick ?? '–'}</Text>, answer{' '}
                        <Text style={{ color: CARD.yes, fontFamily: fonts.bold }}>{q.answer}</Text>
                      </>
                    ) : (
                      <>
                        Answer <Text style={{ color: CARD.yes, fontFamily: fonts.bold }}>{q.answer}</Text>
                      </>
                    )}
                    {` · ${p.right} of ${p.tries} right · ${dueLabel(p.due, today)}`}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.faint} />
            </Press>
          );
        }}
      />
    </View>
  );
}

/** A small question-type toggle: filled when on. */
function TypeChip({ theme, label, color, active, onPress }: { theme: Theme; label: string; color?: string; active: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} label={label} hitSlop={4} style={[styles.typeChip, { backgroundColor: active ? theme.pill : 'transparent', borderColor: theme.line }]}>
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.typeText, { color: active ? theme.text : theme.faint }]}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  typesBar: { flexGrow: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  types: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 12 },
  typesLabel: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.6, marginRight: 4 },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 11, height: 30 },
  typeText: { fontFamily: fonts.medium, fontSize: 13.5 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 18, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tabText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  tabCount: { fontFamily: fonts.medium, fontSize: 13.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, gap: 4 },
  skill: { fontFamily: fonts.semibold, fontSize: 12.5, letterSpacing: 0.2 },
  preview: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  meta: { fontFamily: fonts.medium, fontSize: 13 },
});
