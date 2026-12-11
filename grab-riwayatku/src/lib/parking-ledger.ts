import { useSyncExternalStore } from 'react';

import { formatDateTime } from '@/lib/format';
import { createId } from '@/lib/id';
import { createLocalStore } from '@/lib/local-store';
import { addDays, startOfDay } from '@/lib/period';

export type ParkingEntryType = 'add' | 'subtract';

export type ParkingEntry = {
  id: string;
  type: ParkingEntryType;
  amount: number;
  note: string;
  /** Waktu pencatatan (epoch ms). */
  at: number;
  /** Total biaya parkir hari itu setelah transaksi ini (mulai dari 0 tiap hari). */
  balanceAfter: number;
};

export type ParkingLedger = {
  lastAdd: ParkingEntry | null;
  lastSubtract: ParkingEntry | null;
  history: ParkingEntry[];
};

const STORAGE_KEY = 'parking-ledger:v1';
const MAX_HISTORY = 200;

const EMPTY_LEDGER: ParkingLedger = {
  lastAdd: null,
  lastSubtract: null,
  history: [],
};

const store = createLocalStore<ParkingLedger>(STORAGE_KEY, EMPTY_LEDGER, (raw) => ({
  ...EMPTY_LEDGER,
  ...(raw as Partial<ParkingLedger>),
}));

export type ParkingResult = { ok: true; entry: ParkingEntry } | { ok: false; error: string };

function record(type: ParkingEntryType, amount: number, note: string): ParkingResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Masukkan nominal lebih dari 0.' };
  }

  const current = store.get();
  const now = Date.now();
  const today = startOfDay(now);
  const todayTotal = parkingTotalBetween(current.history, today, addDays(today, 1));
  const balanceAfter = type === 'add' ? todayTotal + amount : todayTotal - amount;

  if (balanceAfter < 0) {
    return { ok: false, error: 'Nominal pengurangan melebihi total biaya parkir hari ini.' };
  }

  const entry: ParkingEntry = {
    id: createId(),
    type,
    amount,
    note: note.trim(),
    at: now,
    balanceAfter,
  };

  store.set({
    lastAdd: type === 'add' ? entry : current.lastAdd,
    lastSubtract: type === 'subtract' ? entry : current.lastSubtract,
    history: [entry, ...current.history].slice(0, MAX_HISTORY),
  });

  return { ok: true, entry };
}

export function addParkingFee(amount: number, note = '') {
  return record('add', amount, note);
}

export function subtractParkingFee(amount: number, note = '') {
  return record('subtract', amount, note);
}

/** Total bersih biaya parkir (tambah − kurang) dari transaksi dalam rentang [start, end). */
export function parkingTotalBetween(history: ParkingEntry[], start: number, end: number) {
  let total = 0;
  for (const entry of history) {
    if (entry.at >= start && entry.at < end) {
      total += entry.type === 'add' ? entry.amount : -entry.amount;
    }
  }
  return total;
}

/**
 * Total biaya parkir hari itu setelah tiap transaksi, sejajar dengan `history` (terbaru dulu).
 * Total mulai lagi dari 0 setiap pergantian hari.
 */
export function dailyRunningTotals(history: ParkingEntry[]) {
  const totals: number[] = new Array(history.length);
  let day = Number.NaN;
  let total = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    const entryDay = startOfDay(entry.at);
    if (entryDay !== day) {
      day = entryDay;
      total = 0;
    }
    total += entry.type === 'add' ? entry.amount : -entry.amount;
    totals[i] = total;
  }
  return totals;
}

/**
 * Hitung ulang total harian setelah tiap transaksi, lalu simpan.
 * Gagal bila total suatu hari sempat minus, sama seperti aturan saat mencatat pengurangan.
 */
function rebuildAndSave(history: ParkingEntry[]): { ok: true } | { ok: false; error: string } {
  const totals = dailyRunningTotals(history);
  const negativeAt = totals.findIndex((total) => total < 0);
  if (negativeAt !== -1) {
    return {
      ok: false,
      error: `Total biaya parkir jadi minus pada ${formatDateTime(history[negativeAt].at)}.`,
    };
  }

  const rebuilt = history.map((entry, i) => ({ ...entry, balanceAfter: totals[i] }));
  store.set({
    lastAdd: rebuilt.find((e) => e.type === 'add') ?? null,
    lastSubtract: rebuilt.find((e) => e.type === 'subtract') ?? null,
    history: rebuilt,
  });
  return { ok: true };
}

/** Ubah jenis, nominal, dan catatan sebuah transaksi; waktunya tetap. */
export function updateParkingEntry(
  id: string,
  type: ParkingEntryType,
  amount: number,
  note: string,
): { ok: true } | { ok: false; error: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Masukkan nominal lebih dari 0.' };
  }
  const { history } = store.get();
  if (!history.some((e) => e.id === id)) {
    return { ok: false, error: 'Catatan tidak ditemukan.' };
  }
  const next = history.map((e) => (e.id === id ? { ...e, type, amount, note: note.trim() } : e));
  return rebuildAndSave(next);
}

export function deleteParkingEntry(id: string): { ok: true } | { ok: false; error: string } {
  const { history } = store.get();
  if (!history.some((e) => e.id === id)) {
    return { ok: false, error: 'Catatan tidak ditemukan.' };
  }
  return rebuildAndSave(history.filter((e) => e.id !== id));
}

export function useParkingLedger() {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
