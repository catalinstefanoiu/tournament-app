// Creating the day's matches, step by step: round 1 (drawn), round 2 (paired by the rulebook) and the
// knockout (seeded from the final standings). Each step can be redone while none of its matches has
// started. Slots: round 1 takes 0..n/2-1, round 2 n/2..n-1, the knockout n onwards.

import type { Match, Stage, Tournament } from './types';
import type { Pair } from './pairing';
import { createKnockout } from './bracket';
import { matchesOf, KO_STAGES } from './match';
import { computeStandings, ranking } from './standings';
import { qualification } from './qualification';

type T = Pick<Tournament, 'teams' | 'matches' | 'tieBreaks' | 'qualifiers'>;

const touched = (m: Match) => m.status !== 'scheduled' || m.goals.length > 0;

function blank(id: string, stage: Stage, slot: number, home: string, away: string, note: string | null = null): Match {
  return { id, stage, slot, home, away, goals: [], status: 'scheduled', startedAt: null, endedAt: null, pens: null, note };
}

function withoutStages<X extends T>(t: X, stages: readonly Stage[]): X {
  const matches = Object.fromEntries(Object.entries(t.matches).filter(([, m]) => !stages.includes(m.stage)));
  return { ...t, matches };
}

function withMatches<X extends T>(t: X, list: Match[]): X {
  return { ...t, matches: { ...t.matches, ...Object.fromEntries(list.map((m) => [m.id, m])) } };
}

export function setRound1<X extends T>(t: X, pairs: Pair[]): X {
  const base = withoutStages(t, ['r1']);
  return withMatches(
    base,
    pairs.map(([h, a], i) => blank(`r1m${i + 1}`, 'r1', i, h, a)),
  );
}

export function setRound2<X extends T>(t: X, pairs: Pair[], notes: string[] = []): X {
  const half = Object.keys(t.teams).length / 2;
  const base = withoutStages(t, ['r2']);
  return withMatches(
    base,
    pairs.map(([h, a], i) => blank(`r2m${i + 1}`, 'r2', half + i, h, a, notes[i] || null)),
  );
}

export function setKnockout<X extends T>(t: X): X {
  const n = Object.keys(t.teams).length;
  const base = withoutStages(t, KO_STAGES);
  return withMatches(base, createKnockout(ranking(base), t.qualifiers, n));
}

export const clearStage = <X extends T>(t: X, stage: 'r1' | 'r2' | 'ko'): X => withoutStages(t, stage === 'ko' ? KO_STAGES : [stage]);

export type StepState =
  /** Can be created now. */
  | { kind: 'ready' }
  /** Created; `redo` says whether it can still be redone (none of its matches started). */
  | { kind: 'done'; redo: boolean }
  /** Not yet: the reason, in Romanian, for the admin. */
  | { kind: 'wait'; why: string };

export interface Steps {
  teams: number;
  r1: StepState;
  r2: StepState;
  ko: StepState;
  /** Teams that have no round-1 match (added after the draw). */
  missing: string[];
  /** The knockout no longer matches the final standings (a group result was corrected). */
  koStale: boolean;
}

export function steps(t: T): Steps {
  const n = Object.keys(t.teams).length;
  const r1 = matchesOf(t, ['r1']);
  const r2 = matchesOf(t, ['r2']);
  const ko = matchesOf(t, KO_STAGES);
  const inR1 = new Set(r1.flatMap((m) => [m.home, m.away]));
  const missing = r1.length ? Object.keys(t.teams).filter((id) => !inR1.has(id)) : [];

  const s1: StepState = r1.length
    ? { kind: 'done', redo: !r1.some(touched) && r2.length === 0 }
    : n < 4
      ? { kind: 'wait', why: `Sunt doar ${n} echipe. Trebuie cel puțin 4.` }
      : n % 2
        ? { kind: 'wait', why: `Sunt ${n} echipe, număr impar: o echipă ar rămâne fără adversar. Adaugă sau scoate o echipă.` }
        : { kind: 'ready' };

  const r1Done = r1.length > 0 && r1.every((m) => m.status === 'final');
  const s2: StepState = r2.length
    ? { kind: 'done', redo: !r2.some(touched) && ko.length === 0 }
    : !r1.length
      ? { kind: 'wait', why: 'Întâi tragerea la sorți pentru etapa 1.' }
      : missing.length
        ? { kind: 'wait', why: 'Unele echipe nu au jucat în etapa 1. Refă tragerea pentru etapa 1.' }
        : !r1Done
          ? { kind: 'wait', why: `Se termină întâi etapa 1 (${r1.filter((m) => m.status === 'final').length} din ${r1.length} meciuri).` }
          : { kind: 'ready' };

  const groupsDone = r2.length > 0 && computeStandings(t).complete;
  const q = groupsDone ? qualification(t) : null;
  const sk: StepState = ko.length
    ? { kind: 'done', redo: !ko.some(touched) }
    : n < t.qualifiers
      ? { kind: 'wait', why: `Pentru ${t.qualifiers} echipe în eliminatorii trebuie cel puțin ${t.qualifiers} echipe.` }
      : !groupsDone
        ? { kind: 'wait', why: r2.length ? `Se termină întâi etapa 2 (${r2.filter((m) => m.status === 'final').length} din ${r2.length} meciuri).` : 'Întâi etapa 2.' }
        : q?.cut
          ? { kind: 'wait', why: 'Mai e o egalitate pentru calificare: treci întâi cine a câștigat la penalty-uri sau la tragerea la sorți (în Meci, sus).' }
          : q?.seedTies.length
            ? { kind: 'wait', why: 'Mai e o egalitate între echipele calificate, care decide cine cu cine joacă: treci întâi rezultatul penalty-urilor sau al tragerii la sorți (în Meci, sus).' }
            : { kind: 'ready' };

  let koStale = false;
  if (ko.length && groupsDone) {
    const want = createKnockout(ranking(t), t.qualifiers, n);
    koStale = want.some((w) => {
      const m = t.matches[w.id];
      return !m || m.home !== w.home || m.away !== w.away;
    });
  }
  return { teams: n, r1: s1, r2: s2, ko: sk, missing, koStale };
}
