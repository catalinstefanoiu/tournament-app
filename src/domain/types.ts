// Tournament data model. Everything public lives in a single Firestore document.

export type KitPattern = 'solid' | 'halves' | 'hoop' | 'stripes' | 'sash' | 'cross' | 'quarters';

/** The team disc (its badge): a two-colour kit pattern, as in the promo video. */
export interface Kit {
  pattern: KitPattern;
  a: string;
  b: string;
}

export interface Player {
  id: string;
  /** Shown as written; recommended form "First L." */
  name: string;
  no?: number;
}

export interface Team {
  id: string;
  name: string;
  /** 3 letters, for tight spots (bracket, TV) */
  short: string;
  kit: Kit;
  players: Player[];
  order: number;
}

export type Stage = 'r1' | 'r2' | 'qf' | 'sf' | 'f';
export type Side = 'h' | 'a';
export type MatchStatus = 'scheduled' | 'live' | 'final';

export interface Goal {
  id: string;
  /** The side the goal counts for. */
  side: Side;
  /** Scorer (null = unknown). For an own goal: the opposing player, or null. */
  player: string | null;
  own?: boolean;
  /** Second of the match. */
  sec: number;
}

/** Penalties kick by kick: true = scored. */
export interface Pens {
  h: boolean[];
  a: boolean[];
  first?: Side;
  /** Winner picked directly by the admin, without entering the kicks one by one. */
  winner?: Side;
}

export interface Match {
  id: string;
  stage: Stage;
  /** Order in the day's schedule (0, 1, 2…). */
  slot: number;
  home: string | null;
  away: string | null;
  /** In the bracket: where the teams come from, e.g. 'W:qf1' = winner of quarterfinal 1. */
  from?: { home: string; away: string } | null;
  /** Group-stage places (quarterfinals: 1–8, 4–5…). */
  seeds?: [number, number] | null;
  goals: Goal[];
  status: MatchStatus;
  startedAt?: number | null;
  endedAt?: number | null;
  pens?: Pens | null;
  /** Why this pair was made (round 2), shown to visitors in Romanian. */
  note?: string | null;
}

/**
 * A perfect tie settled on the day. Across the quarterfinal line: penalty duels ('pens'). Anywhere
 * else in the top places, where every team goes through anyway: drawing of lots ('lots').
 */
export interface TieBreak {
  id: string;
  teams: string[];
  method: 'pens' | 'lots';
  /** The decided order, first = higher. Empty while the duels are still being played. */
  order: string[];
  pens?: Pens | null;
  /** Penalty duels: the drawn order of the teams and the winner of each duel so far (domain/duels). */
  queue?: string[] | null;
  winners?: string[] | null;
  /** Penalty duels: how many of the tied teams go through. */
  spots?: number | null;
}

export type RegistrationMode = 'closed' | 'local' | 'open';

export interface Delay {
  slot: number;
  min: number;
}

export interface Tournament {
  id: string;
  name: string;
  /** 'YYYY-MM-DD' */
  date: string;
  venue: string;
  /** 'HH:MM' */
  start: string;
  matchMin: number;
  breakMin: number;
  qualifiers: 8 | 4;
  capacity: number;
  registration: RegistrationMode;
  fee: string;
  rostersLocked: boolean;
  /** Extra minutes before match `slot` (a ceremony, a late start); later matches follow. Ignored once that match has started. */
  delay: Delay | null;
  teams: Record<string, Team>;
  matches: Record<string, Match>;
  tieBreaks: Record<string, TieBreak>;
}

export type RegStatus = 'pending' | 'waitlist' | 'approved' | 'rejected';

/** What a captain fills in on the registration form. */
export interface RegEntry {
  team: string;
  captain: string;
  /** Mobile number, digits only (e.g. 0722123456). Never public. */
  phone: string;
  isLocal: boolean;
  kit: Kit;
  /** "First L." names, 5 to 10. */
  players: string[];
  consent: true;
}

/** A registration: private (registrations/{uid}), readable only by its captain and the admins. */
export interface Registration extends RegEntry {
  tournament: string;
  status: RegStatus;
  /** The team created from it, once approved. */
  teamId?: string | null;
  /** Milliseconds since 1970 (converted from the Firestore timestamp). */
  createdAt: number;
}
