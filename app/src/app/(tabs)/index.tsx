import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedCard } from '../../components/FeedCard';
import { Press } from '../../components/ui';
import { useOpened } from '../../lib/settings';
import { passages, type Passage } from '../../lib/texts';
import { useVocab } from '../../lib/vocab';
import { feedColors, fonts } from '../../theme';

const TABS = [
  { id: 'all', label: 'ALL', color: '#FFFFFF' },
  { id: 'new', label: 'NEW', color: '#6EC1FF' },
  { id: 'opened', label: 'OPENED', color: '#5EE3B0' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** Read: the passages as a feed, one per screen. Swipe up for the next one, tap to read it. */
export default function Feed() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cards = useVocab();
  const opened = useOpened();
  const [tab, setTab] = useState<Tab>('all');
  const [height, setHeight] = useState(0);
  const list = useRef<FlatList<Passage>>(null);

  const saved = useMemo(() => {
    const n = new Map<string, number>();
    for (const c of cards) if (c.textId) n.set(c.textId, (n.get(c.textId) ?? 0) + 1);
    return n;
  }, [cards]);
  // A passage with saved words has been opened, even if that was before the app kept track.
  const isOpened = (id: string) => opened.includes(id) || (saved.get(id) ?? 0) > 0;
  const shown = useMemo(
    () => (tab === 'all' ? passages : passages.filter((p) => isOpened(p.id) === (tab === 'opened'))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, opened, saved],
  );

  const pick = (next: Tab) => {
    setTab(next);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  return (
    <View style={styles.root} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <StatusBar style="light" />
      {height > 0 && shown.length > 0 ? (
        <FlatList
          ref={list}
          data={shown}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => (
            <FeedCard
              passage={item}
              height={height}
              topInset={insets.top + 44}
              saved={saved.get(item.id) ?? 0}
              opened={isOpened(item.id)}
              onOpen={() => router.push({ pathname: '/text/[id]', params: { id: item.id } })}
              onWords={() => router.navigate('/words')}
            />
          )}
          extraData={`${cards.length}|${opened.length}`}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
        />
      ) : height > 0 ? (
        <View style={[styles.empty, { paddingTop: insets.top + 60 }]}>
          <Text style={styles.emptyTitle}>{tab === 'new' ? 'You have opened every passage' : 'No passage opened yet'}</Text>
          <Text style={styles.emptyBody}>
            {tab === 'new' ? 'Ask for new texts in Claude Code, or read one again and collect more words.' : 'Passages you open are listed here.'}
          </Text>
          <Press onPress={() => pick('all')} style={styles.emptyButton}>
            <Text style={styles.emptyButtonText}>Show all passages</Text>
          </Press>
        </View>
      ) : null}

      <View style={[styles.tabsWrap, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={styles.tabs}>
          {TABS.map((t) => {
            const active = t.id === tab;
            return (
              <Press key={t.id} onPress={() => pick(t.id)} label={t.label} style={styles.tab} hitSlop={4}>
                <Text style={[styles.tabText, { color: t.color, opacity: active ? 1 : 0.6 }]}>{t.label}</Text>
                <View style={[styles.tabLine, active && { backgroundColor: t.color }]} />
              </Press>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: feedColors.bg },
  tabsWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  tabs: { flexDirection: 'row', paddingLeft: 10, gap: 2 },
  tab: { paddingHorizontal: 9, paddingTop: 8, alignItems: 'center', minWidth: 52 },
  tabText: { fontFamily: fonts.heavy, fontSize: 18, letterSpacing: 1 },
  tabLine: { height: 3, width: 22, borderRadius: 2, marginTop: 5, backgroundColor: 'transparent' },
  empty: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', gap: 10 },
  emptyTitle: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: '#fff' },
  emptyBody: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: feedColors.muted },
  emptyButton: { alignSelf: 'flex-start', marginTop: 10, borderRadius: 22, backgroundColor: '#fff', paddingHorizontal: 18, paddingVertical: 11 },
  emptyButtonText: { fontFamily: fonts.semibold, fontSize: 15, color: '#000' },
});
