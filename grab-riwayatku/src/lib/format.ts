const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** 12000 -> "12.000" */
export function formatThousands(value: number) {
  return Math.trunc(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 12000 -> "Rp 12.000" */
export function formatRupiah(value: number) {
  return `Rp ${formatThousands(value)}`;
}

const pad = (n: number) => n.toString().padStart(2, '0');

/** Epoch ms -> "Sab, 6 Des 2026 · 10.47" */
export function formatDateTime(timestamp: number) {
  const d = new Date(timestamp);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${pad(
    d.getHours()
  )}.${pad(d.getMinutes())}`;
}
