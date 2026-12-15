// Who goes through to the knockout once round 2 is over, and why: the facts behind the pop-up that
// everyone sees at the end of the group stage. Built on computeStandings, so it follows exactly the
// same tiebreakers as the table.

import type { Tournament } from './types';
import { computeStandings, type Criterion, type Row } from './standings';
import { score } from './match';

/** One step of a resolved tie: `above` finished ahead of `below` because of `by`. */
export interface TieStep {
  above: string;
  below: string;
  by: Criterion;
  /** The two values compared (goal difference, goals…); null for head-to-head, penalties, lots. */
  a: number | null;
  b: number | null;
}

/** Teams level on points across the qualifying line, already separated by the tiebreakers. */
export interface CutExplained {
  pts: number;
  /** Final order of the level teams. */
  teams: string[];
  /** Those of them who go through. */
  through: string[];
  steps: TieStep[];
}

/** A perfect tie still waiting for a decision on the day (penalty duels across the line, lots above it). */
export interface PendingTie {
  teams: string[];
  method: 'pens' | 'lots';
  /** First and last place the tied teams share, 1-based. */
  from: number;
  to: number;
  /** How many of them go through (0 when the tie is only about the order inside the top places). */
  spots: number;
  /** Two teams: did they play each other? (if not, there was no head-to-head to look at) */
  met: boolean;
}

export interface Qualification {
  qualifiers: number;
  /** Sure to go through, in standings order. */
  qualified: string[];
  /** Sure to be out, in standings order. */
  out: string[];
  /** The tie on the qualifying line, when it is still open. */
  cut: PendingTie | null;
  /** How a tie on the qualifying line was settled, when it was. */
  explained: CutExplained | null;
  /** Open ties among the qualified teams: they only change the knockout pairings. */
  seedTies: PendingTie[];
  /** Changes whenever the outcome changes: shows the pop-up again. */
  key: string;
}

const VALUE: Partial<Record<Criterion, keyof Row>> = { gd: 'gd', gf: 'gf', oppPts: 'oppPts', oppGd: 'oppGd', oppGf: 'oppGf' };

type T = Pick<Tournament, 'teams' | 'matches' | 'tieBreaks' | 'qualifiers'>;

/** null until every round 1 and round 2 match is final. */
export function qualification(t: T): Qualification | null {
  const st = computeStandings(t);
  if (!st.complete) return null;
  const rows = st.rows;
  const q = Math.min(t.qualifiers, rows.length);

  const pendingOf = (group: number, onLine: boolean): PendingTie => {
    const idx = rows.flatMap((r, i) => (r.tieGroup === group ? [i] : []));
    const teams = idx.map((i) => rows[i].team);
    const met =
      teams.length === 2 &&
      Object.values(t.matches).some(
        (m) => m.status === 'final' && ((m.home === teams[0] && m.away === teams[1]) || (m.home === teams[1] && m.away === teams[0])),
      );
    return {
      teams,
      method: onLine ? 'pens' : 'lots',
      from: idx[0] + 1,
      to: idx[idx.length - 1] + 1,
      spots: idx.filter((i) => i < q).length,
      met,
    };
  };

  // An open tie across the line: the last qualifying place and the first one out are perfectly level.
  const onLine = q < rows.length && rows[q - 1].tieGroup !== null && rows[q - 1].tieGroup === rows[q].tieGroup;
  const cut = onLine ? pendingOf(rows[q - 1].tieGroup!, true) : null;
  const inCut = new Set(cut?.teams ?? []);

  const qualified = rows.slice(0, q).map((r) => r.team).filter((id) => !inCut.has(id));
  const out = rows.slice(q).map((r) => r.team).filter((id) => !inCut.has(id));

  // Level on points across the line but separated by the tiebreakers: say how.
  let explained: CutExplained | null = null;
  if (!cut && q < rows.length && rows[q - 1].pts === rows[q].pts) {
    const pts = rows[q - 1].pts;
    const idx = rows.flatMap((r, i) => (r.pts === pts ? [i] : []));
    const steps: TieStep[] = [];
    for (const i of idx.slice(1)) {
      const r = rows[i];
      if (!r.tieBy) continue;
      const key = VALUE[r.tieBy];
      steps.push({
        above: rows[i - 1].team,
        below: r.team,
        by: r.tieBy,
        a: key ? (rows[i - 1][key] as number) : null,
        b: key ? (r[key] as number) : null,
      });
    }
    explained = { pts, teams: idx.map((i) => rows[i].team), through: idx.filter((i) => i < q).map((i) => rows[i].team), steps };
  }

  const seen = new Set<number>(cut ? [rows[q - 1].tieGroup!] : []);
  const seedTies: PendingTie[] = [];
  rows.slice(0, q).forEach((r) => {
    if (r.tieGroup === null || seen.has(r.tieGroup)) return;
    seen.add(r.tieGroup);
    seedTies.push(pendingOf(r.tieGroup, false));
  });

  const key = JSON.stringify([qualified, cut?.teams ?? null, seedTies.map((s) => s.teams)]);
  return { qualifiers: q, qualified, out, cut, explained, seedTies, key };
}

/** Points a team took from a direct match, for tests and texts. */
export function directResult(t: Pick<Tournament, 'matches'>, x: string, y: string): [number, number] | null {
  const m = Object.values(t.matches).find((m) => m.status === 'final' && ((m.home === x && m.away === y) || (m.home === y && m.away === x)));
  if (!m) return null;
  const [h, a] = score(m);
  return m.home === x ? [h, a] : [a, h];
}
