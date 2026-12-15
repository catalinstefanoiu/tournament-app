import { describe, expect, it } from 'vitest';
import { computeStandings } from './standings';
import { mkTournament, type Res } from './testkit';

// 10 teams, two rounds. X, Y and Z all have 3 points, goal difference 0 and one goal scored; the
// opponents' points separate them: X 7 (P 1 + S 6), Y 5 (Q 1 + U 4), Z 4 (R 0 + V 4). Like rulebook §8.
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

describe('standings', () => {
  it('computes points and stats', () => {
    const st = computeStandings(mkTournament(TEN, RES));
    const s = st.rows.find((r) => r.team === 'S')!;
    expect([s.mp, s.w, s.d, s.l, s.gf, s.ga, s.gd, s.pts]).toEqual([2, 2, 0, 0, 2, 0, 2, 6]);
    expect(st.complete).toBe(true);
  });

  it('three teams level: opponents\' points decide (rulebook §8)', () => {
    const st = computeStandings(mkTournament(TEN, RES));
    const order = st.rows.map((r) => r.team);
    expect(order).toEqual(['S', 'U', 'V', 'T', 'X', 'Y', 'Z', 'P', 'Q', 'R']);
    const by = Object.fromEntries(st.rows.map((r) => [r.team, r.tieBy]));
    expect(by.T).toBeNull(); // first team on 3 points
    expect(by.X).toBe('gd'); // T has the better goal difference
    expect(by.Y).toBe('oppPts');
    expect(by.Z).toBe('oppPts');
    const x = st.rows.find((r) => r.team === 'X')!;
    expect([x.oppPts, st.rows.find((r) => r.team === 'Y')!.oppPts, st.rows.find((r) => r.team === 'Z')!.oppPts]).toEqual([7, 5, 4]);
  });

  it('two teams perfectly level: shared rank and an admin decision is requested', () => {
    const st = computeStandings(mkTournament(TEN, RES));
    const rank = Object.fromEntries(st.rows.map((r) => [r.team, r.rank]));
    expect([rank.U, rank.V]).toEqual([2, 2]); // 0-0 against each other
    expect([rank.P, rank.Q]).toEqual([8, 8]); // 8th place: decides the last quarterfinal spot
    // U and V both go through: no penalties, lots only set their order. P and Q: penalty duel for 8th.
    expect(st.decisions).toEqual([
      { teams: ['U', 'V'], method: 'lots', from: 2, spots: 2 },
      { teams: ['P', 'Q'], method: 'pens', from: 8, spots: 1 },
    ]);
  });

  it('recorded penalties settle a two-team tie', () => {
    const t = mkTournament(TEN, RES, {
      tieBreaks: {
        a: { id: 'a', teams: ['U', 'V'], method: 'pens', order: ['V', 'U'], pens: { h: [true, false, false], a: [true, true, false] } },
        b: { id: 'b', teams: ['P', 'Q'], method: 'pens', order: ['Q', 'P'], pens: { h: [false, false], a: [true, true] } },
      },
    });
    const st = computeStandings(t);
    const r = Object.fromEntries(st.rows.map((x) => [x.team, x]));
    expect([r.V.rank, r.U.rank, r.U.tieBy]).toEqual([2, 3, 'pens']);
    expect([r.Q.rank, r.P.rank]).toEqual([8, 9]);
    expect(st.decisions).toEqual([]);
  });

  it('two teams: head-to-head', () => {
    const st = computeStandings(
      mkTournament(['A', 'B', 'C', 'D'], [
        ['r1', 'A', 'B', 1, 0],
        ['r1', 'C', 'D', 0, 0],
        ['r2', 'C', 'A', 1, 0],
        ['r2', 'B', 'D', 1, 0],
      ]),
    );
    expect(st.rows.map((r) => r.team)).toEqual(['C', 'A', 'B', 'D']);
    expect(st.rows[2].tieBy).toBe('h2h');
  });

  it('after one team is separated, the remaining two restart the list (head-to-head)', () => {
    const st = computeStandings(
      mkTournament(['A', 'B', 'K', 'L', 'M', 'N', 'Q', 'X', 'Y', 'Z'], [
        ['r1', 'X', 'A', 1, 0],
        ['r1', 'Y', 'Z', 1, 0],
        ['r1', 'K', 'M', 2, 0],
        ['r1', 'N', 'L', 3, 0],
        ['r1', 'B', 'Q', 2, 0],
        ['r2', 'B', 'X', 1, 0],
        ['r2', 'M', 'Y', 1, 0],
        ['r2', 'Z', 'N', 1, 0],
        ['r2', 'A', 'K', 2, 0],
        ['r2', 'L', 'Q', 0, 0],
      ]),
    );
    const three = st.rows.filter((r) => r.pts === 3);
    expect(three.map((r) => r.team)).toEqual(['N', 'A', 'K', 'X', 'Y', 'Z', 'M']);
    expect(three.map((r) => r.tieBy)).toEqual([null, 'gd', 'gd', 'gf', 'oppPts', 'h2h', 'gd']);
  });

  it('live standings include matches in progress only on request', () => {
    const t = mkTournament(['A', 'B'], [['r1', 'A', 'B', 2, 0]]);
    t.matches.m0.status = 'live';
    expect(computeStandings(t).started).toBe(false);
    const live = computeStandings(t, { includeLive: true });
    expect(live.rows[0]).toMatchObject({ team: 'A', pts: 3, live: true });
  });
});
