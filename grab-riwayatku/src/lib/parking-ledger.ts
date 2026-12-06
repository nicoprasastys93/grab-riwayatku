import 'expo-sqlite/localStorage/install';

import { useSyncExternalStore } from 'react';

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

const listeners = new Set<() => void>();
let cache: ParkingLedger | null = null;

function hasStorage() {
  return typeof localStorage !== 'undefined';
}

function read(): ParkingLedger {
  if (cache) return cache;
  if (!hasStorage()) return EMPTY_LEDGER;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? { ...EMPTY_LEDGER, ...(JSON.parse(raw) as Partial<ParkingLedger>) } : EMPTY_LEDGER;
  } catch {
    cache = EMPTY_LEDGER;
  }
  return cache;
}

function write(next: ParkingLedger) {
  cache = next;
  if (hasStorage()) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export type ParkingResult = { ok: true; entry: ParkingEntry } | { ok: false; error: string };

function record(type: ParkingEntryType, amount: number, note: string): ParkingResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Masukkan nominal lebih dari 0.' };
  }

  const current = read();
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

  write({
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

export function useParkingLedger() {
  return useSyncExternalStore(subscribe, read, () => EMPTY_LEDGER);
}
