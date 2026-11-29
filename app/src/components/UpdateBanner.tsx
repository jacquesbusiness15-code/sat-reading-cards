import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts } from '../theme';
import { Press } from './ui';

/** How often, at most, the app asks whether there is a new version when it comes back to the front. */
const CHECK_EVERY = 10 * 60_000;
/** Away from the app at least this long, a downloaded version is put in when the reader comes back. */
const APPLY_AFTER_AWAY = 30_000;

/**
 * Looks for a new version now, downloads it and restarts into it. What happened, for the reader: no new version,
 * or why it couldn't (it restarts when there is one, so nothing comes back then).
 */
export async function updateNow(downloaded: boolean): Promise<string> {
  if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) return 'Updates only work in the installed app.';
  try {
    const found = await Updates.checkForUpdateAsync();
    if (found.isAvailable) await Updates.fetchUpdateAsync();
    if (found.isAvailable || downloaded) {
      await Updates.reloadAsync();
      return '';
    }
    return 'You have the newest version.';
  } catch (err) {
    return `Couldn't reach the update server (${String((err as Error).message ?? err).slice(0, 80)}). Try again in a moment.`;
  }
}

/**
 * New versions and new passages arrive over the air. The app looks for one when it opens and whenever it comes
 * back to the front, downloads it while you read, and offers a restart; not taken, it is put in when the reader
 * next comes back to the app.
 */
export function UpdateBanner() {
  const insets = useSafeAreaInsets();
  const { isUpdatePending, isDownloading, downloadProgress } = Updates.useUpdates();
  const lastCheck = useRef(0);
  const pending = useRef(isUpdatePending);
  pending.current = isUpdatePending;
  const leftAt = useRef(0);

  useEffect(() => {
    if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) return;
    const check = async () => {
      if (Date.now() - lastCheck.current < CHECK_EVERY) return;
      lastCheck.current = Date.now();
      try {
        const found = await Updates.checkForUpdateAsync();
        if (found.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline, or the update server is unreachable: tried again next time.
        lastCheck.current = 0;
      }
    };
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') leftAt.current = Date.now();
      if (s !== 'active') return;
      if (pending.current && leftAt.current && Date.now() - leftAt.current >= APPLY_AFTER_AWAY) {
        void Updates.reloadAsync().catch(() => undefined);
        return;
      }
      void check();
    });
    return () => sub.remove();
  }, []);

  if (!isDownloading && !isUpdatePending) return null;
  const percent = typeof downloadProgress === 'number' ? Math.round(downloadProgress * 100) : null;
  return (
    <Animated.View entering={FadeInUp.duration(200)} exiting={FadeOutUp.duration(160)} style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none">
      <View style={styles.banner}>
        {isUpdatePending ? (
          <>
            <Ionicons name="sparkles" size={18} color="#fff" />
            <Text style={styles.text}>A new version is ready</Text>
            <Press onPress={() => void Updates.reloadAsync()} label="Restart to update" style={styles.button}>
              <Text style={styles.buttonText}>Restart</Text>
            </Press>
          </>
        ) : (
          <>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.text}>Downloading update{percent !== null && percent > 0 ? ` · ${percent}%` : '…'}</Text>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 50, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(20,20,20,0.96)',
    borderRadius: 18,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
    maxWidth: 520,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  text: { flexShrink: 1, color: '#fff', fontFamily: fonts.semibold, fontSize: 14 },
  button: { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 7 },
  buttonText: { color: '#000', fontFamily: fonts.bold, fontSize: 14 },
});
