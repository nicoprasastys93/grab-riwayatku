import 'expo-sqlite/localStorage/install';

type Listener = () => void;

/**
 * Nilai JSON yang tersimpan di `localStorage` (di native: expo-sqlite), dengan cache di memori
 * agar snapshot untuk `useSyncExternalStore` stabil antar render.
 */
export function createLocalStore<T>(key: string, fallback: T, parse: (raw: unknown) => T) {
  const listeners = new Set<Listener>();
  let cache: T | undefined;

  function get(): T {
    if (cache !== undefined) return cache;
    // Saat render di server (web) localStorage tidak ada.
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const raw = localStorage.getItem(key);
      cache = raw ? parse(JSON.parse(raw)) : fallback;
    } catch {
      cache = fallback;
    }
    return cache;
  }

  function set(next: T) {
    cache = next;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(next));
    }
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { get, set, subscribe, getServerSnapshot: () => fallback };
}
