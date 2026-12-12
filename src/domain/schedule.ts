// The day's schedule: estimated kick-off of every match. Before the first whistle it follows the
// start time and fixed slot length (match + break); afterwards, the real end of the previous match.
// A match running long (last attack, penalties) therefore pushes the next ones by itself; `delay`
// adds extra minutes by hand before one match, and every later match follows.

import type { Match, Stage, Tournament } from './types';

export function stagePlan(nTeams: number, q: 8 | 4): { stage: Stage; count: number }[] {
  const half = Math.floor(nTeams / 2);
  return [
    { stage: 'r1', count: half },
    { stage: 'r2', count: half },
    ...(q === 8 ? [{ stage: 'qf' as const, count: 4 }] : []),
    { stage: 'sf', count: 2 },
    { stage: 'f', count: 1 },
  ];
}

/** First slot of a stage. */
export function stageFirstSlot(nTeams: number, q: 8 | 4, stage: Stage): number {
  let s = 0;
  for (const p of stagePlan(nTeams, q)) {
    if (p.stage === stage) return s;
    s += p.count;
  }
  return s;
}

export function dayStart(t: Pick<Tournament, 'date' | 'start'>): number {
  return new Date(`${t.date}T${t.start}:00`).getTime();
}

export interface SlotTime {
  at: number;
  /** The real kick-off (the match has started), not an estimate. */
  exact: boolean;
}

export function estimateStarts(t: Pick<Tournament, 'date' | 'start' | 'matchMin' | 'breakMin' | 'qualifiers' | 'teams' | 'matches'> & { delay?: Tournament['delay'] }, now: number): Map<number, SlotTime> {
  const n = Object.keys(t.teams).length;
  const total = stagePlan(n, t.qualifiers).reduce((s, p) => s + p.count, 0);
  const bySlot = new Map<number, Match>(Object.values(t.matches).map((m) => [m.slot, m]));
  const matchMs = t.matchMin * 60_000;
  const breakMs = t.breakMin * 60_000;
  const base = dayStart(t);
  const out = new Map<number, SlotTime>();
  let prevEnd: number | null = null;
  // A delay counts until its match kicks off (or is entered as already played).
  const dm = t.delay ? bySlot.get(t.delay.slot) : undefined;
  const d = t.delay && !dm?.startedAt && dm?.status !== 'final' ? t.delay : null;
  const delayMs = d ? d.min * 60_000 : 0;
  for (let s = 0; s < total; s++) {
    const m = bySlot.get(s);
    let at: number;
    let exact = false;
    if (m?.startedAt) {
      at = m.startedAt;
      exact = true;
    } else if (prevEnd !== null) at = Math.max(prevEnd + breakMs, now) + (d && s === d.slot ? delayMs : 0);
    else at = base + s * (matchMs + breakMs) + (d && s >= d.slot ? delayMs : 0);
    out.set(s, { at, exact });
    const end = m?.endedAt ?? (m?.startedAt ? Math.max(m.startedAt + matchMs, now) : at + matchMs);
    prevEnd = m?.startedAt || prevEnd !== null ? end : null;
  }
  return out;
}

export function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
