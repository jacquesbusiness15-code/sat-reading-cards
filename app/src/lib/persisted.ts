import { useSyncExternalStore } from 'react';
import { load, save } from './storage';

/** A value kept on the phone under `key` that every screen shares and re-renders on. */
export function persisted<T>(key: string, fallback: T) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const get = (): T => (value ??= load<T>(key, fallback));
  const set = (next: T | ((cur: T) => T)) => {
    value = typeof next === 'function' ? (next as (cur: T) => T)(get()) : next;
    save(key, value);
    for (const l of [...listeners]) l();
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };
  const use = (): T => useSyncExternalStore(subscribe, get, get);
  return { get, set, subscribe, use };
}
