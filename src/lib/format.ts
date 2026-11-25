/**
 * Formatting helpers for Indonesian conventions (Rp, dot as thousands
 * separator). Implemented by hand so output is identical on iOS, Android and
 * web, whatever Intl data the device has.
 */

export const formatNumber = (n: number): string =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Rp5.350.000 (Indonesian convention: no space after "Rp") */
export const formatRupiah = (n: number): string => `Rp${formatNumber(n)}`;

/** Rp5.000.000 – Rp5.500.000 */
export const formatRupiahRange = (min: number, max: number): string => `${formatRupiah(min)} – ${formatRupiah(max)}`;

/** Compact form for tight spaces: Rp5,35 jt · Rp165 jt · Rp850 rb */
export const formatRupiahCompact = (n: number): string => {
  if (n >= 1_000_000_000) return `Rp${trim(n / 1_000_000_000)} M`;
  if (n >= 1_000_000) return `Rp${trim(n / 1_000_000)} jt`;
  if (n >= 1_000) return `Rp${trim(n / 1_000)} rb`;
  return `Rp${n}`;
};

const trim = (v: number) =>
  (v >= 100 ? Math.round(v).toString() : v.toFixed(2).replace(/\.?0+$/, '')).replace('.', ',');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 25 Nov 2026 */
export const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/** "Just now", "3h ago", "Yesterday", "4 days ago", or a date. */
export const formatRelative = (iso: string, now: Date = new Date()): string => {
  const diff = now.getTime() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
};
