export type PeriodMode = 'day' | 'week';

/** Rentang waktu [start, end) dalam epoch ms, dimulai tengah malam waktu lokal. */
export type Period = { start: number; end: number };

/** Tengah malam (00.00 lokal) dari hari yang memuat `timestamp`. */
export function startOfDay(timestamp: number) {
  const d = new Date(timestamp);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Geser sebanyak `days` hari kalender; aman untuk pergantian jam musim panas. */
export function addDays(timestamp: number, days: number) {
  const d = new Date(timestamp);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

/** Senin 00.00 dari minggu yang memuat `timestamp`. */
export function startOfWeek(timestamp: number) {
  const d = new Date(timestamp);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday).getTime();
}

const LENGTH_IN_DAYS: Record<PeriodMode, number> = { day: 1, week: 7 };

/** Hari atau minggu (Senin–Minggu) yang memuat `timestamp`. */
export function periodOf(mode: PeriodMode, timestamp: number): Period {
  const start = mode === 'day' ? startOfDay(timestamp) : startOfWeek(timestamp);
  return { start, end: addDays(start, LENGTH_IN_DAYS[mode]) };
}

/** Semua periode dari yang memuat `from` sampai yang memuat `to`, urut lama ke baru. */
export function listPeriods(mode: PeriodMode, from: number, to: number): Period[] {
  const last = periodOf(mode, to).start;
  const periods: Period[] = [];
  for (let start = periodOf(mode, from).start; start <= last; ) {
    const end = addDays(start, LENGTH_IN_DAYS[mode]);
    periods.push({ start, end });
    start = end;
  }
  return periods;
}
