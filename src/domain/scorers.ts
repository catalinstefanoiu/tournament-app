import type { Tournament } from './types';
import { matchTeams } from './bracket';

export interface ScorerRow {
  player: string;
  name: string;
  no?: number;
  team: string;
  goals: number;
  rank: number;
}

/** Top scorers across all started matches. Own goals are credited to nobody. */
export function topScorers(t: Pick<Tournament, 'teams' | 'matches'>): ScorerRow[] {
  const tally = new Map<string, ScorerRow>();
  for (const m of Object.values(t.matches)) {
    if (m.status === 'scheduled') continue;
    const teams = matchTeams(t, m);
    for (const g of m.goals) {
      if (!g.player || g.own) continue;
      const teamId = g.side === 'h' ? teams.home : teams.away;
      if (!teamId) continue;
      const p = t.teams[teamId]?.players.find((x) => x.id === g.player);
      if (!p) continue;
      const row = tally.get(p.id) ?? { player: p.id, name: p.name, no: p.no, team: teamId, goals: 0, rank: 0 };
      row.goals++;
      tally.set(p.id, row);
    }
  }
  const rows = [...tally.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'ro'));
  rows.forEach((r, i) => {
    r.rank = i > 0 && rows[i - 1].goals === r.goals ? rows[i - 1].rank : i + 1;
  });
  return rows;
}
