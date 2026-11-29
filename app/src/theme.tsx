import { useColorScheme } from 'react-native';
import { useSettings } from './lib/settings';

export const fonts = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  semibold: 'SchibstedGrotesk_600SemiBold',
  bold: 'SchibstedGrotesk_700Bold',
  heavy: 'SchibstedGrotesk_800ExtraBold',
};

const dark = {
  scheme: 'dark' as const,
  bg: '#121212',
  bar: '#121212',
  text: '#EDEDED',
  muted: '#A1A1A6',
  faint: '#636366',
  line: '#2C2C2E',
  pill: '#1C1C1E',
  pillPressed: '#252527',
  accent: '#E5E5E5',
  onInverse: '#121212',
  inverse: '#EDEDED',
  danger: '#C98282',
};

const light: typeof dark = {
  scheme: 'light' as unknown as 'dark',
  bg: '#FFFFFF',
  bar: '#FFFFFF',
  text: '#0D0D0D',
  muted: '#5D5D5D',
  faint: '#8F8F8F',
  line: '#E6E6E6',
  pill: '#F3F3F3',
  pillPressed: '#E8E8E8',
  accent: '#3A3A3C',
  onInverse: '#FFFFFF',
  inverse: '#0D0D0D',
  danger: '#D93636',
};

export type Theme = typeof dark;

/** The passage screen uses Instantly's article colours. */
const articleDark: Theme = { ...dark, bg: '#212121', bar: '#212121', text: '#ECECEC', muted: '#A6A6A6', faint: '#6E6E6E', line: '#343434', pill: '#2F2F2F', pillPressed: '#3A3A3A', accent: '#4C8DFF', onInverse: '#000000', inverse: '#FFFFFF' };
const articleLight: Theme = { ...light, accent: '#2F6FEB' };

/** The feed is always dark, like a video feed. */
export const feedColors = {
  bg: '#000000',
  text: '#FFFFFF',
  muted: 'rgba(255,255,255,0.72)',
  faint: 'rgba(255,255,255,0.5)',
  accent: '#4C8DFF',
};

/** The flashcard is the same dark card in both themes. */
export const CARD = {
  face: '#1C1C1E',
  text: '#EDEDED',
  muted: '#A1A1A6',
  faint: '#636366',
  line: '#2C2C2E',
  yes: '#7FB58E',
  no: '#C98282',
};

export function useTheme(): Theme {
  const system = useColorScheme();
  const settings = useSettings();
  const mode = settings.theme === 'system' ? (system ?? 'dark') : settings.theme;
  return mode === 'light' ? light : dark;
}

export function useArticleTheme(): Theme {
  return useTheme().scheme === 'dark' ? articleDark : articleLight;
}

export const type = {
  feedHeadline: { fontFamily: fonts.heavy, fontSize: 31, lineHeight: 35, letterSpacing: -0.6 },
  feedHeadlineBig: { fontFamily: fonts.heavy, fontSize: 42, lineHeight: 45, letterSpacing: -1.1 },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 33, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 },
  lead: { fontFamily: fonts.medium, fontSize: 18, lineHeight: 27 },
  body: { fontFamily: fonts.regular, fontSize: 16.5, lineHeight: 26 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  section: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.9, textTransform: 'uppercase' as const },
};
