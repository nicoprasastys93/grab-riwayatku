import { useSyncExternalStore } from 'react';

import { createId } from '@/lib/id';
import { createLocalStore } from '@/lib/local-store';

export type TipEntry = {
  id: string;
  /** Uang yang dikasih penumpang. */
  given: number;
  /** Harga sebenarnya (tarif perjalanan). */
  price: number;
  /** Tips = uang yang dikasih − harga sebenarnya. Bisa minus bila uang yang dikasih kurang. */
  amount: number;
  /** Waktu pencatatan (epoch ms). */
  at: number;
  /** Total tips setelah entri ini. */
  totalAfter: number;
};

export type TipsLedger = {
  total: number;
  lastTip: TipEntry | null;
  history: TipEntry[];
};

const STORAGE_KEY = 'tips-ledger:v1';
const MAX_HISTORY = 200;

const EMPTY_LEDGER: TipsLedger = {
  total: 0,
  lastTip: null,
  history: [],
};

const store = createLocalStore<TipsLedger>(STORAGE_KEY, EMPTY_LEDGER, (raw) => ({
  ...EMPTY_LEDGER,
  ...(raw as Partial<TipsLedger>),
}));

export type TipResult = { ok: true; entry: TipEntry } | { ok: false; error: string };

/** Pesan validasi untuk pasangan uang dikasih / harga, atau null bila valid. */
export function validateTip(given: number, price: number): string | null {
  if (!Number.isFinite(given) || given <= 0) return 'Masukkan uang yang dikasih.';
  // Harga boleh 0, mis. penumpang memberi uang tanpa ada tarif.
  if (!Number.isFinite(price) || price < 0) return 'Masukkan harga sebenarnya.';
  if (given === price) return 'Uang yang dikasih sama dengan harga, tidak ada selisih.';
  return null;
}

export function addTip(given: number, price: number): TipResult {
  const error = validateTip(given, price);
  if (error) return { ok: false, error };

  const current = store.get();
  const amount = given - price;
  const entry: TipEntry = {
    id: createId(),
    given,
    price,
    amount,
    at: Date.now(),
    totalAfter: current.total + amount,
  };

  store.set({
    total: entry.totalAfter,
    lastTip: entry,
    history: [entry, ...current.history].slice(0, MAX_HISTORY),
  });

  return { ok: true, entry };
}

/** Total tips sebelum entri tertua yang masih tersimpan (riwayat dibatasi MAX_HISTORY). */
function totalBeforeOldest(history: TipEntry[]) {
  const oldest = history[history.length - 1];
  return oldest ? oldest.totalAfter - oldest.amount : 0;
}

/** Hitung ulang total setelah tiap entri, dari yang tertua, lalu simpan. */
function rebuildAndSave(history: TipEntry[], base: number) {
  const rebuilt: TipEntry[] = new Array(history.length);
  let total = base;
  for (let i = history.length - 1; i >= 0; i--) {
    total += history[i].amount;
    rebuilt[i] = { ...history[i], totalAfter: total };
  }
  store.set({ total, lastTip: rebuilt[0] ?? null, history: rebuilt });
}

/** Ubah uang yang dikasih dan harga sebuah entri tips; waktunya tetap. */
export function updateTip(
  id: string,
  given: number,
  price: number,
): { ok: true } | { ok: false; error: string } {
  const error = validateTip(given, price);
  if (error) return { ok: false, error };

  const { history } = store.get();
  if (!history.some((e) => e.id === id)) {
    return { ok: false, error: 'Catatan tidak ditemukan.' };
  }
  const next = history.map((e) => (e.id === id ? { ...e, given, price, amount: given - price } : e));
  rebuildAndSave(next, totalBeforeOldest(history));
  return { ok: true };
}

export function deleteTip(id: string): { ok: true } | { ok: false; error: string } {
  const { history } = store.get();
  if (!history.some((e) => e.id === id)) {
    return { ok: false, error: 'Catatan tidak ditemukan.' };
  }
  rebuildAndSave(
    history.filter((e) => e.id !== id),
    totalBeforeOldest(history),
  );
  return { ok: true };
}

export function useTipsLedger() {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
