import { describe, expect, it } from 'vitest';
import { SIM_CYCLE, SIM_SPEED, simAt, simFull, simTime } from './sim';

const DAY = new Date(2026, 11, 23, 10, 0, 0).getTime();
const at = (min: number) => simAt(DAY + min * 60_000);
const count = (t: ReturnType<typeof simAt>, st: string) => Object.values(t.matches).filter((m) => m.status === st).length;

describe('simulation', () => {
  it('plays a whole tournament: 6 + 6 group matches and 7 knockout matches', () => {
    expect(Object.keys(simFull().matches)).toHaveLength(19);
  });

  it('starts with round 1 only, nothing played', () => {
    const t = at(-1);
    expect(Object.keys(t.matches)).toHaveLength(6);
    expect(count(t, 'scheduled')).toBe(6);
  });

  it('shows a live match with only the goals scored so far', () => {
    const t = at(7);
    const live = Object.values(t.matches).filter((m) => m.status === 'live');
    expect(live).toHaveLength(1);
    expect(live[0].goals.every((g) => g.sec <= 7 * 60)).toBe(true);
  });

  it('adds round 2 after round 1, and the knockout after round 2', () => {
    expect(Object.keys(at(5 * 20 + 16).matches)).toHaveLength(12);
    expect(Object.keys(at(11 * 20 + 16).matches)).toHaveLength(19);
    expect(count(at(11 * 20 + 16), 'final')).toBe(12);
  });

  it('ends with every match played', () => {
    expect(count(at(18 * 20 + 16), 'final')).toBe(19);
  });

  it('runs the virtual clock faster than real time, in a repeating cycle', () => {
    const t0 = 1_000_000_000_000;
    const a = simTime(t0);
    const b = simTime(t0 + 1000);
    if (b > a) expect(b - a).toBe(1000 * SIM_SPEED);
    expect(simTime(t0 + SIM_CYCLE)).toBe(a);
  });
});
