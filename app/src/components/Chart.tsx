import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { fonts } from '../theme';

/** A bar or line graph, as in the SAT's data questions. Values per series, one per category. */
export interface ChartData {
  kind: 'bar' | 'line';
  title: string;
  yLabel?: string;
  xLabel?: string;
  /** Shown after each value, e.g. "%". */
  unit?: string;
  categories: string[];
  series: { name: string; values: (number | null)[]; color?: string }[];
  /** Fixed y range; otherwise a rounded range around the data. */
  min?: number;
  max?: number;
}

export const SERIES_COLORS = ['#7FA8D6', '#D9A85B', '#6FB3A8', '#B79BE0'];

export interface ChartColors {
  text: string;
  muted: string;
  faint: string;
  line: string;
}

const AXIS_W = 40;
const PLOT_H = 170;

/** A round step near `raw`: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

const fmt = (v: number) => (Math.abs(v) >= 100 || Number.isInteger(v) ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100));

export function Chart({ chart, colors, plotHeight = PLOT_H, maxScale }: { chart: ChartData; colors: ChartColors; plotHeight?: number; maxScale?: number }) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  const values = chart.series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const dataMax = Math.max(...values, 0);
  const dataMin = Math.min(...values, 0);
  const lineFloor = chart.kind === 'line' && Math.min(...values) > 0 && Math.min(...values) > dataMax * 0.45;
  const lo0 = chart.min ?? (lineFloor ? Math.min(...values) : dataMin);
  const hi0 = chart.max ?? dataMax;
  const step = niceStep((hi0 - lo0 || 1) / 4);
  // Round outwards, with a step of room above the highest value for its label.
  let lo = chart.min ?? Math.floor(lo0 / step) * step;
  if (chart.min == null && lineFloor && lo === lo0) lo = Math.max(0, lo - step);
  let hi = chart.max ?? Math.ceil(hi0 / step) * step;
  if (chart.max == null && hi === hi0) hi += step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 1000; t += step) ticks.push(Math.round(t * 1000) / 1000);

  const plotW = Math.max(0, w - AXIS_W);
  const y = (v: number) => plotHeight - ((v - lo) / (hi - lo || 1)) * plotHeight;
  const n = chart.categories.length;
  const slot = n ? plotW / n : 0;
  const cx = (i: number) => slot * i + slot / 2;
  const unit = chart.unit ?? '';
  const nBars = n * chart.series.length;
  const showBarValues = chart.kind === 'bar' && nBars <= 16;
  const showPointValues = chart.kind === 'line' && chart.series.length <= 2 && n <= 7;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: colors.muted }]} maxFontSizeMultiplier={maxScale}>
        {chart.title}
      </Text>
      {chart.series.length > 1 || chart.series[0]?.name ? (
        <View style={styles.legend}>
          {chart.series.map((s, i) => (
            <View key={s.name} style={styles.legendItem}>
              <View style={[chart.kind === 'bar' ? styles.legendBox : styles.legendLine, { backgroundColor: s.color ?? SERIES_COLORS[i % 4] }]} />
              <Text style={[styles.legendText, { color: colors.text }]} maxFontSizeMultiplier={maxScale}>
                {s.name}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {chart.yLabel ? (
        <Text style={[styles.axisLabel, { color: colors.faint }]} maxFontSizeMultiplier={maxScale}>
          {chart.yLabel}
        </Text>
      ) : null}
      <View onLayout={onLayout} style={{ height: plotHeight + 8 }}>
        {w > 0 ? (
          <>
            {ticks.map((t) => (
              <View key={t} style={[styles.tick, { top: y(t) + 4 }]}>
                <Text style={[styles.tickText, { color: colors.faint }]} maxFontSizeMultiplier={1}>
                  {fmt(t)}
                  {unit}
                </Text>
                <View style={[styles.grid, { backgroundColor: colors.line }]} />
              </View>
            ))}
            <View style={[styles.plot, { left: AXIS_W, width: plotW, height: plotHeight, top: 4 }]}>
              {chart.kind === 'bar'
                ? chart.categories.map((_, i) => {
                    const k = chart.series.length;
                    const groupW = slot * 0.74;
                    const barW = Math.min(30, groupW / k);
                    const start = cx(i) - (barW * k) / 2;
                    return chart.series.map((s, j) => {
                      const v = s.values[i];
                      if (v == null) return null;
                      const top = y(Math.max(v, 0));
                      const h = Math.abs(y(v) - y(0));
                      return (
                        <View key={`${i}-${j}`}>
                          <View style={[styles.bar, { left: start + j * barW + 1, width: barW - 2, top, height: Math.max(h, 1), backgroundColor: s.color ?? SERIES_COLORS[j % 4] }]} />
                          {showBarValues ? (
                            <Text style={[styles.value, { left: start + j * barW - 10, width: barW + 20, top: top - 15, color: colors.text }]} maxFontSizeMultiplier={1}>
                              {fmt(v)}
                              {unit}
                            </Text>
                          ) : null}
                        </View>
                      );
                    });
                  })
                : chart.series.map((s, j) => {
                    const color = s.color ?? SERIES_COLORS[j % 4];
                    const pts = s.values.map((v, i) => (v == null ? null : { x: cx(i), y: y(v), v }));
                    return (
                      <View key={s.name} style={StyleSheet.absoluteFill}>
                        {pts.map((p, i) => {
                          const q = pts[i + 1];
                          if (!p || !q) return null;
                          const dx = q.x - p.x;
                          const dy = q.y - p.y;
                          const len = Math.sqrt(dx * dx + dy * dy);
                          return (
                            <View
                              key={`s${i}`}
                              style={[styles.segment, { backgroundColor: color, width: len, left: (p.x + q.x) / 2 - len / 2, top: (p.y + q.y) / 2 - 1.25, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }]}
                            />
                          );
                        })}
                        {pts.map((p, i) =>
                          p ? (
                            <View key={`p${i}`}>
                              <View style={[styles.point, { left: p.x - 4, top: p.y - 4, backgroundColor: color }]} />
                              {showPointValues ? (
                                <Text style={[styles.value, { left: p.x - 22, width: 44, top: j === 0 ? p.y - 19 : p.y + 6, color }]} maxFontSizeMultiplier={1}>
                                  {fmt(p.v)}
                                  {unit}
                                </Text>
                              ) : null}
                            </View>
                          ) : null,
                        )}
                      </View>
                    );
                  })}
            </View>
          </>
        ) : null}
      </View>
      <View style={[styles.cats, { paddingLeft: AXIS_W }]}>
        {chart.categories.map((c) => (
          <Text key={c} style={[styles.cat, { color: colors.muted }]} maxFontSizeMultiplier={maxScale}>
            {c}
          </Text>
        ))}
      </View>
      {chart.xLabel ? (
        <Text style={[styles.axisLabel, styles.xLabel, { color: colors.faint }]} maxFontSizeMultiplier={maxScale}>
          {chart.xLabel}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  title: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBox: { width: 10, height: 10, borderRadius: 2 },
  legendLine: { width: 14, height: 3, borderRadius: 2 },
  legendText: { fontFamily: fonts.medium, fontSize: 12.5 },
  axisLabel: { fontFamily: fonts.medium, fontSize: 11.5 },
  xLabel: { textAlign: 'center', paddingLeft: AXIS_W },
  tick: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 0 },
  tickText: { width: AXIS_W - 6, textAlign: 'right', fontFamily: fonts.medium, fontSize: 10.5, marginRight: 6 },
  grid: { flex: 1, height: StyleSheet.hairlineWidth },
  plot: { position: 'absolute' },
  bar: { position: 'absolute', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  value: { position: 'absolute', textAlign: 'center', fontFamily: fonts.semibold, fontSize: 10.5 },
  segment: { position: 'absolute', height: 2.5, borderRadius: 1.25 },
  point: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  cats: { flexDirection: 'row' },
  cat: { flex: 1, textAlign: 'center', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
});
