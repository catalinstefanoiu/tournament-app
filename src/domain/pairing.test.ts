import { describe, expect, it } from 'vitest';
import { drawRound1, pairRound2 } from './pairing';
import { computeStandings } from './standings';
import { seeded } from './rng';
import { mkTournament, type Res } from './testkit';

/** Round 1 with n teams and `draws` draws; wins have different margins (1, 2, 3…). */
function afterRound1(n: number, draws: number) {
  const ids = Array.from({ length: n }, (_, i) => `T${String(i).padStart(2, '0')}`);
  const res: Res[] = [];
  for (let k = 0; k < n / 2; k++) {
    const [h, a] = k < n / 2 - draws ? [1 + (k % 3), 0] : [1, 1];
    res.push(['r1', ids[2 * k], ids[2 * k + 1], h, a]);
  }
  return mkTournament(ids, res);
}

describe('round 1', () => {
  it('draws pairs covering every team exactly once', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
    const pairs = drawRound1(ids, seeded(3));
    expect(pairs).toHaveLength(6);
    expect(pairs.flat().sort()).toEqual(ids);
  });
});

describe('round 2 (Swiss system)', () => {
  for (const n of [10, 12]) {
    for (let d = 0; d <= n / 2; d++) {
      it(`${n} teams, ${d} draws: no rematches, only adjacent point groups`, () => {
        const t = afterRound1(n, d);
        const pts = Object.fromEntries(computeStandings(t, { stages: ['r1'] }).rows.map((r) => [r.team, r.pts]));
        const level = (id: string) => [3, 1, 0].filter((p) => Object.values(pts).includes(p)).indexOf(pts[id]);
        const played = new Set(Object.values(t.matches).map((m) => [m.home, m.away].sort().join('|')));
        for (let seed = 1; seed <= 25; seed++) {
          const r = pairRound2(t, seeded(seed));
          expect(r.rematches).toBe(0);
          expect(r.pairs.flat().sort()).toEqual(Object.keys(t.teams).sort());
          for (const [x, y] of r.pairs) {
            expect(played.has([x, y].sort().join('|'))).toBe(false);
            expect(Math.abs(level(x) - level(y))).toBeLessThanOrEqual(1);
          }
        }
      });
    }
  }

  it('case A (rulebook §7): the 1-point teams face the weakest 3-point and the best 0-point team', () => {
    // 5 wins (margins 1, 2, 3, 1, 2) and one draw: T10–T11.
    const t = afterRound1(12, 1);
    const rows = computeStandings(t, { stages: ['r1'] }).rows;
    const weakestWin = rows.filter((r) => r.pts === 3).slice(-2).map((r) => r.team); // T00 and T06 (1-0), level
    const bestLoss = rows.filter((r) => r.pts === 0).slice(0, 2).map((r) => r.team); // T01 and T07 (0-1)
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const r = pairRound2(t, seeded(seed));
      const p10 = r.pairs.find((p) => p.includes('T10'))!;
      const p11 = r.pairs.find((p) => p.includes('T11'))!;
      const o10 = p10.find((x) => x !== 'T10')!;
      const o11 = p11.find((x) => x !== 'T11')!;
      expect(p10.includes('T11')).toBe(false);
      const partners = [o10, o11];
      expect(partners.filter((x) => weakestWin.includes(x))).toHaveLength(1);
      expect(partners.filter((x) => bestLoss.includes(x))).toHaveLength(1);
      seen.add(weakestWin.includes(o10) ? 'T10 sus' : 'T10 jos');
      const notes = r.notes.join(' ');
      expect(notes).toContain('au mai jucat');
      expect(notes).toContain('coboară');
      expect(notes).toContain('urcă');
    }
    // the draw decides which of the two plays up and which plays down
    expect(seen.size).toBe(2);
  });
});
