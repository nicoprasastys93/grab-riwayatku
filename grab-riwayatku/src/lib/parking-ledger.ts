import { useSyncExternalStore } from 'react';

import { formatDateTime } from '@/lib/format';
import { createId } from '@/lib/id';
import { createLocalStore } from '@/lib/local-store';

export type ParkingEntryType = 'add' | 'subtract';

export type ParkingEntry = {
  id: string;
  type: ParkingEntryType;
  amount: number;
  note: string;
  /** Waktu pencatatan (epoch ms). */
  at: number;
  /** Total biaya parkir setelah transaksi ini. */
  balanceAfter: number;
};

export type ParkingLedger = {
  balance: number;
  lastAdd: ParkingEntry | null;
  lastSubtract: ParkingEntry | null;
  history: ParkingEntry[];
};

const STORAGE_KEY = 'parking-ledger:v1';
const MAX_HISTORY = 200;

const EMPTY_LEDGER: ParkingLedger = {
  balance: 0,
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
  const balanceAfter = type === 'add' ? current.balance + amount : current.balance - amount;

  if (balanceAfter < 0) {
    return { ok: false, error: 'Nominal pengurangan melebihi total biaya parkir.' };
  }

  const entry: ParkingEntry = {
    id: createId(),
    type,
    amount,
    note: note.trim(),
    at: Date.now(),
    balanceAfter,
  };

  store.set({
    balance: balanceAfter,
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

/** Total biaya parkir sebelum transaksi tertua yang masih tersimpan (riwayat dibatasi MAX_HISTORY). */
function balanceBeforeOldest(history: ParkingEntry[]) {
  const oldest = history[history.length - 1];
  if (!oldest) return 0;
  return oldest.type === 'add'
    ? oldest.balanceAfter - oldest.amount
    : oldest.balanceAfter + oldest.amount;
}

/** Total biaya parkir tepat sebelum `time`: saldo setelah transaksi terakhir sebelum waktu itu. */
export function parkingBalanceBefore(history: ParkingEntry[], time: number) {
  const entry = history.find((e) => e.at < time);
  return entry ? entry.balanceAfter : balanceBeforeOldest(history);
}

/**
 * Hitung ulang total setelah tiap transaksi, dari yang tertua, lalu simpan.
 * Gagal bila total sempat minus, sama seperti aturan saat mencatat pengurangan.
 */
function rebuildAndSave(history: ParkingEntry[], base: number): { ok: true } | { ok: false; error: string } {
  const rebuilt: ParkingEntry[] = new Array(history.length);
  let balance = base;
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    balance = entry.type === 'add' ? balance + entry.amount : balance - entry.amount;
    if (balance < 0) {
      return {
        ok: false,
        error: `Total biaya parkir jadi minus pada ${formatDateTime(entry.at)}.`,
      };
    }
    rebuilt[i] = { ...entry, balanceAfter: balance };
  }

  store.set({
    balance,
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
  return rebuildAndSave(next, balanceBeforeOldest(history));
}

export function deleteParkingEntry(id: string): { ok: true } | { ok: false; error: string } {
  const { history } = store.get();
  if (!history.some((e) => e.id === id)) {
    return { ok: false, error: 'Catatan tidak ditemukan.' };
  }
  return rebuildAndSave(
    history.filter((e) => e.id !== id),
    balanceBeforeOldest(history),
  );
}

export function useParkingLedger() {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
