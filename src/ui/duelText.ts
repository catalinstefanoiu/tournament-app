// Romanian texts for the penalty duels of a tie across the quarterfinal line (domain/duels).
import { duelPlan, type Duel } from '../domain/duels';
import type { TieBreak } from '../domain/types';

/** What is at stake in a duel, in a few words. */
export function stakeText(d: Pick<Duel, 'stake'>): string {
  if (d.stake === 'both') return 'câștigătoarea merge în sferturi, învinsa e eliminată';
  if (d.stake === 'in') return 'câștigătoarea merge în sferturi, învinsa mai bate un duel';
  return 'învinsa e eliminată, câștigătoarea mai bate un duel';
}

/** The scheme for n tied teams and k places, before the draw. */
export function schemeText(n: number, k: number): string {
  if (n === 2) return 'Se bat penalty-uri: câte 3, apoi „obligatea”. Câștigătoarea merge în sferturi.';
  if (2 * k === n) return `Se trag la sorți ${n / 2} dueluri de penalty-uri (câte 3, apoi „obligatea”). Câștigătoarele merg în sferturi.`;
  if (2 * k > n)
    return 'Se trage la sorți ordinea. Primele două bat un duel de penalty-uri (câte 3, apoi „obligatea”): câștigătoarea merge în sferturi, învinsa bate următorul duel cu echipa care urmează. Învinsa ultimului duel e eliminată.';
  return 'Se trage la sorți ordinea. Primele două bat un duel de penalty-uri (câte 3, apoi „obligatea”): învinsa e eliminată, câștigătoarea bate următorul duel cu echipa care urmează. Câștigătoarea ultimului duel merge în sferturi.';
}

/** For visitors: the app's draw, the duels played so far and the next one. Empty before the draw. */
export function duelProgress(tb: TieBreak | undefined, name: (id: string) => string): string[] {
  if (!tb?.queue) return [];
  const plan = duelPlan(tb.queue, tb.spots ?? 1, tb.winners ?? []);
  const lines: string[] = [];
  if (tb.queue.length > 2) lines.push(`Tras la sorți de aplicație: ${tb.queue.map((id, i) => `${'ABCDEFGH'[i]} = ${name(id)}`).join(', ')}.`);
  for (const d of plan.duels)
    lines.push(d.winner ? `Duelul ${d.n}: ${name(d.a)} – ${name(d.b)}, a câștigat ${name(d.winner)}.` : `Urmează duelul ${d.n}: ${name(d.a)} – ${name(d.b)} (${stakeText(d)}).`);
  return lines;
}
