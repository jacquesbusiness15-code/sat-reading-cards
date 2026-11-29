import { Platform } from 'react-native';

/** Tiny synchronous key-value store: SQLite on the phone, localStorage on web. */
interface KV {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  removeItemSync(key: string): void;
}

const kv: KV =
  Platform.OS === 'web'
    ? {
        getItemSync: (k) => globalThis.localStorage?.getItem(k) ?? null,
        setItemSync: (k, v) => globalThis.localStorage?.setItem(k, v),
        removeItemSync: (k) => globalThis.localStorage?.removeItem(k),
      }
    : // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('expo-sqlite/kv-store').default as KV);

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = kv.getItemSync(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    if (value === undefined) kv.removeItemSync(key);
    else kv.setItemSync(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: the app keeps working from memory.
  }
}
