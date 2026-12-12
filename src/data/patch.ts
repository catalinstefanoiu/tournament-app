// The smallest Firestore update that turns one tournament into the next: one field per changed
// team, match or tie-break (e.g. 'matches.r1m3'), so two admins working on different matches never
// overwrite each other, and a goal costs one small write.

import type { Tournament } from '../domain/types';

/** Marks a field to delete (becomes deleteField() in the Firestore update). */
export const DELETE = Symbol('delete');

const MAPS = new Set(['teams', 'matches', 'tieBreaks']);

/** Deep equality for plain JSON-like data; an undefined property counts as missing. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const B = b as unknown[];
    return a.length === B.length && a.every((x, i) => same(x, B[i]));
  }
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const k of keys) if (!same(A[k], B[k])) return false;
  return true;
}

export function diffTournament(prev: Tournament, next: Tournament): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const P = prev as unknown as Record<string, unknown>;
  const N = next as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(P), ...Object.keys(N)])) {
    if (k === 'id') continue; // the document id, not a field
    const a = P[k];
    const b = N[k];
    if (MAPS.has(k)) {
      const A = (a ?? {}) as Record<string, unknown>;
      const B = (b ?? {}) as Record<string, unknown>;
      for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
        if (!(id in B) || B[id] === undefined) {
          if (id in A) out[`${k}.${id}`] = DELETE;
        } else if (!same(A[id], B[id])) out[`${k}.${id}`] = B[id];
      }
    } else if (!same(a, b)) out[k] = b === undefined ? DELETE : b;
  }
  return out;
}
