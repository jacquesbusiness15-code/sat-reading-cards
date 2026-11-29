import { persisted } from './persisted';

export interface Settings {
  theme: 'system' | 'dark' | 'light';
  /** Reading text size step: 0 small, 1 medium, 2 large. */
  textSize: 0 | 1 | 2;
}

const store = persisted<Settings>('settings', { theme: 'dark', textSize: 1 });

export const useSettings = store.use;

export function setSettings(patch: Partial<Settings>) {
  store.set((cur) => ({ ...cur, ...patch }));
}

/** Font size and line height of the passage for each text size step. */
export const TEXT_SIZES = [
  { label: 'Small', fontSize: 15, lineHeight: 24 },
  { label: 'Medium', fontSize: 16.5, lineHeight: 26 },
  { label: 'Large', fontSize: 19, lineHeight: 30 },
] as const;

/** The passages that have been opened. */
const opened = persisted<string[]>('opened', []);

export const useOpened = opened.use;

export function markOpened(id: string) {
  opened.set((cur) => (cur.includes(id) ? cur : [...cur, id]));
}
