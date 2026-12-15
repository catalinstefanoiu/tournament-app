import { describe, expect, it } from 'vitest';
import { qualification } from './qualification';
import { mkTournament, type Res } from './testkit';
import { decidePens, recordDuels, removeTieBreak } from '../data/ops';
import { duelPlan } from './duels';

// Same 10 teams as standings.test.ts. Final order: S U V T X Y Z P Q R. P and Q are perfectly level
// (1 point, -1, no goals, 0-0 between them).
const TEN = ['P', 'Q', 'R', 'S', 'T', 'U', 'V', 'X', 'Y', 'Z'];
const RES: Res[] = [
  ['r1', 'X', 'P', 1, 0],
  ['r1', 'Y', 'Q', 1, 0],
  ['r1', 'Z', 'R', 1, 0],
  ['r1', 'S', 'T', 1, 0],
  ['r1', 'U', 'V', 0, 0],
  ['r2', 'S', 'X', 1, 0],
  ['r2', 'U', 'Y', 1, 0],
  ['r2', 'V', 'Z', 1, 0],
  ['r2', 'T', 'R', 2, 0],
  ['r2', 'P', 'Q', 0, 0],
];

describe('end of round 2', () => {
  it('says nothing while round 2 is still being played', () => {
    expect(qualification(mkTournament(TEN, RES.slice(0, 9)))).toBeNull();
  });

  it('a perfect tie on the line of 8: the two teams take penalties', () => {
    const q = qualification(mkTournament(TEN, RES))!;
    expect(q.qualified).toEqual(['S', 'U', 'V', 'T', 'X', 'Y', 'Z']);
    expect(q.cut).toMatchObject({ teams: ['P', 'Q'], method: 'pens', from: 8, to: 9, spots: 1, met: true });
    expect(q.out).toEqual(['R']);
  });

  it('once the penalties are recorded, the winner goes through', () => {
    const t = mkTournament(TEN, RES, {
      tieBreaks: { tb: { id: 'tb', teams: ['P', 'Q'], method: 'pens', order: ['Q', 'P'], pens: { h: [true, true, true], a: [false, false, false] } } },
    });
    const q = qualification(t)!;
    expect(q.cut).toBeNull();
    expect(q.qualified.at(-1)).toBe('Q');
    expect(q.out).toEqual(['P', 'R']);
    expect(q.explained?.steps).toContainEqual(expect.objectContaining({ above: 'Q', below: 'P', by: 'pens' }));
  });

  it('level on points across the line, settled by goal difference: explains how', () => {
    const q = qualification(mkTournament(TEN, RES, { qualifiers: 4 }))!;
    expect(q.qualified).toEqual(['S', 'U', 'V', 'T']);
    expect(q.cut).toBeNull();
    expect(q.explained).toMatchObject({ pts: 3, teams: ['T', 'X', 'Y', 'Z'], through: ['T'] });
    expect(q.explained!.steps[0]).toEqual({ above: 'T', below: 'X', by: 'gd', a: 1, b: 0 });
  });

  it('the admin picks the penalty winner: Q goes through, and it can be undone', () => {
    const t = decidePens(mkTournament(TEN, RES), ['P', 'Q'], 'Q');
    const q = qualification(t)!;
    expect(q.cut).toBeNull();
    expect(q.qualified.at(-1)).toBe('Q');
    const back = removeTieBreak(t, Object.keys(t.tieBreaks)[0]);
    expect(qualification(back)!.cut?.teams).toEqual(['P', 'Q']);
  });

  it('penalty duels settle a three-team tie across the line', () => {
    // A, B, C: each won 1-0 and lost 0-1 against the bottom teams, all with the same opponents' record.
    const SIX = ['A', 'B', 'C', 'D', 'E', 'F'];
    const res: Res[] = [
      ['r1', 'A', 'D', 1, 0],
      ['r1', 'B', 'E', 1, 0],
      ['r1', 'C', 'F', 1, 0],
      ['r2', 'E', 'A', 1, 0],
      ['r2', 'F', 'B', 1, 0],
      ['r2', 'D', 'C', 1, 0],
    ];
    const t0 = mkTournament(SIX, res, { qualifiers: 4 });
    const cut = qualification(t0)!.cut;
    expect(cut?.method).toBe('pens');
    const queue = [...cut!.teams];
    const winners: string[] = [];
    let t = t0;
    for (let plan = duelPlan(queue, cut!.spots, winners); !plan.order; plan = duelPlan(queue, cut!.spots, winners)) {
      expect(qualification(t)!.cut).not.toBeNull();
      winners.push(plan.duels[plan.duels.length - 1].b);
      t = recordDuels(t, cut!.teams, cut!.spots, queue, winners);
    }
    const q = qualification(t)!;
    expect(q.cut).toBeNull();
    expect(q.qualified).toHaveLength(4);
  });
});
