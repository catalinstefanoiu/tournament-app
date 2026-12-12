import { describe, expect, it } from 'vitest';
import { penState } from './penalties';
import { createKnockout, matchTeams, champion } from './bracket';
import { topScorers } from './scorers';
import { estimateStarts, hhmm } from './schedule';
import { kitBackground, nextKit, sameLook, DEFAULT_KITS } from './kits';
import { mkTournament } from './testkit';
import type { Match } from './types';

const T = true;
const F = false;

describe('penalties: 3 each, then sudden death', () => {
  it('a winner picked by hand decides when no kicks were entered', () => {
    expect(penState({ h: [], a: [], winner: 'a' })).toMatchObject({ decided: true, winner: 'a' });
  });
  it('kicks that decide take precedence over a winner picked by hand', () => {
    expect(penState({ h: [T, T, T], a: [F, F, F], winner: 'a' })).toMatchObject({ winner: 'h' });
  });
  it('is decided before the third kick when one side cannot catch up', () => {
    expect(penState({ h: [T, T], a: [F, F] })).toMatchObject({ decided: true, winner: 'h' });
    expect(penState({ h: [T, T, T], a: [F, F] })).toMatchObject({ decided: true, winner: 'h' });
    expect(penState({ h: [T, F], a: [T] })).toMatchObject({ decided: false, next: 'a' });
  });
  it('goes to sudden death when level after 3', () => {
    const s = penState({ h: [T, T, F], a: [T, F, T] });
    expect(s).toMatchObject({ decided: false, sudden: true, next: 'h' });
    expect(penState({ h: [T, T, F, T], a: [T, F, T] })).toMatchObject({ decided: false, next: 'a' });
    expect(penState({ h: [T, T, F, T], a: [T, F, T, F] })).toMatchObject({ decided: true, winner: 'h' });
    expect(penState({ h: [T, T, F, T], a: [T, F, T, T] })).toMatchObject({ decided: false, sudden: true });
  });
  it('respects who kicks first', () => {
    expect(penState({ h: [], a: [], first: 'a' }).next).toBe('a');
    expect(penState({ h: [], a: [T], first: 'a' }).next).toBe('h');
  });
});

describe('bracket', () => {
  const ranking = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
  it('seeds quarterfinals 1–8, 4–5, 2–7, 3–6', () => {
    const ko = createKnockout(ranking, 8, 12);
    expect(ko.slice(0, 4).map((m) => [m.home, m.away])).toEqual([
      ['s1', 's8'],
      ['s4', 's5'],
      ['s2', 's7'],
      ['s3', 's6'],
    ]);
    expect(ko.map((m) => m.slot)).toEqual([12, 13, 14, 15, 16, 17, 18]);
  });
  it('advances winners, including after penalties', () => {
    const matches: Record<string, Match> = {};
    for (const m of createKnockout(ranking, 8, 0)) matches[m.id] = m;
    matches.qf1 = { ...matches.qf1, status: 'final', goals: [{ id: 'x', side: 'a', player: null, sec: 10 }] };
    matches.qf2 = { ...matches.qf2, status: 'final', goals: [], pens: { h: [T, T, T], a: [T, F, F] } };
    const t = { matches };
    expect(matchTeams(t, matches.sf1)).toEqual({ home: 's8', away: 's4' });
    expect(matchTeams(t, matches.sf2)).toEqual({ home: null, away: null });
    expect(champion(t)).toBeNull();
  });
});

describe('top scorers', () => {
  it('counts goals, skips own goals, shares ranks', () => {
    const t = mkTournament(['A', 'B'], [['r1', 'A', 'B', 2, 1]]);
    t.matches.m0.goals.push({ id: 'og', side: 'a', player: 'A-p1', own: true, sec: 400 });
    const rows = topScorers(t);
    expect(rows.map((r) => [r.player, r.goals, r.rank])).toEqual([
      ['A-p1', 2, 1],
      ['B-p1', 1, 2],
    ]);
  });
});

describe('schedule', () => {
  it('uses planned times, then follows the real matches', () => {
    const t = mkTournament(Array.from({ length: 12 }, (_, i) => `t${i}`), []);
    const before = estimateStarts(t, 0);
    expect(hhmm(before.get(0)!.at)).toBe('10:00');
    expect(hhmm(before.get(3)!.at)).toBe('11:00');
    const start = new Date('2026-12-23T10:12:00').getTime();
    t.matches.m = { id: 'm', stage: 'r1', slot: 0, home: 't0', away: 't1', goals: [], status: 'final', startedAt: start, endedAt: start + 16 * 60_000 };
    const after = estimateStarts(t, start + 17 * 60_000);
    expect(hhmm(after.get(0)!.at)).toBe('10:12');
    expect(hhmm(after.get(1)!.at)).toBe('10:33');
    expect(hhmm(after.get(2)!.at)).toBe('10:53');
  });

  it('a match running long pushes the next ones by itself', () => {
    const t = mkTournament(Array.from({ length: 12 }, (_, i) => `t${i}`), []);
    const start = new Date('2026-12-23T10:00:00').getTime();
    // Last attack and penalties: the final whistle comes after 22 minutes.
    t.matches.m = { id: 'm', stage: 'r1', slot: 0, home: 't0', away: 't1', goals: [], status: 'final', startedAt: start, endedAt: start + 22 * 60_000 };
    const s = estimateStarts(t, start + 22 * 60_000);
    expect(hhmm(s.get(1)!.at)).toBe('10:27');
    expect(hhmm(s.get(2)!.at)).toBe('10:47');
  });

  it('a delay set by hand moves that match and every later one', () => {
    const t = mkTournament(Array.from({ length: 12 }, (_, i) => `t${i}`), [], { delay: { slot: 2, min: 10 } });
    const s = estimateStarts(t, 0);
    expect(hhmm(s.get(1)!.at)).toBe('10:20');
    expect(hhmm(s.get(2)!.at)).toBe('10:50');
    expect(hhmm(s.get(3)!.at)).toBe('11:10');
  });

  it('the delay stops counting once that match has kicked off', () => {
    const t = mkTournament(Array.from({ length: 12 }, (_, i) => `t${i}`), [], { delay: { slot: 0, min: 10 } });
    const start = new Date('2026-12-23T10:10:00').getTime();
    t.matches.m = { id: 'm', stage: 'r1', slot: 0, home: 't0', away: 't1', goals: [], status: 'final', startedAt: start, endedAt: start + 15 * 60_000 };
    const s = estimateStarts(t, start + 15 * 60_000);
    expect(hhmm(s.get(1)!.at)).toBe('10:30');
  });
});

describe('kits', () => {
  it('the 12 video kits are all distinct', () => {
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) expect(sameLook(DEFAULT_KITS[i], DEFAULT_KITS[j])).toBe(false);
  });
  it('a 13th kit does not repeat the used ones', () => {
    const k = nextKit(DEFAULT_KITS);
    expect(DEFAULT_KITS.some((d) => sameLook(d, k))).toBe(false);
    expect(kitBackground({ pattern: 'solid', a: '#fff', b: '#000' })).toBe('#fff');
  });
});
