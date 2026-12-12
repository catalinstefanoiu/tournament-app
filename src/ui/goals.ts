import type { Match, Side, Tournament } from '../domain/types';
import { minuteOf } from '../domain/match';
import { KO_PLAN } from '../domain/bracket';

export interface GoalLine {
  key: string;
  who: string;
  minutes: string;
}

/** Scorers of one side, grouped by player: "Andrei P. 3', 12'". */
export function goalLines(t: Tournament, m: Match, side: Side, teamId: string | null): GoalLine[] {
  const team = teamId ? t.teams[teamId] : undefined;
  const lines = new Map<string, { who: string; mins: number[] }>();
  for (const g of m.goals.filter((x) => x.side === side).sort((a, b) => a.sec - b.sec)) {
    let key: string;
    let who: string;
    if (g.own) {
      key = `own-${g.id}`;
      who = 'Autogol';
    } else if (g.player) {
      key = g.player;
      who = team?.players.find((p) => p.id === g.player)?.name ?? 'Gol';
    } else {
      key = `unk-${g.id}`;
      who = 'Gol';
    }
    const l = lines.get(key) ?? { who, mins: [] };
    l.mins.push(minuteOf(g.sec));
    lines.set(key, l);
  }
  return [...lines.entries()].map(([key, l]) => ({ key, who: l.who, minutes: l.mins.map((x) => `${x}'`).join(', ') }));
}

const SEEDS: Record<string, string> = Object.fromEntries(
  KO_PLAN[8].filter((p) => p.seeds).map((p) => [p.id, `${p.seeds![0]}–${p.seeds![1]}`]),
);

/** Label for a team not known yet: 'W:qf1' → "Învingătoarea 1–8". */
export function refLabel(ref: string | undefined): string {
  if (!ref) return 'De stabilit';
  const id = ref.split(':')[1];
  if (SEEDS[id]) return `Învingătoarea ${SEEDS[id]}`;
  if (id === 'sf1') return 'Învingătoarea SF 1';
  if (id === 'sf2') return 'Învingătoarea SF 2';
  return 'De stabilit';
}
