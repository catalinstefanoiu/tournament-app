// Pure updates to the tournament, used by the admin console. With Firestore each one becomes a
// write to a single field (e.g. matches.r1m3), so two admins never overwrite each other's work.

import type { Kit, Match, Player, Registration, Side, Team, Tournament } from '../domain/types';
import { duelPlan } from '../domain/duels';
import { uid } from '../domain/rng';
import { nextKit } from '../domain/kits';

const setMatch = (t: Tournament, id: string, fn: (m: Match) => Match): Tournament => {
  const m = t.matches[id];
  return m ? { ...t, matches: { ...t.matches, [id]: fn(m) } } : t;
};

export const startMatch = (t: Tournament, id: string, now: number) => setMatch(t, id, (m) => ({ ...m, status: 'live', startedAt: now, endedAt: null }));

export const endMatch = (t: Tournament, id: string, now: number) => setMatch(t, id, (m) => ({ ...m, status: 'final', endedAt: now }));

/** A match whose score is entered afterwards: final at once, no clock times (the schedule keeps its estimate). */
export const finishWithoutClock = (t: Tournament, id: string) => setMatch(t, id, (m) => ({ ...m, status: 'final', startedAt: null, endedAt: null }));

/** Extra minutes before match `slot`; 0 removes the delay. */
export const setDelay = (t: Tournament, slot: number, min: number): Tournament => ({ ...t, delay: min > 0 ? { slot, min } : null });

/** Back to live; a match entered without the clock goes back to not started (its goals stay). */
export const reopenMatch = (t: Tournament, id: string) => setMatch(t, id, (m) => ({ ...m, status: m.startedAt ? 'live' : 'scheduled', endedAt: null }));

export function addGoal(t: Tournament, id: string, side: Side, sec: number): { t: Tournament; goalId: string } {
  const goalId = uid('g');
  return { t: setMatch(t, id, (m) => ({ ...m, goals: [...m.goals, { id: goalId, side, player: null, sec }] })), goalId };
}

/** Scorer of a goal. `own`: an own goal by a player of the other team (credited to `side`). */
export const setScorer = (t: Tournament, id: string, goalId: string, player: string | null, own = false) =>
  setMatch(t, id, (m) => ({ ...m, goals: m.goals.map((g) => (g.id === goalId ? { ...g, player, own: own || undefined } : g)) }));

export const removeGoal = (t: Tournament, id: string, goalId: string) => setMatch(t, id, (m) => ({ ...m, goals: m.goals.filter((g) => g.id !== goalId) }));

export const addKick = (t: Tournament, id: string, side: Side, scored: boolean) =>
  setMatch(t, id, (m) => {
    const p = m.pens ?? { h: [], a: [], first: 'h' as Side };
    return { ...m, pens: { ...p, [side]: [...p[side], scored] } };
  });

/** Penalty winner picked directly; null clears the choice. */
export const setPenWinner = (t: Tournament, id: string, winner: Side | null) =>
  setMatch(t, id, (m) => {
    const { winner: _old, ...p } = m.pens ?? { h: [], a: [], first: 'h' as Side };
    return { ...m, pens: winner ? { ...p, winner } : p };
  });

export const undoKick = (t: Tournament, id: string, side: Side) =>
  setMatch(t, id, (m) => (m.pens ? { ...m, pens: { ...m.pens, [side]: m.pens[side].slice(0, -1) } } : m));

export const setKit = (t: Tournament, teamId: string, kit: Kit): Tournament => {
  const team = t.teams[teamId];
  return team ? { ...t, teams: { ...t.teams, [teamId]: { ...team, kit } } } : t;
};

// ------------------------------------------------------------------ teams

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .trim();

/** 3-letter code for tight spots (bracket, TV), unique among `taken`: "Câmpina Boys" → CAM. */
export function shortName(name: string, taken: readonly string[]): string {
  const words = plain(name).split(/\s+/).filter(Boolean);
  const letters = words.join('');
  if (!letters) return 'ECH';
  const last = words[words.length - 1];
  const consonants = letters[0] + letters.slice(1).replace(/[AEIOU]/g, '');
  const candidates = [
    letters.slice(0, 3),
    (words.map((w) => w[0]).join('') + last.slice(1)).slice(0, 3),
    consonants.slice(0, 3),
    letters[0] + letters.slice(2, 4),
  ];
  for (const c of candidates) if (c.length >= 2 && !taken.includes(c)) return c;
  for (let n = 2; n < 100; n++) {
    const c = letters.slice(0, 2) + n;
    if (!taken.includes(c)) return c;
  }
  return letters.slice(0, 3);
}

