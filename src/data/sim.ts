// The self-playing simulation (?demo=simulare): a whole made-up tournament, played on a virtual clock
// 20 times faster than real time, so a match lasts 45 seconds and the day about 20 minutes. It is
// computed in each browser from the wall clock (everyone watching sees the same moment), starts over
// after a short pause on the champion, and never reads or writes the real data.

import type { Match, Tournament } from '../domain/types';
import { seeded } from '../domain/rng';
import { drawRound1, pairRound2 } from '../domain/pairing';
import { createKnockout, matchTeams } from '../domain/bracket';
import { ranking } from '../domain/standings';
import { goalsFor, randomPens, randomScore, resolveDecisionsRandomly } from '../domain/simulate';
import { isGroupStage } from '../domain/match';
import { demoSettings, makeTeams } from './demo';

export const SIM_SPEED = 20;
const MIN = 60_000;
const SLOT = 20 * MIN; // 15 minutes of play + 5 of break, virtual
const PLAY = 15 * MIN + 20_000; // when the final whistle goes, virtual
const SLOTS = 19;
const LEAD = 45_000; // real time before the first whistle
const HOLD = 4 * MIN; // real time on the champion before starting over
/** The virtual tournament day: 23 December, from 10:00. */
const DAY = new Date(2026, 11, 23, 10, 0, 0).getTime();
const LAST_END = DAY + (SLOTS - 1) * SLOT + PLAY;
/** One full cycle in real time. */
export const SIM_CYCLE = LEAD + (LAST_END - DAY) / SIM_SPEED + HOLD;

/** The simulation's time for a real time. */
export function simTime(real: number): number {
  const p = ((real % SIM_CYCLE) + SIM_CYCLE) % SIM_CYCLE;
  return DAY + (p - LEAD) * SIM_SPEED;
}

const slotStart = (slot: number) => DAY + slot * SLOT;
const R1_END = slotStart(5) + PLAY;
const R2_END = slotStart(11) + PLAY;

let full: Tournament | null = null;

/** The whole day, every match played (built once). */
export function simFull(): Tournament {
  if (full) return full;
  const rng = seeded(2312);
  let t: Tournament = {
    ...demoSettings(),
    id: 'simulare',
    date: '2026-12-23',
    start: '10:00',
    registration: 'closed',
    rostersLocked: true,
    teams: makeTeams(12, rng),
    matches: {},
    tieBreaks: {},
  };
  const add = (m: Match) => {
    t = { ...t, matches: { ...t.matches, [m.id]: play(m) } };
  };
  const play = (m: Match): Match => {
    const teams = matchTeams(t, m);
    const H = teams.home ? t.teams[teams.home] : undefined;
    const A = teams.away ? t.teams[teams.away] : undefined;
    const startedAt = slotStart(m.slot);
    const [h, a] = randomScore(rng);
    const pens = !isGroupStage(m.stage) && h === a ? randomPens(rng) : null;
    return { ...m, status: 'final', startedAt, endedAt: startedAt + PLAY, goals: goalsFor(rng, H, A, h, a, 900, `${m.id}g`), pens };
  };
  const blank = (id: string, stage: Match['stage'], slot: number, home: string, away: string, note: string | null = null): Match => ({
    id,
    stage,
    slot,
    home,
    away,
    goals: [],
    status: 'scheduled',
    startedAt: null,
    endedAt: null,
    pens: null,
    note,
  });
  drawRound1(Object.keys(t.teams), rng).forEach(([h, a], i) => add(blank(`r1m${i + 1}`, 'r1', i, h, a)));
  const r2 = pairRound2(t, rng);
  r2.pairs.forEach(([h, a], i) => add(blank(`r2m${i + 1}`, 'r2', 6 + i, h, a, r2.notes[i] || null)));
  t = resolveDecisionsRandomly(t, rng);
  for (const m of createKnockout(ranking(t), 8, 12)) add(m);
  full = t;
  return t;
}

/** The tournament as it stands at simulation time `v`. */
export function simAt(v: number): Tournament {
  const t = simFull();
  const matches: Record<string, Match> = {};
  for (const m of Object.values(t.matches)) {
    if (m.stage === 'r2' && v < R1_END) continue;
    if (!isGroupStage(m.stage) && v < R2_END) continue;
    const start = m.startedAt ?? 0;
    const end = m.endedAt ?? 0;
    if (v < start) matches[m.id] = { ...m, status: 'scheduled', goals: [], startedAt: null, endedAt: null, pens: null };
    else if (v < end) {
      const sec = (v - start) / 1000;
      matches[m.id] = { ...m, status: 'live', goals: m.goals.filter((g) => g.sec <= sec), endedAt: null, pens: null };
    } else matches[m.id] = m;
  }
  return { ...t, matches, tieBreaks: v < R2_END ? {} : t.tieBreaks };
}

/** A short fingerprint of what is on screen, to skip updates that change nothing. */
export function simKey(t: Tournament): string {
  return Object.values(t.matches)
    .map((m) => `${m.id}${m.status[0]}${m.goals.length}`)
    .join('|');
}
