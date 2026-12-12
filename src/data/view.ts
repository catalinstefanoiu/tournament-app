// Everything the screens derive from the tournament document, computed once per change.

import { useMemo } from 'react';
import type { Match, Team, Tournament } from '../domain/types';
import { computeStandings, type Standings } from '../domain/standings';
import { matchesOf, KO_STAGES, GROUP_STAGES } from '../domain/match';
import { champion, matchTeams } from '../domain/bracket';
import { topScorers, type ScorerRow } from '../domain/scorers';
import { useTournament } from './store';

export type Phase = 'before' | 'groups' | 'knockout' | 'done';

export interface View {
  t: Tournament;
  teams: Team[];
  /** Live standings: include the matches in progress. */
  standings: Standings;
  matches: Match[];
  live: Match[];
  next: Match[];
  recent: Match[];
  scorers: ScorerRow[];
  champion: string | null;
  phase: Phase;
  sides(m: Match): { home: string | null; away: string | null };
}

export function buildView(t: Tournament): View {
  const matches = matchesOf(t);
  const started = matches.some((m) => m.status !== 'scheduled');
  const champ = champion(t);
  const hasKo = matches.some((m) => KO_STAGES.includes(m.stage));
  const groupsDone = matches.filter((m) => GROUP_STAGES.includes(m.stage)).length === Object.keys(t.teams).length && !matches.some((m) => GROUP_STAGES.includes(m.stage) && m.status !== 'final');
  const phase: Phase = champ ? 'done' : !started ? 'before' : hasKo || groupsDone ? 'knockout' : 'groups';
  return {
    t,
    teams: Object.values(t.teams).sort((a, b) => a.order - b.order),
    standings: computeStandings(t, { includeLive: true }),
    matches,
    live: matches.filter((m) => m.status === 'live'),
    next: matches.filter((m) => m.status === 'scheduled'),
    recent: matches.filter((m) => m.status === 'final').reverse(),
    scorers: topScorers(t),
    champion: champ,
    phase,
    sides: (m) => matchTeams(t, m),
  };
}

export function useView(): View {
  const t = useTournament();
  return useMemo(() => buildView(t), [t]);
}
