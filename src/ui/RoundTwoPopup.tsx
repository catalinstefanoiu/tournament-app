// The pop-up at the end of round 2, for visitors and organizers alike: who goes to the knockout,
// which perfect tie still needs penalty duels (across the line) or a drawing of lots (above it), and
// how a tie on the qualifying line was settled.
// Shown once per phone for each outcome; a new outcome (after a decision) shows it again.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { navigate } from '../lib/router';
import { EASE_EXPO } from '../lib/motion';
import { KO_STAGES } from '../domain/match';
import { CRITERION_LABEL } from '../domain/standings';
import { directResult, qualification, type PendingTie, type TieStep } from '../domain/qualification';
import { duelPlan, type Duel } from '../domain/duels';
import type { TieBreak } from '../domain/types';
import { duelProgress, schemeText } from './duelText';
import { Disc } from './Disc';
import { IconClose } from './icons';

const seenKey = (scope: string) => `turneu-r2-seen-${scope}`;

function readSeen(scope: string): string | null {
  try {
    return localStorage.getItem(seenKey(scope));
  } catch {
    return null;
  }
}

const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} și ${names[names.length - 1]}`);

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function RoundTwoPopup() {
  const store = useStore();
  const v = useView();
  const t = v.t;
  const qa = useMemo(() => qualification(t), [t]);
  // Once the knockout is under way the news is old.
  const koStarted = v.matches.some((m) => KO_STAGES.includes(m.stage) && m.status !== 'scheduled');
  const scope = `${store.source}-${store.scenario ?? ''}-${t.id}`;
  const [seen, setSeen] = useState(() => readSeen(scope));
  useEffect(() => setSeen(readSeen(scope)), [scope]);

  const open = !!qa && !koStarted && seen !== qa.key;
  const close = () => {
    if (!qa) return;
    try {
      localStorage.setItem(seenKey(scope), qa.key);
    } catch {
      // No storage: it simply shows again on the next visit.
    }
    setSeen(qa.key);
  };

  const name = (id: string) => t.teams[id]?.name ?? id;
  const disc = (id: string, size = 30) => <Disc kit={t.teams[id]?.kit ?? null} size={size} />;

  const stepText = (s: TieStep): ReactNode => {
    const a = name(s.above);
    const b = name(s.below);
    if (s.by === 'h2h') {
      const r = directResult(t, s.above, s.below);
      return r ? `${a} a câștigat meciul direct cu ${b} (${r[0]}-${r[1]}).` : `${a} trece de ${b} la meciul direct.`;
    }
    if (s.by === 'pens') {
      const tb = duelsOf([s.above, s.below]);
      return tb && tb.teams.length > 2 ? `${a} a terminat înaintea lui ${b} după duelurile de penalty-uri.` : `${a} a câștigat penalty-urile cu ${b}.`;
    }
    if (s.by === 'lots') return `${a} a fost trasă la sorți înaintea lui ${b}.`;
    const fmt = s.by === 'gd' || s.by === 'oppGd' ? signed : String;
    return `${a} e înaintea lui ${b} la ${CRITERION_LABEL[s.by]}: ${fmt(s.a ?? 0)} față de ${fmt(s.b ?? 0)}.`;
  };

  /** The penalty duels recorded for a tie that includes these teams. */
  const duelsOf = (ids: string[]): TieBreak | undefined =>
    Object.values(t.tieBreaks).find((b) => b.method === 'pens' && b.queue && ids.every((id) => b.teams.includes(id)));
  const duelLines = (b: TieBreak | undefined): Duel[] => (b?.queue ? duelPlan(b.queue, b.spots ?? 1, b.winners ?? []).duels.filter((d) => d.winner) : []);

  const pendingText = (p: PendingTie): string => {
    const names = list(p.teams.map(name));
    const places = p.from === p.to ? `locul ${p.from}` : `locurile ${p.from}–${p.to}`;
    if (p.method === 'lots')
      return `${names} sunt la egalitate perfectă (${places}). Toate merg în sferturi, așa că nu se bat penalty-uri: tragerea la sorți decide doar cine cu cine joacă.`;
    const same =
      p.teams.length === 2
        ? `aceleași puncte, același golaveraj, aceleași goluri marcate${p.met ? ', iar meciul direct s-a terminat egal' : ' și nu s-au întâlnit în meciul direct'}`
        : 'aceleași puncte, același golaveraj, aceleași goluri marcate și aceleași rezultate ale adversarilor';
    const spots = p.spots === 1 ? 'ultimul loc' : `ultimele ${p.spots} locuri`;
    return `${names} sunt la egalitate perfectă pentru ${spots} din sferturi: ${same}. Se decide pe teren. ${schemeText(p.teams.length, p.spots)}`;
  };

  return (
    <AnimatePresence>
      {open && qa && (
        <motion.div className="pop-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            className="pop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pop-title"
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE_EXPO }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="pop-x" aria-label="Închide" onClick={close}>
              <IconClose />
            </button>
            <small className="pop-kicker">Etapa a 2-a s-a terminat</small>
            <h2 id="pop-title">{qa.cut ? 'Mai e o decizie de luat' : `Știm cele ${qa.qualifiers} echipe din sferturi!`}</h2>

            {qa.cut && (
              <div className="pop-box warn">
                <div className="pop-discs">{qa.cut.teams.map((id) => <span key={id}>{disc(id, 40)}</span>)}</div>
                <p>{pendingText(qa.cut)}</p>
                {duelProgress(duelsOf(qa.cut.teams), name).length > 0 && (
                  <ul>
                    {duelProgress(duelsOf(qa.cut.teams), name).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <h3>{qa.cut ? 'Sigur în sferturi' : 'Merg mai departe'}</h3>
            <ol className="pop-list">
              {qa.qualified.map((id) => (
                <li key={id}>
                  {disc(id)}
                  <b>{name(id)}</b>
                </li>
              ))}
            </ol>

            {qa.explained && (
              <div className="pop-box">
                <p>
                  La {qa.explained.pts === 1 ? '1 punct' : `${qa.explained.pts} puncte`} au fost {qa.explained.teams.length} echipe:{' '}
                  {list(qa.explained.teams.map(name))}. {qa.explained.through.length === 1 ? 'A trecut' : 'Au trecut'} {list(qa.explained.through.map(name))}.
                </p>
                <ul>
                  {duelLines(duelsOf(qa.explained.teams.filter((id) => duelsOf([id])))).map((d) => (
                    <li key={`d${d.n}`}>
                      Duelul de penalty-uri {d.n}: {name(d.a)} – {name(d.b)}, a câștigat {name(d.winner!)}.
                    </li>
                  ))}
                  {qa.explained.steps
                    // after several duels, the duel lines above already say it all
                    .filter((s) => s.by !== 'pens' || (duelsOf([s.above, s.below])?.teams.length ?? 2) === 2)
                    .map((s) => (
                      <li key={`${s.above}-${s.below}`}>{stepText(s)}</li>
                    ))}
                </ul>
              </div>
            )}

            {qa.seedTies.map((p) => (
              <div key={p.teams.join()} className="pop-box">
                <p>{pendingText(p)}</p>
              </div>
            ))}

            {qa.out.length > 0 && (
              <p className="pop-out">
                Se opresc aici: {list(qa.out.map(name))}. Mulțumim pentru joc!
              </p>
            )}

            <div className="pop-actions">
              <button
                type="button"
                className="btn sun"
                onClick={() => {
                  close();
                  navigate('/clasament');
                }}
              >
                Vezi clasamentul
              </button>
              <button type="button" className="btn ghost" onClick={close}>
                Închide
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
