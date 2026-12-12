import type { Pens, Side } from './types';

/** Rulebook: 3 kicks each, then "obligatea" (sudden death, one kick each until decided). */
export const REGULAR_KICKS = 3;

export interface PenState {
  h: number;
  a: number;
  kicksH: number;
  kicksA: number;
  decided: boolean;
  winner: Side | null;
  /** Who takes the next kick (null once decided). */
  next: Side | null;
  /** Past the 3 regular kicks: sudden death ("obligatea"). */
  sudden: boolean;
}

export function penState(p: Pens | null | undefined, regular = REGULAR_KICKS): PenState {
  const H = p?.h ?? [];
  const A = p?.a ?? [];
  const first: Side = p?.first ?? 'h';
  const h = H.filter(Boolean).length;
  const a = A.filter(Boolean).length;
  const nh = H.length;
  const na = A.length;

  let winner: Side | null = null;
  if (nh <= regular && na <= regular) {
    // within the first 3: decided once one side can no longer catch up
    if (h > a + (regular - na)) winner = 'h';
    else if (a > h + (regular - nh)) winner = 'a';
  }
  if (!winner && nh === na && nh >= regular && h !== a) winner = h > a ? 'h' : 'a';
  // Picked by hand (kicks not entered): the kicks, when there are any that decide, take precedence.
  if (!winner && (p?.winner === 'h' || p?.winner === 'a')) winner = p.winner;

  const decided = winner !== null;
  let next: Side | null = null;
  if (!decided) {
    const nFirst = first === 'h' ? nh : na;
    const nSecond = first === 'h' ? na : nh;
    next = nFirst === nSecond ? first : first === 'h' ? 'a' : 'h';
  }
  const sudden = Math.max(nh, na) > regular || (nh >= regular && na >= regular && !decided);
  return { h, a, kicksH: nh, kicksA: na, decided, winner, next, sudden };
}
