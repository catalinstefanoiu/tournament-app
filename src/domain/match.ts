import type { Match, Side, Stage, Tournament } from './types';
import { penState } from './penalties';

export const GROUP_STAGES: readonly Stage[] = ['r1', 'r2'];
export const KO_STAGES: readonly Stage[] = ['qf', 'sf', 'f'];

export const STAGE_LABEL: Record<Stage, string> = {
  r1: 'Etapa 1',
  r2: 'Etapa 2',
  qf: 'Sferturi',
  sf: 'Semifinale',
  f: 'Finala',
};

export function score(m: Pick<Match, 'goals'>): [number, number] {
  let h = 0;
  let a = 0;
  for (const g of m.goals) {
    if (g.side === 'h') h++;
    else a++;
  }
  return [h, a];
}

export const otherSide = (s: Side): Side => (s === 'h' ? 'a' : 'h');

/** Winner of a finished match: by score, or by penalties after a draw. */
export function winningSide(m: Match): Side | null {
  if (m.status !== 'final') return null;
  const [h, a] = score(m);
  if (h !== a) return h > a ? 'h' : 'a';
  return penState(m.pens).winner;
}

export function matchesOf(t: Pick<Tournament, 'matches'>, stages?: readonly Stage[]): Match[] {
  return Object.values(t.matches)
    .filter((m) => !stages || stages.includes(m.stage))
    .sort((x, y) => x.slot - y.slot);
}

/** Displayed minute (0:00–0:59 = 1'). */
export const minuteOf = (sec: number): number => Math.floor(sec / 60) + 1;

export const isGroupStage = (s: Stage): boolean => s === 'r1' || s === 'r2';
