const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** Epoch ms -> "Rab" */
export function formatDayShort(timestamp: number) {
  return DAYS[new Date(timestamp).getDay()];
}

/** Epoch ms -> "Des" */
export function formatMonthShort(timestamp: number) {
  return MONTHS[new Date(timestamp).getMonth()];
}

/** Epoch ms -> "Desember", atau "Desember 2025" bila bukan tahun ini. */
export function formatMonthLabel(timestamp: number, now = Date.now()) {
  const d = new Date(timestamp);
  const month = MONTHS_LONG[d.getMonth()];
  return d.getFullYear() === new Date(now).getFullYear() ? month : `${month} ${d.getFullYear()}`;
}

/** Epoch ms -> "Senin, 7 Desember 2026" */
export function formatDateLong(timestamp: number) {
  const d = new Date(timestamp);
  return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** 12000 -> "12.000" */
export function formatThousands(value: number) {
  return Math.trunc(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Ambil angka saja dari input, tanpa nol di depan: "Rp 01.200x" -> "1200".
 * Nol tunggal tetap dipertahankan ("0" -> "0") supaya nominal 0 bisa diisi.
 */
export function toDigits(text: string, maxDigits = 12) {
  return text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits);
}

/** 12000 -> "Rp 12.000", -12000 -> "−Rp 12.000" */
export function formatRupiah(value: number) {
  return value < 0 ? `−Rp ${formatThousands(-value)}` : `Rp ${formatThousands(value)}`;
}

/** 12000 -> "+Rp 12.000", -12000 -> "−Rp 12.000" */
export function formatSignedRupiah(value: number) {
  return value < 0 ? formatRupiah(value) : `+${formatRupiah(value)}`;
}

const pad = (n: number) => n.toString().padStart(2, '0');

/** Epoch ms -> "Sab, 6 Des 2026" */
export function formatDate(timestamp: number) {
  const d = new Date(timestamp);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Epoch ms -> "10.47" */
export function formatTime(timestamp: number) {
  const d = new Date(timestamp);
  return `${pad(d.getHours())}.${pad(d.getMinutes())}`;
}

/** Epoch ms -> "Sab, 6 Des 2026 · 10.47" */
export function formatDateTime(timestamp: number) {
  return `${formatDate(timestamp)} · ${formatTime(timestamp)}`;
}

/** Kunci hari lokal, mis. "2026-11-06" (bulan 0-based), untuk mengelompokkan per hari. */
export function dayKey(timestamp: number) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** "Hari ini" / "Kemarin" / "Sab, 5 Des 2026" */
export function formatDayLabel(timestamp: number, now = Date.now()) {
  const key = dayKey(timestamp);
  if (key === dayKey(now)) return 'Hari ini';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === dayKey(yesterday.getTime())) return 'Kemarin';
  return formatDate(timestamp);
}
