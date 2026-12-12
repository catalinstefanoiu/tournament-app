// Romanian text helpers.

/** Romanian plural: 1 gol, 5 goluri, 20 de goluri. */
export function count(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const r = Math.abs(n) % 100;
  return n === 0 || (r >= 1 && r <= 19) ? `${n} ${many}` : `${n} de ${many}`;
}

export const pts = (n: number) => count(n, 'punct', 'puncte');
export const goals = (n: number) => count(n, 'gol', 'goluri');

/** +2, 0, −1 (with a real minus sign). */
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

/** '2026-12-23' → { day: 23, month: 'decembrie', year: 2026 } */
export function dayParts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { day: d, month: MONTHS[m - 1] ?? '', year: y };
}

/** Clock text for a match in progress: 07:24 */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** "în 5 min", "acum" */
export function inMinutes(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m <= 0) return 'acum';
  if (m < 60) return `în ${m} min`;
  const h = Math.floor(m / 60);
  return `în ${h} h ${String(m % 60).padStart(2, '0')} min`;
}
