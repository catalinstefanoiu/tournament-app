// Perfect ties after round 2 that need a decision on the day: the admin records who won the
// penalties (two teams) or the order of the drawing of lots (three or more). Shown at the top of
// the score console once round 2 is over; every phone then sees the new standings.

import { useMemo, useState } from 'react';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { decideLots, decidePens, removeTieBreak } from '../data/ops';
import { computeStandings, CRITERION_LABEL } from '../domain/standings';
import { KO_STAGES } from '../domain/match';
import { cryptoRng, shuffle } from '../domain/rng';
import { Disc } from '../ui/Disc';
import { ConfirmButton } from './ui';

export function Departajari() {
  const store = useStore();
  const v = useView();
  const t = v.t;
  const st = useMemo(() => computeStandings(t), [t]);
  const koStarted = v.matches.some((m) => KO_STAGES.includes(m.stage) && m.status !== 'scheduled');
  const done = Object.values(t.tieBreaks);
  if (!st.complete || (st.decisions.length === 0 && done.length === 0)) return null;

  const name = (id: string) => t.teams[id]?.name ?? id;
  const placeOf = (id: string) => st.rows.find((r) => r.team === id)?.rank ?? 0;

  return (
    <section className="ad-ties" aria-label="Egalități de departajat">
      <h2>Departajări după etapa a 2-a</h2>
      {st.decisions.map((g) =>
        g.length === 2 ? (
          <div key={g.join()} className="ad-tie">
            <p>
              <b>
                {name(g[0])} și {name(g[1])}
              </b>{' '}
              sunt la egalitate perfectă (locul {placeOf(g[0])}). Cine a câștigat la penalty-uri?
            </p>
            <div className="ad-tie-pick">
              {g.map((id) => (
                <button key={id} type="button" className="pl-btn pen-pick" onClick={() => store.update((x) => decidePens(x, [g[0], g[1]], id))}>
                  <Disc kit={t.teams[id]?.kit ?? null} size={36} />
                  {name(id)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Lots key={g.join()} teams={g} place={placeOf(g[0])} />
        ),
      )}
      {done.length > 0 && (
        <ul className="ad-tie-done">
          {done.map((b) => (
            <li key={b.id}>
              <span>
                {b.order.map(name).join(' → ')} <small>({CRITERION_LABEL[b.method]})</small>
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

/** Drawing of lots: tap the teams in the order they came out, or let the phone draw. */
function Lots({ teams, place }: { teams: string[]; place: number }) {
  const store = useStore();
  const v = useView();
  const [order, setOrder] = useState<string[]>([]);
  const name = (id: string) => v.t.teams[id]?.name ?? id;
  const save = (o: string[]) => {
    store.update((x) => decideLots(x, teams, o));
    setOrder([]);
  };
  const tap = (id: string) => {
    const next = order.includes(id) ? order.filter((x) => x !== id) : [...order, id];
    // the last one left goes last by itself
    if (next.length === teams.length - 1) return save([...next, teams.find((x) => !next.includes(x))!]);
    setOrder(next);
  };
  return (
    <div className="ad-tie">
      <p>
        <b>{teams.map(name).join(', ')}</b> sunt la egalitate perfectă (de la locul {place}). Se trage la sorți: apasă echipele în ordinea în care au
        ieșit.
      </p>
      <div className="ad-tie-pick">
        {teams.map((id) => {
          const k = order.indexOf(id);
          return (
            <button key={id} type="button" className={`pl-btn pen-pick ${k >= 0 ? 'on' : ''}`} onClick={() => tap(id)}>
              <span className="num">{k >= 0 ? k + 1 : ''}</span>
              <Disc kit={v.t.teams[id]?.kit ?? null} size={32} />
              {name(id)}
            </button>
          );
        })}
      </div>
      <button type="button" className="btn ghost" onClick={() => save(shuffle(teams, cryptoRng()))}>
        Trage telefonul la sorți
      </button>
    </div>
  );
}
