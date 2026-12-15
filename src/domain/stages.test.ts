import { describe, expect, it } from 'vitest';
import { clearStage, setKnockout, setRound1, setRound2, steps } from './stages';
import { drawRound1, pairRound2 } from './pairing';
import { seeded } from './rng';
import { mkTournament } from './testkit';
import type { Match, Tournament } from './types';
import { decidePens } from '../data/ops';
import { qualification } from './qualification';

const TWELVE = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

/** Plays every scheduled match of a stage: home wins by the slot's parity, or a draw. */
function play(t: Tournament, stage: Match['stage'], score: (m: Match) => [number, number]): Tournament {
  const matches = { ...t.matches };
  for (const m of Object.values(matches)) {
    if (m.stage !== stage) continue;
    const [h, a] = score(m);
    const goals = [
      ...Array.from({ length: h }, (_, k) => ({ id: `${m.id}h${k}`, side: 'h' as const, player: null, sec: k * 60 })),
      ...Array.from({ length: a }, (_, k) => ({ id: `${m.id}a${k}`, side: 'a' as const, player: null, sec: k * 60 + 30 })),
    ];
    matches[m.id] = { ...m, goals, status: 'final' };
  }
  return { ...t, matches };
}

describe('creating the matches', () => {
  it('walks a whole day: round 1, round 2, quarterfinals', () => {
    let t = mkTournament(TWELVE, []);
    expect(steps(t).r1).toEqual({ kind: 'ready' });
    expect(steps(t).r2.kind).toBe('wait');

    t = setRound1(t, drawRound1(Object.keys(t.teams), seeded(1)));
    const r1 = Object.values(t.matches);
    expect(r1).toHaveLength(6);
    expect(r1.map((m) => m.slot).sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(steps(t).r1).toEqual({ kind: 'done', redo: true });
    expect(steps(t).r2).toMatchObject({ kind: 'wait', why: expect.stringContaining('0 din 6') });

    t = play(t, 'r1', (m) => (m.slot % 3 === 0 ? [1, 1] : [2, 0]));
    expect(steps(t).r1).toEqual({ kind: 'done', redo: false });
    expect(steps(t).r2).toEqual({ kind: 'ready' });

    const r2 = pairRound2(t, seeded(2));
    t = setRound2(t, r2.pairs, r2.notes);
    const slots = Object.values(t.matches).filter((m) => m.stage === 'r2').map((m) => m.slot).sort((a, b) => a - b);
    expect(slots).toEqual([6, 7, 8, 9, 10, 11]);

    t = play(t, 'r2', (m) => [m.slot - 5, 0]);
    let s = steps(t);
    // perfect ties on the line or among the qualified: record them first
    for (let k = 0; k < 5 && s.ko.kind === 'wait'; k++) {
      const q = qualification(t)!;
      const tie = q.cut?.teams ?? q.seedTies[0]?.teams;
      expect(tie).toBeDefined();
      t = decidePens(t, [tie![0], tie![1]], tie![0]);
      s = steps(t);
    }
    expect(s.ko).toEqual({ kind: 'ready' });
    t = setKnockout(t);
    const qf = Object.values(t.matches).filter((m) => m.stage === 'qf');
    expect(qf).toHaveLength(4);
    expect(t.matches.qf1.slot).toBe(12);
    expect(steps(t).koStale).toBe(false);
  });

  it('an odd number of teams cannot be drawn', () => {
    expect(steps(mkTournament(TWELVE.slice(0, 11), [])).r1).toMatchObject({ kind: 'wait', why: expect.stringContaining('impar') });
  });

  it('a team added after the draw is flagged, and the draw can be redone', () => {
    let t = setRound1(mkTournament(TWELVE.slice(0, 10), []), drawRound1(TWELVE.slice(0, 10), seeded(3)));
    t = { ...t, teams: { ...t.teams, ...mkTournament(['K', 'L'], []).teams } };
    expect(steps(t).missing).toEqual(['K', 'L']);
    t = setRound1(clearStage(t, 'r1'), drawRound1(Object.keys(t.teams), seeded(3)));
    expect(Object.values(t.matches)).toHaveLength(6);
    expect(steps(t).missing).toEqual([]);
  });

  it('a corrected group result after the quarterfinals were made is flagged', () => {
    let t = setRound1(mkTournament(TWELVE, []), drawRound1(TWELVE, seeded(1)));
    t = play(t, 'r1', (m) => [m.slot, 0]);
    const r2 = pairRound2(t, seeded(2));
    t = play(setRound2(t, r2.pairs), 'r2', (m) => [0, m.slot - 5]);
    t = setKnockout(t);
    expect(steps(t).koStale).toBe(false);
    // the last round-2 match actually ended the other way round
    const last = Object.values(t.matches).find((m) => m.slot === 11)!;
    t = { ...t, matches: { ...t.matches, [last.id]: { ...last, goals: last.goals.map((g) => ({ ...g, side: 'h' as const })) } } };
    expect(steps(t).koStale).toBe(true);
  });
});
