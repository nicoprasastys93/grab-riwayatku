import { useSyncExternalStore } from 'react';

import { formatRupiah } from '@/lib/format';
import { createLocalStore } from '@/lib/local-store';

/** Nominal cepat bawaan, dipakai sebelum pengguna mengubah daftarnya. */
export const DEFAULT_QUICK_AMOUNTS = [1000, 2000, 3000, 5000, 10000];
export const MAX_QUICK_AMOUNTS = 12;

/** Hanya angka positif, tanpa duplikat, urut dari kecil ke besar. */
function normalize(values: number[]) {
  const valid = values.filter((v) => Number.isFinite(v) && v > 0).map((v) => Math.trunc(v));
  return [...new Set(valid)].sort((a, b) => a - b);
}

const store = createLocalStore<number[]>(
  'parking-quick-amounts:v1',
  DEFAULT_QUICK_AMOUNTS,
  (raw) =>
    Array.isArray(raw)
      ? normalize(raw.filter((v): v is number => typeof v === 'number'))
      : DEFAULT_QUICK_AMOUNTS
);

export type QuickAmountResult = { ok: true } | { ok: false; error: string };

export function addQuickAmount(amount: number): QuickAmountResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Masukkan nominal lebih dari 0.' };
  }
  const current = store.get();
  if (current.includes(amount)) {
    return { ok: false, error: `${formatRupiah(amount)} sudah ada di daftar.` };
  }
  if (current.length >= MAX_QUICK_AMOUNTS) {
    return { ok: false, error: `Maksimal ${MAX_QUICK_AMOUNTS} nominal cepat. Hapus salah satu dulu.` };
  }
  store.set(normalize([...current, amount]));
  return { ok: true };
}

export function removeQuickAmount(amount: number) {
  store.set(store.get().filter((v) => v !== amount));
}

export function useQuickAmounts() {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
