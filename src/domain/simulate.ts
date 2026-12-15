// Made-up results, for the demo data and the dev-only "Simulate" button.

import type { Goal, Pens, Team, TieBreak, Tournament } from './types';
import { duelPlan } from './duels';
import type { Rng } from './rng';
import { shuffle } from './rng';
import { computeStandings } from './standings';
import { penState } from './penalties';

const GOAL_WEIGHTS = [0.24, 0.3, 0.24, 0.13, 0.06, 0.03];

export function randomScore(rng: Rng): [number, number] {
  const one = () => {
    let r = rng();
    for (let i = 0; i < GOAL_WEIGHTS.length; i++) {
      r -= GOAL_WEIGHTS[i];
      if (r <= 0) return i;
    }
    return 0;
  };
  return [one(), one()];
}

/** Goals for a given score, with scorers from the rosters and increasing times. */
export function goalsFor(rng: Rng, home: Team | undefined, away: Team | undefined, h: number, a: number, maxSec: number, idPrefix: string): Goal[] {
  const goals: Goal[] = [];
  const add = (side: 'h' | 'a', team: Team | undefined) => {
    const own = rng() < 0.05;
    const roster = team?.players ?? [];
    goals.push({
      id: `${idPrefix}${goals.length}`,
      side,
      player: own || roster.length === 0 ? null : roster[Math.floor(rng() * Math.min(roster.length, 6))].id,
      own: own || undefined,
      sec: Math.floor(rng() * maxSec),
    });
  };
  for (let i = 0; i < h; i++) add('h', home);
  for (let i = 0; i < a; i++) add('a', away);
  goals.sort((x, y) => x.sec - y.sec);
  goals.forEach((g, i) => (g.id = `${idPrefix}${i}`));
  return goals;
}

/** Penalties until decided: 3 each, then sudden death. */
export function randomPens(rng: Rng, p = 0.72): Pens {
  const pens: Pens = { h: [], a: [], first: 'h' };
  for (let k = 0; k < 40; k++) {
    const st = penState(pens);
    if (st.decided) break;
    pens[st.next!].push(rng() < p);
  }
  return pens;
}

/** Randomly settles the ties that need an admin decision (penalty duels across the line, lots above it). */
export function resolveDecisionsRandomly(t: Tournament, rng: Rng): Tournament {
  const st = computeStandings(t);
  const tieBreaks = { ...t.tieBreaks };
  for (const d of st.decisions) {
    const group = d.teams;
    const id = `tb-${group.slice().sort().join('-')}`;
    let tb: TieBreak;
    if (d.method === 'pens') {
      const queue = shuffle(group, rng);
      const winners: string[] = [];
      for (let plan = duelPlan(queue, d.spots, winners); !plan.order; plan = duelPlan(queue, d.spots, winners)) {
        const duel = plan.duels[plan.duels.length - 1];
        winners.push(penState(randomPens(rng)).winner === 'h' ? duel.a : duel.b);
      }
      tb = { id, teams: group, method: 'pens', order: duelPlan(queue, d.spots, winners).order!, pens: null, queue, winners, spots: d.spots };
    } else tb = { id, teams: group, method: 'lots', order: shuffle(group, rng), pens: null };
    tieBreaks[id] = tb;
  }
  const next = { ...t, tieBreaks };
  // a decision can leave another group level (rare): run once more
  return computeStandings(next).decisions.length && Object.keys(tieBreaks).length < 20 ? resolveDecisionsRandomly(next, rng) : next;
}
