import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, type Theme } from '../theme';

/** Pressable that dips slightly while held, so every tap visibly lands. */
export function Press({
  onPress,
  onLongPress,
  children,
  style,
  disabled,
  hitSlop = 8,
  label,
}: {
  onPress?: () => void;
  onLongPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  hitSlop?: number;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [style, pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] }]}
    >
      {children}
    </Pressable>
  );
}

export function Chip({ theme, label, onPress, active }: { theme: Theme; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Press
      onPress={onPress}
      style={[styles.chip, { borderColor: active ? theme.inverse : theme.line, backgroundColor: active ? theme.inverse : 'transparent' }]}
    >
      <Text style={[styles.chipText, { color: active ? theme.onInverse : theme.text }]}>{label}</Text>
    </Press>
  );
}

/** The round 40px button used at the top of screens. */
export function IconButton({ theme, icon, label, onPress }: { theme: Theme; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} label={label} style={[styles.icon, { backgroundColor: theme.pill }]}>
      <Ionicons name={icon} size={20} color={theme.text} />
    </Press>
  );
}

export function Notice({ theme, title, body, action }: { theme: Theme; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Text style={[styles.noticeTitle, { color: theme.text }]}>{title}</Text>
      {body ? <Text style={[styles.noticeBody, { color: theme.muted }]}>{body}</Text> : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontFamily: fonts.medium, fontSize: 14.5 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  notice: { paddingHorizontal: 28, paddingVertical: 40, gap: 8 },
  noticeTitle: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  noticeBody: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 23 },
});
