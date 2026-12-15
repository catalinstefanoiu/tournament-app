// Penalty duels for a perfect tie across the quarterfinal line (rulebook §8): always two teams face
// to face (3 kicks each, then "obligatea"), as many duels as it takes to know who goes through.
//
// `queue` is the drawn order of the tied teams, `spots` how many of them go through. Duels are played
// in turn between the first two teams of the queue:
// - as many teams as places on each side (2 for 1, 4 for 2): they pair up; each winner is through,
//   each loser is out;
// - more places than teams out (3 teams for 2 places): the winner is through, the loser plays the next
//   team;
// - fewer places than teams out (3 teams for 1 place): the loser is out, the winner plays the next team.
// So nobody leaves the tournament without losing a duel. The drawing of lots only decides who plays
// whom and in which order.

export interface Duel {
  /** 1-based number of the duel. */
  n: number;
  a: string;
  b: string;
  /** null while it is still to be played. */
  winner: string | null;
  /** What the duel decides, for the texts. */
  stake: 'in' | 'out' | 'both';
}

export interface DuelPlan {
  /** The duels played so far, then the next one (if any). */
  duels: Duel[];
  /** The full order of the tied teams (best first), once every duel has been played. */
  order: string[] | null;
  /** Teams already sure to go through / to be out. */
  through: string[];
  out: string[];
}

/** Works out the duels from the drawn order and the winners recorded so far (in order). */
export function duelPlan(queue: readonly string[], spots: number, winners: readonly string[]): DuelPlan {
  let pool = [...queue];
  let k = Math.max(0, Math.min(spots, pool.length));
  const through: string[] = [];
  const pairedOut: string[] = [];
  const earlyOut: string[] = [];
  const duels: Duel[] = [];
  let w = 0;
  while (pool.length > 0 && k > 0 && k < pool.length) {
    const [a, b] = pool;
    const stake: Duel['stake'] = 2 * k === pool.length ? 'both' : 2 * k > pool.length ? 'in' : 'out';
    const winner = winners[w] === a || winners[w] === b ? winners[w] : null;
    duels.push({ n: duels.length + 1, a, b, winner, stake });
    if (!winner) break;
    w++;
    const loser = winner === a ? b : a;
    const rest = pool.slice(2);
    if (stake === 'both') {
      through.push(winner);
      pairedOut.push(loser);
      pool = rest;
      k--;
    } else if (stake === 'in') {
      through.push(winner);
      pool = [loser, ...rest];
      k--;
    } else {
      earlyOut.unshift(loser);
      pool = [winner, ...rest];
    }
  }
  const done = pool.length === 0 || k === 0 || k === pool.length;
  if (done) {
    // whatever is left is through (no places left to fight for below) or out
    if (k === pool.length) through.push(...pool);
    else pairedOut.push(...pool);
  }
  const out = [...pairedOut, ...earlyOut];
  return { duels, order: done ? [...through, ...out] : null, through, out };
}
