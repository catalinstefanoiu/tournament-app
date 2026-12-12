// Demo data for the mockup: the 12 kits from the video, made-up teams and a tournament frozen at
// different moments of the day (?demo=inainte | etapa1 | etapa2 | sferturi | campion).

import type { Match, Team, Tournament } from '../domain/types';
import { seeded, shuffle, type Rng } from '../domain/rng';
import { DEFAULT_KITS } from '../domain/kits';
import { drawRound1, pairRound2 } from '../domain/pairing';
import { createKnockout, matchTeams } from '../domain/bracket';
import { ranking } from '../domain/standings';
import { goalsFor, randomPens, randomScore, resolveDecisionsRandomly } from '../domain/simulate';
import { isGroupStage } from '../domain/match';

export const SCENARIOS = [
  { id: 'inainte', label: 'Înainte de turneu' },
  { id: 'etapa1', label: 'Etapa 1 · meci live' },
  { id: 'etapa2', label: 'Etapa 2 · meci live' },
  { id: 'sferturi', label: 'Sferturi · meci live' },
  { id: 'campion', label: 'După finală' },
] as const;

export type Scenario = (typeof SCENARIOS)[number]['id'];

export const isScenario = (s: string | null): s is Scenario => SCENARIOS.some((x) => x.id === s);

const NAMES: [string, string][] = [
  ['Viitorul', 'VII'],
  ['Old Boys', 'OLD'],
  ['Prietenii', 'PRI'],
  ['Fulgerul', 'FUL'],
  ['Vulturii', 'VUL'],
  ['Gloria', 'GLO'],
  ['Câmpina Boys', 'CMP'],
  ['Juniorii', 'JUN'],
  ['Veteranii', 'VET'],
  ['Torpila', 'TOR'],
  ['Dealul Mare', 'DEA'],
  ['Avântul', 'AVA'],
];

const FIRST = ['Andrei', 'Mihai', 'Alex', 'Vlad', 'Ionuț', 'Cristi', 'George', 'Bogdan', 'Florin', 'Marius', 'Adrian', 'Sorin', 'Darius', 'Robert', 'Gabi', 'Ștefan', 'Paul', 'Dani', 'Tudor', 'Matei', 'Rareș', 'Victor', 'Lucian', 'Ovidiu', 'Silviu', 'Costin', 'Emil', 'Iulian', 'Denis', 'Horia'];
const INITIALS = 'ABCDEFGHIJLMNOPRSTVZ';

function makeTeams(n: number, rng: Rng): Record<string, Team> {
  const teams: Record<string, Team> = {};
  for (let i = 0; i < n; i++) {
    const id = `t${i + 1}`;
    const firsts = shuffle(FIRST, rng).slice(0, 7);
    const numbers = shuffle(Array.from({ length: 30 }, (_, k) => k + 2), rng);
    teams[id] = {
      id,
      name: NAMES[i][0],
      short: NAMES[i][1],
      kit: { ...DEFAULT_KITS[i] },
      order: i,
      players: firsts.map((f, k) => ({
        id: `${id}p${k + 1}`,
        name: `${f} ${INITIALS[Math.floor(rng() * INITIALS.length)]}.`,
        no: k === 0 ? 1 : numbers[k],
      })),
    };
  }
  return teams;
}

function settings(): Omit<Tournament, 'teams' | 'matches' | 'tieBreaks'> {
  return {
    id: 'demo',
    name: 'Turneu caritabil de fotbal în sală',
    date: '2026-12-23',
    venue: 'Sala de sport Cornu',
    start: '10:00',
    matchMin: 15,
    breakMin: 5,
    qualifiers: 8,
    capacity: 12,
    registration: 'open',
    fee: '300 lei / echipă',
    rostersLocked: false,
    delay: null,
  };
}

/** Index of the match in progress in each scenario (19 = all 19 played). */
const LIVE_SLOT: Record<Scenario, number> = { inainte: -1, etapa1: 3, etapa2: 9, sferturi: 13, campion: 19 };
const LIVE_SEC = 7 * 60 + 24;

const pad = (n: number) => String(n).padStart(2, '0');

export function buildDemo(s: Scenario, now = Date.now()): Tournament {
  const rng = seeded(2312);
  if (s === 'inainte') return { ...settings(), teams: makeTeams(9, rng), matches: {}, tieBreaks: {} };

  const L = LIVE_SLOT[s];
  const slotMs = (15 + 5) * 60_000;
  const startOf = (slot: number) => now - (L - slot) * slotMs - LIVE_SEC * 1000;
  const first = new Date(startOf(0));

  let t: Tournament = {
    ...settings(),
    date: `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(first.getDate())}`,
    start: `${pad(first.getHours())}:${pad(first.getMinutes())}`,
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
    if (m.slot > L) return m;
    const teams = matchTeams(t, m);
    const H = teams.home ? t.teams[teams.home] : undefined;
    const A = teams.away ? t.teams[teams.away] : undefined;
    const startedAt = startOf(m.slot);
    let [h, a] = randomScore(rng);
    if (m.stage === 'r1' && m.slot === 4) [h, a] = [1, 1];
    if (m.slot === L) {
      [h, a] = [Math.min(h, 2), Math.min(a, 1)];
      return { ...m, status: 'live', startedAt, goals: goalsFor(rng, H, A, h, a, LIVE_SEC, `${m.id}g`) };
    }
    const pens = !isGroupStage(m.stage) && h === a ? randomPens(rng) : null;
    return { ...m, status: 'final', startedAt, endedAt: startedAt + 15.5 * 60_000, goals: goalsFor(rng, H, A, h, a, 900, `${m.id}g`), pens };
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
  if (L < 6) return t;

  const r2 = pairRound2(t, rng);
  r2.pairs.forEach(([h, a], i) => add(blank(`r2m${i + 1}`, 'r2', 6 + i, h, a, r2.notes[i] || null)));
  if (L < 12) return t;

  t = resolveDecisionsRandomly(t, rng);
  for (const m of createKnockout(ranking(t), 8, 12)) add(m);
  return t;
}
