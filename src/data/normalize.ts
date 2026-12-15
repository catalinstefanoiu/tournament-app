// Turns whatever is stored in Firestore into a complete Tournament, so a missing or odd field (an
// older document, a hand edit in the Firebase console) never breaks a screen.

import type { Goal, Kit, Match, MatchStatus, Pens, Player, RegistrationMode, Side, Stage, Team, TieBreak, Tournament } from '../domain/types';
import { DEFAULT_KITS, PATTERNS } from '../domain/kits';

/** Settings of a new tournament; the admin changes them in Setări. */
export const DEFAULTS: Omit<Tournament, 'id'> = {
  name: 'Turneu caritabil de fotbal în sală',
  date: '2026-12-23',
  venue: 'Sala de sport Cornu',
  start: '10:00',
  matchMin: 15,
  breakMin: 5,
  qualifiers: 8,
  capacity: 12,
  registration: 'closed',
  fee: '300 lei / echipă',
  rostersLocked: false,
  delay: null,
  teams: {},
  matches: {},
  tieBreaks: {},
};

/** What the screens show while the data is loading. */
export const EMPTY: Tournament = { id: '', ...DEFAULTS };

export function newTournament(id: string, over: Partial<Tournament> = {}): Tournament {
  return { ...DEFAULTS, ...over, id };
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const oneOf = <T extends string>(v: unknown, options: readonly T[], d: T): T => (options.includes(v as T) ? (v as T) : d);

const STAGES: readonly Stage[] = ['r1', 'r2', 'qf', 'sf', 'f'];
const STATUSES: readonly MatchStatus[] = ['scheduled', 'live', 'final'];
const MODES: readonly RegistrationMode[] = ['closed', 'local', 'open'];

function kit(v: unknown, i: number): Kit {
  const k = obj(v);
  const d = DEFAULT_KITS[i % DEFAULT_KITS.length];
  return { pattern: oneOf(k.pattern, PATTERNS, d.pattern), a: str(k.a, d.a), b: str(k.b, d.b) };
}

function team(id: string, v: unknown, i: number): Team {
  const t = obj(v);
  const name = str(t.name, 'Echipă');
  const players: Player[] = arr(t.players).map((p, k) => {
    const o = obj(p);
    const no = typeof o.no === 'number' ? o.no : undefined;
    return { id: str(o.id, `${id}p${k + 1}`), name: str(o.name), ...(no !== undefined ? { no } : {}) };
  });
  return { id, name, short: str(t.short, name.slice(0, 3).toUpperCase()), kit: kit(t.kit, i), players, order: num(t.order, i) };
}

const bools = (v: unknown): boolean[] => arr(v).map(Boolean);

function pens(v: unknown): Pens | null {
  if (!v || typeof v !== 'object') return null;
  const p = obj(v);
  const first: Side | null = p.first === 'h' || p.first === 'a' ? p.first : null;
  const winner: Side | null = p.winner === 'h' || p.winner === 'a' ? p.winner : null;
  return { h: bools(p.h), a: bools(p.a), ...(first ? { first } : {}), ...(winner ? { winner } : {}) };
}

function match(id: string, v: unknown, i: number): Match {
  const m = obj(v);
  const goals: Goal[] = arr(m.goals).map((g, k) => {
    const o = obj(g);
    return { id: str(o.id, `${id}g${k}`), side: o.side === 'a' ? 'a' : 'h', player: strOrNull(o.player), ...(o.own ? { own: true } : {}), sec: num(o.sec, 0) };
  });
  const from = obj(m.from);
  const seeds = arr(m.seeds);
  return {
    id,
    stage: oneOf(m.stage, STAGES, 'r1'),
    slot: num(m.slot, i),
    home: strOrNull(m.home),
    away: strOrNull(m.away),
    from: typeof from.home === 'string' && typeof from.away === 'string' ? { home: from.home, away: from.away } : null,
    seeds: seeds.length === 2 && seeds.every((n) => typeof n === 'number') ? [seeds[0] as number, seeds[1] as number] : null,
    goals,
    status: oneOf(m.status, STATUSES, 'scheduled'),
    startedAt: typeof m.startedAt === 'number' ? m.startedAt : null,
    endedAt: typeof m.endedAt === 'number' ? m.endedAt : null,
    pens: pens(m.pens),
    note: strOrNull(m.note),
  };
}

function tieBreak(id: string, v: unknown): TieBreak {
  const b = obj(v);
  return {
    id,
    teams: arr(b.teams).filter((x): x is string => typeof x === 'string'),
    method: b.method === 'pens' ? 'pens' : 'lots',
    order: arr(b.order).filter((x): x is string => typeof x === 'string'),
    pens: pens(b.pens),
    queue: Array.isArray(b.queue) ? b.queue.filter((x): x is string => typeof x === 'string') : null,
    winners: Array.isArray(b.winners) ? b.winners.filter((x): x is string => typeof x === 'string') : null,
    spots: typeof b.spots === 'number' ? b.spots : null,
  };
}

function delay(v: unknown): Tournament['delay'] {
  const d = obj(v);
  return typeof d.slot === 'number' && typeof d.min === 'number' && d.min > 0 ? { slot: d.slot, min: d.min } : null;
}

const mapOf = <T,>(v: unknown, fn: (id: string, x: unknown, i: number) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(obj(v)).map(([id, x], i) => [id, fn(id, x, i)]));

export function normalizeTournament(raw: unknown, id: string): Tournament {
  const r = obj(raw);
  const d = DEFAULTS;
  return {
    id,
    name: str(r.name, d.name),
    date: str(r.date, d.date),
    venue: str(r.venue, d.venue),
    start: str(r.start, d.start),
    matchMin: num(r.matchMin, d.matchMin),
    breakMin: num(r.breakMin, d.breakMin),
    qualifiers: r.qualifiers === 4 ? 4 : 8,
    capacity: num(r.capacity, d.capacity),
    registration: oneOf(r.registration, MODES, d.registration),
    fee: str(r.fee, d.fee),
    rostersLocked: r.rostersLocked === true,
    delay: delay(r.delay),
    teams: mapOf(r.teams, team),
    matches: mapOf(r.matches, match),
    tieBreaks: mapOf(r.tieBreaks, (tid, x) => tieBreak(tid, x)),
  };
}
