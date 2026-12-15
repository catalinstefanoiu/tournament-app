// Perfect ties after round 2 that need a decision on the day. Across the quarterfinal line: penalty
// duels, two teams at a time, until it is known who goes through (domain/duels). Higher up, where
// every team goes through anyway: no penalties, the drawing of lots only sets the knockout order.
// Every drawing of lots is made by the app (one button), never picked by hand, and everyone sees it.
// Shown at the top of the score console once round 2 is over; every phone then sees the new standings.

import { useMemo } from 'react';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { decideLots, recordDuels, removeTieBreak } from '../data/ops';
import { computeStandings, findTieBreak, type Decision } from '../domain/standings';
import { duelPlan } from '../domain/duels';
import { KO_STAGES } from '../domain/match';
import { cryptoRng, shuffle } from '../domain/rng';
import type { TieBreak } from '../domain/types';
import { schemeText, stakeText } from '../ui/duelText';
import { Disc } from '../ui/Disc';
import { ConfirmButton } from './ui';

export function Departajari() {
  const store = useStore();
  const v = useView();
  const t = v.t;
  const st = useMemo(() => computeStandings(t), [t]);
  const koStarted = v.matches.some((m) => KO_STAGES.includes(m.stage) && m.status !== 'scheduled');
  const done = Object.values(t.tieBreaks).filter((b) => b.order.length > 0);
  if (!st.complete || (st.decisions.length === 0 && done.length === 0)) return null;

  const name = (id: string) => t.teams[id]?.name ?? id;

  return (
    <section className="ad-ties" aria-label="Egalități de departajat">
      <h2>Departajări după etapa a 2-a</h2>
      {st.decisions.map((d) =>
        d.method === 'pens' ? <Duels key={d.teams.join()} d={d} /> : <Lots key={d.teams.join()} teams={d.teams} place={d.from} />,
      )}
      {done.length > 0 && (
        <ul className="ad-tie-done">
          {done.map((b) => (
            <li key={b.id}>
              <span>
                {b.method === 'pens' ? duelSummary(b, name) : `${b.order.map(name).join(' → ')}`}{' '}
                <small>({b.method === 'pens' ? 'dueluri de penalty-uri' : 'tragere la sorți'})</small>
              </span>
              {!koStarted && (
                <ConfirmButton confirm="Sigur?" onConfirm={() => store.update((x) => removeTieBreak(x, b.id))}>
                  Anulează
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function duelSummary(b: TieBreak, name: (id: string) => string): string {
  if (!b.queue || !b.winners) return b.order.map(name).join(' → ');
  const plan = duelPlan(b.queue, b.spots ?? 1, b.winners);
  const duels = plan.duels.map((d) => `${name(d.a)}–${name(d.b)}: ${name(d.winner ?? '')}`).join(' · ');
  return `${duels}. În sferturi: ${plan.through.map(name).join(', ')}`;
}

/** The app's own drawing of lots: a random order of the teams. */
const drawLots = (teams: readonly string[]) => shuffle(teams, cryptoRng());

/** Teams that all go through: no penalties, the drawing of lots only sets their order. */
function Lots({ teams, place }: { teams: string[]; place: number }) {
  const store = useStore();
  const v = useView();
  const name = (id: string) => v.t.teams[id]?.name ?? id;
  return (
    <div className="ad-tie">
      <p>
        <b>{teams.map(name).join(', ')}</b> sunt la egalitate perfectă (de la locul {place}). Toate merg în sferturi, deci nu se bat penalty-uri: aplicația
        trage la sorți doar ordinea, adică cine cu cine joacă în sferturi.
      </p>
      <button type="button" className="btn ink" onClick={() => store.update((x) => decideLots(x, teams, drawLots(teams)))}>
        Trage la sorți ordinea
      </button>
    </div>
  );
}

/** A tie across the quarterfinal line: penalty duels until it is known who goes through. */
function Duels({ d }: { d: Decision }) {
  const store = useStore();
  const v = useView();
  const t = v.t;
  const name = (id: string) => t.teams[id]?.name ?? id;
  const tb = findTieBreak(Object.values(t.tieBreaks), d.teams, 'pens');
  // two teams need no draw: they simply face each other
  const queue = tb?.queue ?? (d.teams.length === 2 ? d.teams : null);
  const winners = tb?.winners ?? [];
  const save = (q: string[], w: string[]) => store.update((x) => recordDuels(x, d.teams, d.spots, q, w));
  const places = d.spots === 1 ? `ultimul loc din sferturi (locul ${d.from})` : `ultimele ${d.spots} locuri din sferturi (de la locul ${d.from})`;

  if (!queue) {
    return (
      <div className="ad-tie">
        <p>
          <b>{d.teams.map(name).join(', ')}</b> sunt la egalitate perfectă pentru {places}. {schemeText(d.teams.length, d.spots)}
        </p>
        <p>Întâi aplicația trage la sorți perechile (A, B, C…). Rezultatul îl văd toți, pe telefoane și pe TV.</p>
        <button type="button" className="btn ink" onClick={() => save(drawLots(d.teams), [])}>
          Trage la sorți perechile
        </button>
      </div>
    );
  }

  const plan = duelPlan(queue, d.spots, winners);
  const next = plan.duels.find((x) => !x.winner);
  return (
    <div className="ad-tie">
      <p>
        <b>{d.teams.map(name).join(', ')}</b> sunt la egalitate perfectă pentru {places}. {d.teams.length === 2 ? schemeText(2, 1) : ''}
      </p>
      {d.teams.length > 2 && (
        <p className="small">
          Tras la sorți de aplicație: {queue.map((id, i) => `${'ABCDEFGH'[i]} = ${name(id)}`).join(', ')}.
        </p>
      )}
      <ol className="ad-duels">
        {plan.duels
          .filter((x) => x.winner)
          .map((x) => (
            <li key={x.n}>
              Duelul {x.n}: {name(x.a)} – {name(x.b)} · a câștigat <b>{name(x.winner!)}</b>
            </li>
          ))}
      </ol>
      {next && (
        <>
          <p>
            <b>
              Duelul {next.n}: {name(next.a)} – {name(next.b)}
            </b>{' '}
            ({stakeText(next)}). Cine a câștigat?
          </p>
          <div className="ad-tie-pick">
            {[next.a, next.b].map((id) => (
              <button key={id} type="button" className="pl-btn pen-pick" onClick={() => save(queue, [...winners, id])}>
                <Disc kit={t.teams[id]?.kit ?? null} size={36} />
                {name(id)}
              </button>
            ))}
          </div>
        </>
      )}
      {winners.length > 0 ? (
        <button type="button" className="btn ghost" onClick={() => save(queue, winners.slice(0, -1))}>
          Anulează ultimul duel
        </button>
      ) : (
        tb && (
          <button type="button" className="btn ghost" onClick={() => store.update((x) => removeTieBreak(x, tb.id))}>
            Refă tragerea la sorți
          </button>
        )
      )}
    </div>
  );
}
