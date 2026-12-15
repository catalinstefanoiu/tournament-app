// The day's steps: draw round 1 (by the phone or by hand), pair round 2 by the rulebook, then make
// the knockout from the final standings. Each step unlocks when the previous one is finished and can
// be redone while none of its matches has started.

import { useMemo, useState, type ReactNode } from 'react';
import type { Match } from '../domain/types';
import type { Pair } from '../domain/pairing';
import { drawRound1, pairRound2 } from '../domain/pairing';
import { cryptoRng } from '../domain/rng';
import { clearStage, setKnockout, setRound1, setRound2, steps, type StepState } from '../domain/stages';
import { KO_STAGES, score } from '../domain/match';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { Link } from '../lib/router';
import { Disc } from '../ui/Disc';
import { IconClose } from '../ui/icons';
import { ConfirmButton } from './ui';

export default function Turneu() {
  const store = useStore();
  const v = useView();
  const t = v.t;
  const s = useMemo(() => steps(t), [t]);
  const [manual, setManual] = useState(false);
  const byStage = (stages: readonly Match['stage'][]) => v.matches.filter((m) => stages.includes(m.stage)).sort((a, b) => a.slot - b.slot);
  const koName = t.qualifiers === 4 ? 'semifinalele' : 'sferturile';

  const draw = () => store.update((x) => setRound1(clearStage(x, 'r1'), drawRound1(Object.keys(x.teams), cryptoRng())));
  const pair2 = () =>
    store.update((x) => {
      const base = clearStage(x, 'r2');
      const r = pairRound2(base, cryptoRng());
      return setRound2(base, r.pairs, r.notes);
    });
  const makeKo = () => store.update((x) => setKnockout(x));

  return (
    <>
      <p className="ad-intro">
        {s.teams} echipe. Pașii se deblochează pe rând; după fiecare, meciurile apar în <Link to="/admin/meci">Meci</Link> și pe site.
      </p>

      <Step n={1} title="Etapa 1 · tragerea la sorți" state={s.r1}>
        {s.r1.kind === 'ready' &&
          (manual ? (
            <ManualPairs teams={Object.keys(t.teams)} onSave={(p) => (store.update((x) => setRound1(clearStage(x, 'r1'), p)), setManual(false))} onCancel={() => setManual(false)} />
          ) : (
            <div className="ad-step-btns">
              <button type="button" className="btn sun big" onClick={draw}>
                Trage telefonul la sorți
              </button>
              <button type="button" className="btn ghost" onClick={() => setManual(true)}>
                Am tras fizic: trec perechile de mână
              </button>
            </div>
          ))}
        {s.r1.kind === 'done' && (
          <>
            <Pairs matches={byStage(['r1'])} />
            {s.missing.length > 0 && (
              <p className="ad-warn">
                {s.missing.map((id) => t.teams[id]?.name ?? id).join(', ')} {s.missing.length === 1 ? 'nu are' : 'nu au'} meci: {s.missing.length === 1 ? 'a fost adăugată' : 'au fost adăugate'} după tragere.
                {s.r1.redo ? ' Refă tragerea.' : ' Meciurile au început deja, deci tragerea nu se mai poate reface.'}
              </p>
            )}
            {s.r1.redo &&
              (manual ? (
                <ManualPairs teams={Object.keys(t.teams)} onSave={(p) => (store.update((x) => setRound1(clearStage(x, 'r1'), p)), setManual(false))} onCancel={() => setManual(false)} />
              ) : (
                <div className="ad-step-btns">
                  <ConfirmButton confirm="Apasă din nou: alte perechi" onConfirm={draw}>
                    Refă tragerea
                  </ConfirmButton>
                  <button type="button" className="btn ghost" onClick={() => setManual(true)}>
                    Le schimb de mână
                  </button>
                </div>
              ))}
          </>
        )}
      </Step>

      <Step n={2} title="Etapa 2 · perechile după regulament" state={s.r2}>
        {s.r2.kind === 'ready' && (
          <>
            <p className="f-hint">Echipele cu aceleași puncte joacă între ele, fără revanșe. Când o grupă nu se poate împerechea, coboară cea mai slab clasată și urcă cea mai bine clasată.</p>
            <button type="button" className="btn sun big" onClick={pair2}>
              Fă perechile etapei 2
            </button>
          </>
        )}
        {s.r2.kind === 'done' && (
          <>
            <Pairs matches={byStage(['r2'])} notes />
            {s.r2.redo && (
              <ConfirmButton confirm="Apasă din nou: se refac perechile" onConfirm={pair2}>
                Refă perechile (alți sorți, unde sunt mai multe variante)
              </ConfirmButton>
            )}
          </>
        )}
      </Step>

      <Step n={3} title={`Eliminatorii · ${koName}`} state={s.ko}>
        {s.ko.kind === 'ready' && (
          <>
            <p className="f-hint">{t.qualifiers === 4 ? 'Semifinale: 1–4 și 2–3.' : 'Sferturi: 1–8, 4–5, 2–7, 3–6. Locurile 1 și 2 se pot întâlni doar în finală.'}</p>
            <button type="button" className="btn sun big" onClick={makeKo}>
              Fă {koName}
            </button>
          </>
        )}
        {s.ko.kind === 'done' && (
          <>
            <Pairs matches={byStage(KO_STAGES).filter((m) => m.seeds)} seeds />
            <p className="f-hint">Semifinalele și finala se completează singure, cu câștigătoarele.</p>
            {s.koStale && (
              <p className="ad-warn">
                Clasamentul s-a schimbat după ce ai făcut {koName} (ai corectat un scor din etapa 2).
                {s.ko.redo ? ` Refă-le ca să urmeze clasamentul nou.` : ' Eliminatoriile au început deja, deci nu se mai refac singure.'}
              </p>
            )}
            {s.ko.redo && (
              <ConfirmButton className={s.koStale ? 'btn sun' : 'btn ghost'} confirm="Apasă din nou" onConfirm={makeKo}>
                Refă {koName} din clasamentul de acum
              </ConfirmButton>
            )}
          </>
        )}
      </Step>
    </>
  );
}

