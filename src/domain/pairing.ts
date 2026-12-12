// Pairings: round 1 is drawn by lot, round 2 follows the rulebook (§4 and §7).
//
// Round 2: enumerate every perfect matching (10,395 for 12 teams), drop rematches and keep the
// cheapest. Pairs within the same points group cost 0. When a group cannot be paired within itself,
// the lowest-ranked team of the upper group moves down and the highest-ranked team of the lower
// group moves up. Among equally good options, the draw decides.

import type { Tournament } from './types';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { computeStandings } from './standings';
import { matchesOf } from './match';

export type Pair = [string, string];

export function drawRound1(teamIds: readonly string[], rng: Rng): Pair[] {
  const s = shuffle(teamIds, rng);
  const pairs: Pair[] = [];
  for (let i = 0; i + 1 < s.length; i += 2) pairs.push([s[i], s[i + 1]]);
  return pairs;
}

export interface Round2 {
  pairs: Pair[];
  /** Explanation shown for each pair (empty when nothing special happened). */
  notes: string[];
  /** How many equally good options existed (the draw picked one). */
  options: number;
  rematches: number;
}

const REMATCH = 1_000_000;
const pl = (p: number) => (p === 1 ? 'punct' : 'puncte');

type T = Pick<Tournament, 'teams' | 'matches' | 'tieBreaks' | 'qualifiers'>;

export function pairRound2(t: T, rng: Rng): Round2 {
  const rows = computeStandings(t, { stages: ['r1'] }).rows;
  const ids = rows.map((r) => r.team);
  const n = ids.length;
  const pts = rows.map((r) => r.pts);
  const rank = rows.map((r) => r.rank);
  const levels = [...new Set(pts)].sort((a, b) => b - a);
  const g = pts.map((p) => levels.indexOf(p));
  const sameGroup = (i: number) => ids.map((_, j) => j).filter((j) => g[j] === g[i]);
  const below = ids.map((_, i) => sameGroup(i).filter((j) => rank[j] > rank[i]).length);
  const above = ids.map((_, i) => sameGroup(i).filter((j) => rank[j] < rank[i]).length);

  const played = new Set<string>();
  for (const m of matchesOf(t, ['r1'])) {
    if (!m.home || !m.away) continue;
    played.add(`${m.home}|${m.away}`);
    played.add(`${m.away}|${m.home}`);
  }
  const rematch = (i: number, j: number) => played.has(`${ids[i]}|${ids[j]}`);

  const cost = (i: number, j: number): number => {
    let c = rematch(i, j) ? REMATCH : 0;
    if (g[i] !== g[j]) {
      const d = Math.abs(g[i] - g[j]);
      const up = g[i] < g[j] ? i : j;
      const low = up === i ? j : i;
      c += 1000 * d * d + 10 * below[up] + 10 * above[low];
    }
    return c;
  };

  const used = new Array<boolean>(n).fill(false);
  const cur: number[] = [];
  let best = Infinity;
  let bests: number[][] = [];
  const rec = (acc: number) => {
    if (acc > best) return;
    const i = used.indexOf(false);
    if (i === -1) {
      if (acc < best) {
        best = acc;
        bests = [];
      }
      bests.push(cur.slice());
      return;
    }
    used[i] = true;
    for (let j = i + 1; j < n; j++) {
      if (used[j]) continue;
      used[j] = true;
      cur.push(i, j);
      rec(acc + cost(i, j));
      cur.pop();
      cur.pop();
      used[j] = false;
    }
    used[i] = false;
  };
  rec(0);

  const chosen = bests[Math.floor(rng() * bests.length)] ?? [];
  const partner = new Array<number>(n).fill(-1);
  const idx: [number, number][] = [];
  for (let k = 0; k < chosen.length; k += 2) {
    const [i, j] = [chosen[k], chosen[k + 1]];
    partner[i] = j;
    partner[j] = i;
    idx.push(rank[i] <= rank[j] ? [i, j] : [j, i]);
  }
  idx.sort((x, y) => Math.min(g[x[0]], g[x[1]]) - Math.min(g[y[0]], g[y[1]]) || Math.max(g[x[0]], g[x[1]]) - Math.max(g[y[0]], g[y[1]]) || rank[x[0]] - rank[y[0]]);

  // Explanations (shown in Romanian): who leaves their points group and why.
  const name = (i: number) => t.teams[ids[i]]?.name ?? ids[i];
  const teamNote = new Map<number, string>();
  for (const level of new Set(g)) {
    const members = ids.map((_, i) => i).filter((i) => g[i] === level);
    const out = members.filter((i) => partner[i] >= 0 && g[partner[i]] !== level);
    if (!out.length) continue;
    if (out.length === members.length && members.length === 2 && rematch(members[0], members[1])) {
      const txt = `${name(members[0])} și ${name(members[1])} au mai jucat, așa că nu se întâlnesc din nou; sorții au decis cine joacă cu ce grupă.`;
      members.forEach((i) => teamNote.set(i, txt));
      continue;
    }
    for (const i of out) {
      const down = g[partner[i]] > g[i];
      const tied = members.filter((j) => rank[j] === rank[i]).length > 1;
      const extreme = down ? 'cea mai slab clasată' : 'cea mai bine clasată';
      teamNote.set(i, `${name(i)} ${down ? 'coboară' : 'urcă'}: ${extreme} echipă cu ${pts[i]} ${pl(pts[i])}${tied ? ' (trasă la sorți dintre cele la egalitate)' : ''}.`);
    }
  }

  const pairs: Pair[] = idx.map(([i, j]) => [ids[i], ids[j]]);
  const notes = idx.map(([i, j]) => [...new Set([teamNote.get(i), teamNote.get(j)].filter(Boolean))].join(' '));
  const rematches = idx.filter(([i, j]) => rematch(i, j)).length;
  return { pairs, notes, options: bests.length, rematches };
}
