// Standings and tiebreakers, exactly as in the rulebook (§5 and §8).
//
// Two teams level on points: goal difference → goals scored → head-to-head → penalties.
// Three or more: goal difference → goals scored → opponents' points → opponents' goal difference
// → opponents' goals scored (as in the UEFA league phase). When a criterion separates some of the
// teams, the remaining ones restart the list (two left → head-to-head, then penalties). If they are
// still level at the end, the decision depends on what is at stake: a tie across the quarterfinal line
// is settled on the pitch by penalty duels (domain/duels); a tie where every team goes through anyway
// only sets the knockout pairings and is settled by drawing lots, without penalties. Both are recorded
// by an admin (TieBreak); nothing random happens here.

import type { Match, Stage, TieBreak, Tournament } from './types';
import { GROUP_STAGES, score } from './match';

export type Criterion = 'gd' | 'gf' | 'h2h' | 'oppPts' | 'oppGd' | 'oppGf' | 'pens' | 'lots';

export const CRITERION_LABEL: Record<Criterion, string> = {
  gd: 'golaveraj',
  gf: 'goluri marcate',
  h2h: 'meciul direct',
  oppPts: 'punctele adversarilor',
  oppGd: 'golaverajul adversarilor',
  oppGf: 'golurile adversarilor',
  pens: 'penalty-uri',
  lots: 'tragere la sorți',
};

export type FormResult = 'V' | 'E' | 'Î';

export interface TeamStats {
  team: string;
  mp: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  opponents: string[];
  oppPts: number;
  oppGd: number;
  oppGf: number;
  /** Has a match in progress (provisional result). */
  live: boolean;
  form: FormResult[];
}

export interface Row extends TeamStats {
  rank: number;
  /** The criterion that separated it from the team above (when level on points). */
  tieBy: Criterion | null;
  /** Unresolved tie group (same value = perfectly level). */
  tieGroup: number | null;
}

/** A perfect tie waiting for the admin: penalty duels across the line, lots above it. */
export interface Decision {
  teams: string[];
  method: 'pens' | 'lots';
  /** First place the tied teams share, 1-based. */
  from: number;
  /** How many of them go through (only for penalty duels; above the line all of them do). */
  spots: number;
}

export interface Standings {
  rows: Row[];
  /** Both rounds have been played in full. */
  complete: boolean;
  /** At least one match has been (or is being) played. */
  started: boolean;
  /** Ties that need an admin decision (only after round 2, on places that matter). */
  decisions: Decision[];
}

export interface StandingsOptions {
  /** Include matches in progress (live, provisional standings). */
  includeLive?: boolean;
  stages?: readonly Stage[];
}

type T = Pick<Tournament, 'teams' | 'matches' | 'tieBreaks' | 'qualifiers'>;

export function countedMatches(t: Pick<Tournament, 'matches'>, o: StandingsOptions = {}): Match[] {
  const stages = o.stages ?? GROUP_STAGES;
  return Object.values(t.matches)
    .filter(
      (m) =>
        stages.includes(m.stage) &&
        m.home &&
        m.away &&
        (m.status === 'final' || (o.includeLive === true && m.status === 'live')),
    )
    .sort((a, b) => a.slot - b.slot);
}

function emptyStats(team: string): TeamStats {
  return { team, mp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, opponents: [], oppPts: 0, oppGd: 0, oppGf: 0, live: false, form: [] };
}

function add(s: TeamStats, f: number, a: number, opp: string, live: boolean) {
  s.mp++;
  s.gf += f;
  s.ga += a;
  s.opponents.push(opp);
  if (live) s.live = true;
  if (f > a) {
    s.w++;
    s.pts += 3;
    s.form.push('V');
  } else if (f === a) {
    s.d++;
    s.pts += 1;
    s.form.push('E');
  } else {
    s.l++;
    s.form.push('Î');
  }
}

export function teamStats(t: Pick<Tournament, 'teams' | 'matches'>, o: StandingsOptions = {}): Map<string, TeamStats> {
  const S = new Map<string, TeamStats>();
  for (const id of Object.keys(t.teams)) S.set(id, emptyStats(id));
  for (const m of countedMatches(t, o)) {
    const h = S.get(m.home!);
    const a = S.get(m.away!);
    if (!h || !a) continue;
    const [gh, ga] = score(m);
    const live = m.status === 'live';
    add(h, gh, ga, a.team, live);
    add(a, ga, gh, h.team, live);
  }
  for (const s of S.values()) s.gd = s.gf - s.ga;
  for (const s of S.values()) {
    for (const opp of s.opponents) {
      const x = S.get(opp)!;
      s.oppPts += x.pts;
      s.oppGd += x.gd;
      s.oppGf += x.gf;
    }
  }
  return S;
}

interface Ctx {
  S: Map<string, TeamStats>;
  counted: Match[];
  tieBreaks: TieBreak[];
  name: (id: string) => string;
  nextGroup: () => number;
}

