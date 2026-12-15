// Knockout bracket: quarterfinals 1–8, 4–5, 2–7, 3–6 (seeds 1 and 2 can only meet in the final).

import type { Match, Stage, Tournament } from './types';
import { winningSide } from './match';

interface PlanItem {
  id: string;
  stage: Stage;
  seeds?: [number, number];
  from?: { home: string; away: string };
}

export const KO_PLAN: Record<8 | 4, PlanItem[]> = {
  8: [
    { id: 'qf1', stage: 'qf', seeds: [1, 8] },
    { id: 'qf2', stage: 'qf', seeds: [4, 5] },
    { id: 'qf3', stage: 'qf', seeds: [2, 7] },
    { id: 'qf4', stage: 'qf', seeds: [3, 6] },
    { id: 'sf1', stage: 'sf', from: { home: 'W:qf1', away: 'W:qf2' } },
    { id: 'sf2', stage: 'sf', from: { home: 'W:qf3', away: 'W:qf4' } },
    { id: 'f', stage: 'f', from: { home: 'W:sf1', away: 'W:sf2' } },
  ],
  4: [
    { id: 'sf1', stage: 'sf', seeds: [1, 4] },
    { id: 'sf2', stage: 'sf', seeds: [2, 3] },
    { id: 'f', stage: 'f', from: { home: 'W:sf1', away: 'W:sf2' } },
  ],
};

/** The knockout matches, seeded from the final group-stage ranking. */
export function createKnockout(rankingIds: readonly string[], q: 8 | 4, firstSlot: number): Match[] {
  return KO_PLAN[q].map((p, i) => ({
    id: p.id,
    stage: p.stage,
    slot: firstSlot + i,
    home: p.seeds ? rankingIds[p.seeds[0] - 1] || null : null,
    away: p.seeds ? rankingIds[p.seeds[1] - 1] || null : null,
    seeds: p.seeds ?? null,
    from: p.from ?? null,
    goals: [],
    status: 'scheduled',
    startedAt: null,
    endedAt: null,
    pens: null,
    note: null,
  }));
}

type T = Pick<Tournament, 'matches'>;

/** 'W:qf1' → the team that won quarterfinal 1 (null until it has been decided). */
export function resolveRef(t: T, ref: string): string | null {
  const [kind, id] = ref.split(':');
  const m = t.matches[id];
  if (!m) return null;
  const side = winningSide(m);
  if (!side) return null;
  const teams = matchTeams(t, m);
  const win = side === 'h' ? teams.home : teams.away;
  const lose = side === 'h' ? teams.away : teams.home;
  return kind === 'W' ? win : lose;
}

/** The actual teams of a match (in the bracket: the ones that advanced). */
export function matchTeams(t: T, m: Match): { home: string | null; away: string | null } {
  if (!m.from) return { home: m.home, away: m.away };
  return { home: resolveRef(t, m.from.home), away: resolveRef(t, m.from.away) };
}

export function matchWinner(t: T, m: Match): string | null {
  const side = winningSide(m);
  if (!side) return null;
  const teams = matchTeams(t, m);
  return side === 'h' ? teams.home : teams.away;
}

export function champion(t: T): string | null {
  const f = t.matches.f;
  return f ? matchWinner(t, f) : null;
}