const nextOrder = (t: Tournament) => Object.values(t.teams).reduce((m, x) => Math.max(m, x.order + 1), 0);
const players = (teamId: string, names: readonly string[]): Player[] =>
  names
    .map((n) => n.trim())
    .filter(Boolean)
    .map((name, k) => ({ id: `${teamId}p${k + 1}${uid()}`, name }));

/** Adds teams by name (one per line in the admin's quick entry). Skips empty lines and names already used. */
export function addTeams(t: Tournament, names: readonly string[]): Tournament {
  let out = t;
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!name) continue;
    const all = Object.values(out.teams);
    if (all.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    const id = uid('t');
    const team: Team = {
      id,
      name,
      short: shortName(name, all.map((x) => x.short)),
      kit: nextKit(all.map((x) => x.kit)),
      players: [],
      order: nextOrder(out),
    };
    out = { ...out, teams: { ...out.teams, [id]: team } };
  }
  return out;
}

/** The team an approved registration becomes. */
export function teamFromRegistration(t: Tournament, r: Pick<Registration, 'team' | 'kit' | 'players'>): Team {
  const all = Object.values(t.teams);
  const id = uid('t');
  const name = r.team.trim();
  return { id, name, short: shortName(name, all.map((x) => x.short)), kit: r.kit, players: players(id, r.players), order: nextOrder(t) };
}

export const putTeam = (t: Tournament, team: Team): Tournament => ({ ...t, teams: { ...t.teams, [team.id]: team } });

export function updateTeam(t: Tournament, id: string, patch: Partial<Omit<Team, 'id'>>): Tournament {
  const team = t.teams[id];
  if (!team) return t;
  const next = { ...team, ...patch };
  if (patch.name && patch.name !== team.name) {
    next.short = shortName(patch.name, Object.values(t.teams).filter((x) => x.id !== id).map((x) => x.short));
  }
  return { ...t, teams: { ...t.teams, [id]: next } };
}

export function removeTeam(t: Tournament, id: string): Tournament {
  if (!t.teams[id]) return t;
  const teams = { ...t.teams };
  delete teams[id];
  return { ...t, teams };
}

/** Roster editing in the admin: names and optional shirt numbers; keeps the ids of kept players. */
export function setPlayers(t: Tournament, teamId: string, rows: { id?: string; name: string; no?: number | null }[]): Tournament {
  const team = t.teams[teamId];
  if (!team) return t;
  const list: Player[] = rows
    .map((r) => ({ ...r, name: r.name.trim().slice(0, 24) }))
    .filter((r) => r.name)
    .map((r) => ({ id: r.id ?? `${teamId}p${uid()}`, name: r.name, ...(typeof r.no === 'number' && Number.isFinite(r.no) ? { no: r.no } : {}) }));
  return { ...t, teams: { ...t.teams, [teamId]: { ...team, players: list } } };
}

// ---------------------------------------------------------------- ties after round 2

const tieId = (teams: readonly string[]) => `tb-${[...teams].sort().join('-')}`;

/** Two teams perfectly level across the line: the winner of the penalty duel goes first. */
export function decidePens(t: Tournament, teams: [string, string], winner: string): Tournament {
  const id = tieId(teams);
  const loser = teams[0] === winner ? teams[1] : teams[0];
  const tb = { id, teams: [...teams], method: 'pens' as const, order: [winner, loser], pens: { h: [], a: [], winner: (teams[0] === winner ? 'h' : 'a') as Side } };
  return { ...t, tieBreaks: { ...t.tieBreaks, [id]: tb } };
}

/**
 * Penalty duels for a tie across the quarterfinal line: the drawn order (`queue`) and the winners so
 * far. Once the last duel is played the order is final and the standings use it.
 */
export function recordDuels(t: Tournament, teams: readonly string[], spots: number, queue: readonly string[], winners: readonly string[]): Tournament {
  const id = tieId(teams);
  const plan = duelPlan(queue, spots, winners);
  const tb = { id, teams: [...teams], method: 'pens' as const, order: plan.order ?? [], pens: null, queue: [...queue], winners: [...winners], spots };
  return { ...t, tieBreaks: { ...t.tieBreaks, [id]: tb } };
}

/** Perfectly level teams that all go through: the order of the drawing of lots, first = higher. */
export function decideLots(t: Tournament, teams: readonly string[], order: readonly string[]): Tournament {
  const id = tieId(teams);
  const tb = { id, teams: [...teams], method: 'lots' as const, order: [...order], pens: null };
  return { ...t, tieBreaks: { ...t.tieBreaks, [id]: tb } };
}

export function removeTieBreak(t: Tournament, id: string): Tournament {
  if (!t.tieBreaks[id]) return t;
  const { [id]: _gone, ...rest } = t.tieBreaks;
  return { ...t, tieBreaks: rest };
}