interface Entry {
  id: string;
  tieBy: Criterion | null;
  tieGroup: number | null;
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

/** Splits teams by a value (descending). */
function groupsBy(ids: string[], key: (id: string) => number): string[][] {
  const m = new Map<number, string[]>();
  for (const id of ids) {
    const k = key(id);
    const g = m.get(k);
    if (g) g.push(id);
    else m.set(k, [id]);
  }
  return [...m.entries()].sort((x, y) => y[0] - x[0]).map(([, g]) => g);
}

/** The admin decision recorded for exactly this set of teams. */
export function findTieBreak(tieBreaks: readonly TieBreak[], ids: readonly string[], method?: TieBreak['method']): TieBreak | undefined {
  return tieBreaks.find((b) => (!method || b.method === method) && sameSet(b.teams, ids));
}

function split(ids: string[], c: Criterion, ctx: Ctx): string[][] | null {
  switch (c) {
    case 'gd':
    case 'gf':
    case 'oppPts':
    case 'oppGd':
    case 'oppGf':
      return groupsBy(ids, (id) => ctx.S.get(id)![c]);
    case 'h2h': {
      if (ids.length !== 2) return null;
      const [x, y] = ids;
      let px = 0;
      let py = 0;
      for (const m of ctx.counted) {
        const direct = (m.home === x && m.away === y) || (m.home === y && m.away === x);
        if (!direct) continue;
        const [gh, ga] = score(m);
        const gx = m.home === x ? gh : ga;
        const gy = m.home === x ? ga : gh;
        if (gx > gy) px += 3;
        else if (gx < gy) py += 3;
        else {
          px++;
          py++;
        }
      }
      if (px === py) return null;
      return px > py ? [[x], [y]] : [[y], [x]];
    }
    case 'pens': {
      const tb = findTieBreak(ctx.tieBreaks, ids, 'pens');
      if (!tb || !sameSet(tb.order, ids)) return null;
      return tb.order.map((id) => [id]);
    }
    case 'lots': {
      const tb = findTieBreak(ctx.tieBreaks, ids, 'lots');
      if (!tb || !sameSet(tb.order, ids)) return null;
      return tb.order.map((id) => [id]);
    }
  }
}

const LIST_TWO: readonly Criterion[] = ['gd', 'gf', 'h2h', 'pens', 'lots'];
const LIST_MANY: readonly Criterion[] = ['gd', 'gf', 'oppPts', 'oppGd', 'oppGf', 'pens', 'lots'];

function resolve(ids: string[], ctx: Ctx): Entry[] {
  if (ids.length === 1) return [{ id: ids[0], tieBy: null, tieGroup: null }];
  for (const c of ids.length === 2 ? LIST_TWO : LIST_MANY) {
    const parts = split(ids, c, ctx);
    if (!parts || parts.length < 2) continue;
    const out: Entry[] = [];
    parts.forEach((p, i) => {
      // the remaining group restarts the list
      const sub = resolve(p, ctx);
      // penalties and lots place every team of the group, the first one included
      if (i > 0 || c === 'pens' || c === 'lots') sub[0] = { ...sub[0], tieBy: c };
      out.push(...sub);
    });
    return out;
  }
  const g = ctx.nextGroup();
  return [...ids]
    .sort((x, y) => ctx.name(x).localeCompare(ctx.name(y), 'ro'))
    .map((id) => ({ id, tieBy: null, tieGroup: g }));
}

export function computeStandings(t: T, o: StandingsOptions = {}): Standings {
  const S = teamStats(t, o);
  const counted = countedMatches(t, o);
  let group = 0;
  const ctx: Ctx = {
    S,
    counted,
    tieBreaks: Object.values(t.tieBreaks ?? {}),
    name: (id) => t.teams[id]?.name ?? id,
    nextGroup: () => ++group,
  };
  const entries = groupsBy([...S.keys()], (id) => S.get(id)!.pts).flatMap((g) => resolve(g, ctx));

  const rows: Row[] = [];
  entries.forEach((e, i) => {
    const prev = rows[i - 1];
    const rank = prev && e.tieGroup !== null && prev.tieGroup === e.tieGroup ? prev.rank : i + 1;
    rows.push({ ...S.get(e.id)!, rank, tieBy: e.tieBy, tieGroup: e.tieGroup });
  });

  const n = Object.keys(t.teams).length;
  const groupMatches = Object.values(t.matches).filter((m) => GROUP_STAGES.includes(m.stage));
  const complete = n >= 2 && n % 2 === 0 && groupMatches.length === n && groupMatches.every((m) => m.status === 'final');

  const decisions: Decision[] = [];
  if (complete) {
    const seen = new Set<number>();
    rows.forEach((r, i) => {
      if (r.tieGroup === null || seen.has(r.tieGroup) || i >= t.qualifiers) return;
      seen.add(r.tieGroup);
      const teams = rows.filter((x) => x.tieGroup === r.tieGroup).map((x) => x.team);
      const spots = Math.min(teams.length, t.qualifiers - i);
      decisions.push({ teams, method: spots < teams.length ? 'pens' : 'lots', from: i + 1, spots });
    });
  }
  return { rows, complete, started: counted.length > 0, decisions };
}

/** Final order (after round 2) used to seed the bracket. */
export function ranking(t: T): string[] {
  return computeStandings(t).rows.map((r) => r.team);
}

/**
 * Teams of a perfect tie that crosses the qualifying line and still waits for penalties or lots.
 * They are listed alphabetically meanwhile, so none of them may be shown as qualified or out.
 */
export function undecidedAtCut(st: Pick<Standings, 'rows' | 'complete'>, q: number): Set<string> {
  const { rows } = st;
  if (!st.complete || q <= 0 || q >= rows.length) return new Set();
  const g = rows[q].tieGroup;
  if (g === null || rows[q - 1].tieGroup !== g) return new Set();
  return new Set(rows.filter((r) => r.tieGroup === g).map((r) => r.team));
}

/** The order that seeds the provisional bracket: undecided places are left empty (''). */
export function provisionalSeeds(st: Pick<Standings, 'rows' | 'complete'>, q: number): string[] {
  const open = undecidedAtCut(st, q);
  return st.rows.map((r) => (open.has(r.team) ? '' : r.team));
}