function Step({ n, title, state, children }: { n: number; title: string; state: StepState; children: ReactNode }) {
  return (
    <section className={`f-card ad-step ${state.kind}`}>
      <h2 className="f-title">
        <span className="ad-step-n num">{state.kind === 'done' ? '✓' : n}</span>
        {title}
      </h2>
      {state.kind === 'wait' ? <p className="f-hint">{state.why}</p> : children}
    </section>
  );
}

function Pairs({ matches, notes, seeds }: { matches: Match[]; notes?: boolean; seeds?: boolean }) {
  const v = useView();
  return (
    <ol className="ad-pairs">
      {matches.map((m) => {
        const H = m.home ? v.t.teams[m.home] : undefined;
        const A = m.away ? v.t.teams[m.away] : undefined;
        return (
          <li key={m.id}>
            <span className="ad-pair">
              <Disc kit={H?.kit ?? null} size={26} />
              <b>{H?.name ?? '?'}</b>
              <i>{seeds && m.seeds ? `${m.seeds[0]}–${m.seeds[1]}` : 'vs'}</i>
              <b>{A?.name ?? '?'}</b>
              <Disc kit={A?.kit ?? null} size={26} />
            </span>
            {notes && m.note && <small>{m.note}</small>}
            {m.status !== 'scheduled' && <small className="ad-pair-st">{m.status === 'live' ? 'se joacă' : `jucat · ${score(m).join('-')}`}</small>}
          </li>
        );
      })}
    </ol>
  );
}

/** Round 1 drawn physically: tap two teams to pair them. */
function ManualPairs({ teams, onSave, onCancel }: { teams: string[]; onSave: (p: Pair[]) => void; onCancel: () => void }) {
  const v = useView();
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [first, setFirst] = useState<string | null>(null);
  const used = new Set(pairs.flat());
  const left = teams.filter((id) => !used.has(id));
  const name = (id: string) => v.t.teams[id]?.name ?? id;
  const tap = (id: string) => {
    if (!first) return setFirst(id);
    if (first === id) return setFirst(null);
    setPairs((p) => [...p, [first, id]]);
    setFirst(null);
  };
  return (
    <div className="ad-manual">
      <p className="f-hint">Apasă două echipe ca să le pui împreună, în ordinea în care au ieșit (prima e gazda).</p>
      {pairs.length > 0 && (
        <ol className="ad-pairs">
          {pairs.map(([h, a], i) => (
            <li key={h + a}>
              <span className="ad-pair">
                <b>{name(h)}</b>
                <i>vs</i>
                <b>{name(a)}</b>
                <button type="button" aria-label={`Desfă perechea ${name(h)} – ${name(a)}`} onClick={() => setPairs((p) => p.filter((_, k) => k !== i))}>
                  <IconClose size={18} />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      {left.length > 0 && (
        <div className="ad-tie-pick">
          {left.map((id) => (
            <button key={id} type="button" className={`pl-btn pen-pick ${first === id ? 'on' : ''}`} onClick={() => tap(id)}>
              <Disc kit={v.t.teams[id]?.kit ?? null} size={30} />
              {name(id)}
            </button>
          ))}
        </div>
      )}
      <div className="ad-step-btns">
        <button type="button" className="btn sun big" disabled={left.length > 0} onClick={() => onSave(pairs)}>
          {left.length > 0 ? `Mai sunt ${left.length} echipe` : 'Salvează perechile'}
        </button>
        <button type="button" className="btn ghost" onClick={onCancel}>
          Renunță
        </button>
      </div>
    </div>
  );
}
