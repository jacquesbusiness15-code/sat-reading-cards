import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chart, type ChartData } from '../components/Chart';
import { Notice, Press } from '../components/ui';
import { DOMAINS, formatTime, HARD_COLOR, MOCK_BLUEPRINT, TARGET_SECONDS, useAttempts, useMocks, type Attempt } from '../lib/practice';
import { addDays, localDay } from '../lib/srs';
import { question } from '../lib/texts';
import { CARD, fonts, type Theme, type, useTheme } from '../theme';

const SLOW = '#D9A85B';

/** Monday of the week a day falls in. */
function weekOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const back = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return addDays(day, -back);
}
const shortDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

interface Tally {
  n: number;
  right: number;
  ms: number;
}
const tally = (list: Attempt[]): Tally => ({ n: list.length, right: list.filter((a) => a.right).length, ms: list.reduce((s, a) => s + a.ms, 0) });
const pct = (t: Tally) => (t.n ? Math.round((t.right / t.n) * 100) : 0);
const avgS = (t: Tally) => (t.n ? Math.round(t.ms / t.n / 1000) : 0);

/** How you are doing: accuracy and time per question type and skill, by week, and your mock modules. */
export default function Stats() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const attempts = useAttempts();
  const mocks = useMocks();
  const colors = { text: theme.text, muted: theme.muted, faint: theme.faint, line: theme.line };

  const data = useMemo(() => {
    const withQ = attempts.map((a) => ({ a, q: question(a.id) })).filter((x) => x.q);
    const all = tally(attempts);
    // Weekly accuracy per question type, over the last six weeks that have answers.
    const weeks = [...new Set(attempts.map((a) => weekOf(a.day)))].sort().slice(-6);
    const weekly: ChartData | undefined = weeks.length
      ? {
          kind: 'line',
          title: 'Right answers per week',
          unit: '%',
          min: 0,
          max: 100,
          categories: weeks.map(shortDate),
          series: DOMAINS.filter((d) => withQ.some((x) => x.q!.domain === d.name)).map((d) => ({
            name: d.name,
            color: d.color,
            values: weeks.map((w) => {
              const t = tally(withQ.filter((x) => x.q!.domain === d.name && weekOf(x.a.day) === w).map((x) => x.a));
              return t.n ? pct(t) : null;
            }),
          })),
        }
      : undefined;
    const domains = DOMAINS.map((d) => {
      const mine = withQ.filter((x) => x.q!.domain === d.name);
      const skills = MOCK_BLUEPRINT.map(([s]) => s)
        .filter((s) => mine.some((x) => x.q!.skill === s))
        .map((s) => ({ skill: s, t: tally(mine.filter((x) => x.q!.skill === s).map((x) => x.a)) }));
      return { ...d, t: tally(mine.map((x) => x.a)), skills };
    }).filter((d) => d.t.n);
    const levels = {
      hard: tally(withQ.filter((x) => x.q!.hard).map((x) => x.a)),
      standard: tally(withQ.filter((x) => !x.q!.hard).map((x) => x.a)),
    };
    return { all, weekly, domains, levels };
  }, [attempts]);

  const mockChart: ChartData | undefined =
    mocks.length >= 2
      ? {
          kind: 'line',
          title: 'Mock module scores (out of 27)',
          min: 0,
          max: 27,
          categories: mocks.slice(-7).map((m) => shortDate(localDay(new Date(m.at)))),
          series: [{ name: '', values: mocks.slice(-7).map((m) => m.items.filter((x) => x.right).length) }],
        }
      : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top + 8 }}>
      <View style={styles.head}>
        <Press onPress={() => router.back()} label="Back" style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Press>
        <Text style={[type.title, { color: theme.text }]}>Your stats</Text>
      </View>
      {!attempts.length ? (
        <Notice theme={theme} title="No answers yet" body="Answer questions in Practice or take a mock module; your accuracy and time per question type show up here." />
      ) : (
        <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.tiles}>
            <Tile theme={theme} label="Answered" value={String(data.all.n)} />
            <Tile theme={theme} label="Right" value={`${pct(data.all)}%`} />
            <Tile theme={theme} label="Per question" value={formatTime(avgS(data.all))} warn={avgS(data.all) > TARGET_SECONDS} note={`target ${formatTime(TARGET_SECONDS)}`} />
          </View>

          {data.levels.hard.n ? (
            <View style={[styles.panel, { borderColor: theme.line }]}>
              <Text style={[styles.domainName, { color: theme.text }]}>Hard vs standard</Text>
              {(
                [
                  ['Hard', data.levels.hard, HARD_COLOR],
                  ['Standard', data.levels.standard, theme.muted],
                ] as const
              ).map(([label, t, color]) => {
                const s = avgS(t);
                return (
                  <View key={label} style={styles.skill}>
                    <View style={styles.skillTop}>
                      <Text style={[styles.skillName, { color: theme.text }]}>{label}</Text>
                      <Text style={[styles.skillMeta, { color: theme.muted }]}>
                        {pct(t)}% · {t.right}/{t.n} · <Text style={{ color: s > TARGET_SECONDS ? SLOW : theme.muted }}>{formatTime(s)}</Text>
                      </Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: theme.line }]}>
                      <View style={[styles.fill, { width: `${pct(t)}%`, backgroundColor: color }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {data.weekly ? (
            <View style={[styles.panel, { borderColor: theme.line }]}>
              <Chart chart={data.weekly} colors={colors} plotHeight={150} />
            </View>
          ) : null}

          <Text style={[styles.section, { color: theme.faint }]}>By question type</Text>
          {data.domains.map((d) => (
            <View key={d.name} style={[styles.panel, { borderColor: theme.line }]}>
              <View style={styles.domainHead}>
                <View style={[styles.dot, { backgroundColor: d.color }]} />
                <Text style={[styles.domainName, { color: theme.text }]}>{d.name}</Text>
                <Text style={[styles.domainPct, { color: theme.text }]}>{pct(d.t)}%</Text>
              </View>
              {d.skills.map(({ skill, t }) => {
                const s = avgS(t);
                return (
                  <View key={skill} style={styles.skill}>
                    <View style={styles.skillTop}>
                      <Text style={[styles.skillName, { color: theme.text }]} numberOfLines={1}>
                        {skill}
                      </Text>
                      <Text style={[styles.skillMeta, { color: theme.muted }]}>
                        {t.right}/{t.n} · <Text style={{ color: s > TARGET_SECONDS ? SLOW : theme.muted }}>{formatTime(s)}</Text>
                      </Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: theme.line }]}>
                      <View style={[styles.fill, { width: `${pct(t)}%`, backgroundColor: pct(t) >= 80 ? CARD.yes : d.color }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
          <Text style={[styles.legend, { color: theme.faint }]}>
            Right / answered · average time per question, <Text style={{ color: SLOW }}>amber</Text> when slower than the test's pace ({formatTime(TARGET_SECONDS)}).
          </Text>

          {mocks.length ? (
            <>
              <Text style={[styles.section, { color: theme.faint }]}>Mock modules</Text>
              {mockChart ? (
                <View style={[styles.panel, { borderColor: theme.line }]}>
                  <Chart chart={mockChart} colors={colors} plotHeight={140} />
                </View>
              ) : null}
              <View>
                {[...mocks]
                  .reverse()
                  .slice(0, 10)
                  .map((m) => (
                    <View key={m.at} style={[styles.mockRow, { borderColor: theme.line }]}>
                      <Text style={[styles.mockDate, { color: theme.muted }]}>{shortDate(localDay(new Date(m.at)))}</Text>
                      <Text style={[styles.mockScore, { color: theme.text }]}>
                        {m.items.filter((x) => x.right).length} / {m.items.length}
                      </Text>
                      <Text style={[styles.mockTime, { color: theme.faint }]}>{formatTime(Math.round(m.ms / 1000))}</Text>
                    </View>
                  ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function Tile({ theme, label, value, note, warn }: { theme: Theme; label: string; value: string; note?: string; warn?: boolean }) {
  return (
    <View style={[styles.tile, { borderColor: theme.line }]}>
      <Text style={[styles.tileValue, { color: warn ? SLOW : theme.text }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: theme.muted }]}>{label}</Text>
      {note ? <Text style={[styles.tileNote, { color: theme.faint }]}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, gap: 14 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  tileValue: { fontFamily: fonts.heavy, fontSize: 24, lineHeight: 29, fontVariant: ['tabular-nums'] },
  tileLabel: { fontFamily: fonts.medium, fontSize: 13 },
  tileNote: { fontFamily: fonts.medium, fontSize: 11.5 },
  panel: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 6 },
  domainHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  domainName: { flex: 1, fontFamily: fonts.bold, fontSize: 15.5 },
  domainPct: { fontFamily: fonts.heavy, fontSize: 17, fontVariant: ['tabular-nums'] },
  skill: { gap: 6 },
  skillTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  skillName: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  skillMeta: { fontFamily: fonts.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  legend: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18 },
  mockRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  mockDate: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5 },
  mockScore: { fontFamily: fonts.bold, fontSize: 16 },
  mockTime: { width: 56, textAlign: 'right', fontFamily: fonts.medium, fontSize: 13.5, fontVariant: ['tabular-nums'] },
});
