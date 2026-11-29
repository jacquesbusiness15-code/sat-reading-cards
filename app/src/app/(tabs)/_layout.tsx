import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from '../../components/ui';
import { dueQuestions, usePractice } from '../../lib/practice';
import { dueCards, localDay, useVocab } from '../../lib/vocab';
import { fonts, useTheme } from '../../theme';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ITEMS = {
  index: { label: 'Read', icon: 'book-outline', active: 'book' },
  practice: { label: 'Practice', icon: 'school-outline', active: 'school' },
  review: { label: 'Review', icon: 'albums-outline', active: 'albums' },
  words: { label: 'Words', icon: 'list-outline', active: 'list' },
  settings: { label: 'You', icon: 'person-outline', active: 'person' },
} as const satisfies Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; active: keyof typeof Ionicons.glyphMap }>;

function TabBar({ state, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = localDay();
  const due = dueCards(useVocab(), today).length;
  const practiceDue = dueQuestions(usePractice(), today).length;
  const badges: Record<string, number> = { review: due, practice: practiceDue };
  // Black over the feed, the app's own colours elsewhere.
  const overFeed = state.routes[state.index]?.name === 'index';
  const bg = overFeed ? '#000000' : theme.bar;
  const fg = overFeed ? '#FFFFFF' : theme.text;
  const dim = overFeed ? 'rgba(255,255,255,0.5)' : theme.faint;
  return (
    <View style={[styles.bar, { backgroundColor: bg, borderTopColor: overFeed ? 'rgba(255,255,255,0.14)' : theme.line, paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((r, i) => {
        const meta = ITEMS[r.name as keyof typeof ITEMS];
        if (!meta) return null;
        const focused = state.index === i;
        const color = focused ? fg : dim;
        const count = badges[r.name] ?? 0;
        return (
          <Press
            key={r.key}
            label={meta.label}
            style={styles.item}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(r.name);
            }}
          >
            <View>
              <Ionicons name={focused ? meta.active : meta.icon} size={25} color={color} />
              {count > 0 ? (
                <View style={[styles.badge, { backgroundColor: overFeed ? '#FFFFFF' : theme.inverse, borderColor: bg }]}>
                  <Text style={[styles.badgeText, { color: overFeed ? '#000000' : theme.onInverse }]}>{count > 99 ? '99+' : count}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, { color }]}>{meta.label}</Text>
          </Press>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="practice" />
      <Tabs.Screen name="review" />
      <Tabs.Screen name="words" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontFamily: fonts.semibold, fontSize: 11.5 },
  badge: { position: 'absolute', top: -4, left: 15, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 2, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12 },
});
