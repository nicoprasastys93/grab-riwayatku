import { createLocalStore } from '@/lib/local-store';

/** PIN yang diminta sebelum mengubah atau menghapus catatan; bisa diganti dari app. */
const DEFAULT_PIN = '0000';

export const PIN_LENGTH = DEFAULT_PIN.length;

const PIN_PATTERN = new RegExp(`^\\d{${PIN_LENGTH}}$`);

const store = createLocalStore<string>('pin:v1', DEFAULT_PIN, (raw) =>
  typeof raw === 'string' && PIN_PATTERN.test(raw) ? raw : DEFAULT_PIN,
);

export function isCorrectPin(pin: string) {
  return pin === store.get();
}

/** Simpan PIN baru; mengembalikan false bila bukan tepat PIN_LENGTH angka. */
export function changePin(next: string) {
  if (!PIN_PATTERN.test(next)) return false;
  store.set(next);
  return true;
}
