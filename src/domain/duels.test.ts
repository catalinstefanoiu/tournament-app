import { describe, expect, it } from 'vitest';
import { duelPlan } from './duels';

describe('penalty duels for a tie across the quarterfinal line', () => {
  it('two teams for one place: one duel', () => {
    expect(duelPlan(['A', 'B'], 1, []).duels).toEqual([{ n: 1, a: 'A', b: 'B', winner: null, stake: 'both' }]);
    expect(duelPlan(['A', 'B'], 1, ['B'])).toMatchObject({ order: ['B', 'A'], through: ['B'], out: ['A'] });
  });

  it('four teams for two places: two duels, the winners go through', () => {
    const p1 = duelPlan(['A', 'B', 'C', 'D'], 2, ['B']);
    expect(p1.order).toBeNull();
    expect(p1.duels.map((d) => [d.a, d.b, d.stake])).toEqual([
      ['A', 'B', 'both'],
      ['C', 'D', 'both'],
    ]);
    expect(duelPlan(['A', 'B', 'C', 'D'], 2, ['B', 'C'])).toMatchObject({ order: ['B', 'C', 'A', 'D'], through: ['B', 'C'] });
  });

  it('three teams for two places: the winner goes through, the loser plays the third team', () => {
    const p1 = duelPlan(['A', 'B', 'C'], 2, ['A']);
    expect(p1.duels.map((d) => [d.a, d.b, d.stake])).toEqual([
      ['A', 'B', 'in'],
      ['B', 'C', 'both'],
    ]);
    expect(duelPlan(['A', 'B', 'C'], 2, ['A', 'C'])).toMatchObject({ order: ['A', 'C', 'B'], through: ['A', 'C'], out: ['B'] });
  });

  it('three teams for one place: the loser is out, the winner plays the third team', () => {
    const p1 = duelPlan(['A', 'B', 'C'], 1, ['B']);
    expect(p1.duels.map((d) => [d.a, d.b, d.stake])).toEqual([
      ['A', 'B', 'out'],
      ['B', 'C', 'both'],
    ]);
    // A lost first, so it finishes last
    expect(duelPlan(['A', 'B', 'C'], 1, ['B', 'C'])).toMatchObject({ order: ['C', 'B', 'A'], through: ['C'] });
  });

  it('every team that is out lost a duel', () => {
    for (const [n, k] of [
      [2, 1],
      [3, 1],
      [3, 2],
      [4, 1],
      [4, 2],
      [4, 3],
      [5, 2],
    ]) {
      const queue = 'ABCDE'.slice(0, n).split('');
      const winners: string[] = [];
      let plan = duelPlan(queue, k, winners);
      while (!plan.order) {
        const d = plan.duels[plan.duels.length - 1];
        winners.push(winners.length % 2 ? d.a : d.b);
        plan = duelPlan(queue, k, winners);
      }
      expect(plan.through).toHaveLength(k);
      const losers = plan.duels.map((d) => (d.winner === d.a ? d.b : d.a));
      for (const id of plan.out) expect(losers).toContain(id);
    }
  });
});
