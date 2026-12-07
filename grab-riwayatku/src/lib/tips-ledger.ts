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
  if (!Number.isFinite(price) || price <= 0) return 'Masukkan harga sebenarnya.';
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

export function useTipsLedger() {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
