// Test helpers: a small tournament built from hand-written results.
import type { Match, Stage, Tournament } from './types';
import { DEFAULT_KITS } from './kits';

export type Res = [Stage, string, string, number, number];

export function mkTournament(teamIds: string[], results: Res[], extra: Partial<Tournament> = {}): Tournament {
  const teams: Tournament['teams'] = {};
  teamIds.forEach((id, i) => {
    teams[id] = { id, name: id, short: id.slice(0, 3).toUpperCase(), kit: DEFAULT_KITS[i % 12], players: [{ id: `${id}-p1`, name: `${id} Player` }], order: i };
  });
  const matches: Tournament['matches'] = {};
  results.forEach(([stage, home, away, h, a], i) => {
    const goals = [
      ...Array.from({ length: h }, (_, k) => ({ id: `g${i}h${k}`, side: 'h' as const, player: `${home}-p1`, sec: 60 * k })),
      ...Array.from({ length: a }, (_, k) => ({ id: `g${i}a${k}`, side: 'a' as const, player: `${away}-p1`, sec: 60 * k + 30 })),
    ];
    const m: Match = { id: `m${i}`, stage, slot: i, home, away, goals, status: 'final' };
    matches[m.id] = m;
  });
  return {
    id: 'test',
    name: 'Test',
    date: '2026-12-23',
    venue: 'Sala',
    start: '10:00',
    matchMin: 15,
    breakMin: 5,
    qualifiers: 8,
    capacity: 12,
    registration: 'closed',
    fee: '',
    rostersLocked: false,
    teams,
    matches,
    tieBreaks: {},
    ...extra,
    delay: extra.delay ?? null,
  };
}
