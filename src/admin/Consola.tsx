// Score console for the admin on the day: big "+ GOL" buttons, the scorer picker, the 15:00
// countdown, penalties kick by kick. Whatever is pressed here shows up at once on every phone
// following the tournament (in the demo: in the other open tabs).

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Match, Side } from '../domain/types';
import { score, STAGE_LABEL, isGroupStage, minuteOf } from '../domain/match';
import { penState } from '../domain/penalties';
import { useStore } from '../data/store';
import { useView } from '../data/view';
import { addGoal, addKick, endMatch, finishWithoutClock, removeGoal, reopenMatch, setDelay, setPenWinner, setScorer, startMatch, undoKick } from '../data/ops';
import { estimateStarts, hhmm } from '../domain/schedule';
import { useNow } from '../lib/useNow';
import { clock } from '../lib/format';
import { EASE_EXPO } from '../lib/motion';
import { Disc } from '../ui/Disc';
import { Score } from '../ui/bits';
import { Departajari } from './Departajari';
import { steps } from '../domain/stages';
import { Link } from '../lib/router';
import { PenaltyStrip } from '../ui/PenaltyStrip';
import { refLabel } from '../ui/goals';
import { Check, Cross, IconBack, IconClose, IconNext, IconPlus, IconUndo } from '../ui/icons';

function pickDefault(matches: Match[]): string | undefined {
  return (matches.find((m) => m.status === 'live') ?? matches.find((m) => m.status === 'scheduled') ?? matches[matches.length - 1])?.id;
}

export default function Consola() {
  const store = useStore();
  const v = useView();
  const now = useNow(500);
  const [id, setId] = useState<string | undefined>(() => pickDefault(v.matches));
  const [picker, setPicker] = useState<{ goalId: string; side: Side } | null>(null);
  /** The "who won the penalties?" sheet, for a knockout match that ended level. */
  const [penAsk, setPenAsk] = useState(false);
  const idx = v.matches.findIndex((m) => m.id === id);
  const m = v.matches[idx] ?? v.matches[0];

  // Ring the phone once when the 15 minutes are up.
  const buzzed = useRef<string | null>(null);
  const total = v.t.matchMin * 60;
  const elapsed = m?.startedAt ? (now - m.startedAt) / 1000 : 0;
  const left = total - elapsed;
  useEffect(() => {
    if (m?.status === 'live' && left <= 0 && buzzed.current !== m.id) {
      buzzed.current = m.id;
      navigator.vibrate?.([300, 120, 300, 120, 600]);
    }
  }, [m, left]);

  const sides = m ? v.sides(m) : { home: null, away: null };
  const H = sides.home ? v.t.teams[sides.home] : undefined;
  const A = sides.away ? v.t.teams[sides.away] : undefined;
  const ready = !!(H && A);
  const [h, a] = m ? score(m) : [0, 0];
  const needsPens = !!m && !isGroupStage(m.stage) && h === a && (m.status === 'final' || left <= 0);
  const ps = useMemo(() => (m?.pens ? penState(m.pens) : penState(null)), [m]);
  // The next match that has not kicked off: where a delay set by hand goes.
  const next = v.matches.find((x) => x.status === 'scheduled');
  const nextMin = next && v.t.delay?.slot === next.slot ? v.t.delay.min : 0;
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  const nextAt = next ? times.get(next.slot)?.at : undefined;

  if (!m)
    return (
      <p className="empty">
        Nu sunt meciuri încă. Apar după tragerea la sorți, din <Link to="/admin/turneu">Turneu</Link>.
      </p>
    );

  const goal = (side: Side) => {
    const sec = Math.max(0, Math.min(Math.floor(elapsed), total + 300));
    let goalId = '';
    store.update((t) => {
      const r = addGoal(t, m.id, side, m.status === 'live' ? sec : 0);
      goalId = r.goalId;
      return r.t;
    });
    navigator.vibrate?.(40);
    setPicker({ goalId, side });
  };

  const scorerTeam = picker ? (picker.side === 'h' ? H : A) : undefined;
  const opponents = picker ? (picker.side === 'h' ? A : H) : undefined;

  return (
    <>
      <Departajari />
      <NextStep />

      <div className="ad-pick">
        <button type="button" aria-label="Meciul anterior" disabled={idx <= 0} onClick={() => setId(v.matches[idx - 1]?.id)}>
          <IconBack />
        </button>
        <span>
          <b>{STAGE_LABEL[m.stage]}</b>
          <small>
            Meciul {m.slot + 1} din {v.matches.length}
            {m.status === 'final' ? ' · final' : m.status === 'live' ? ' · live' : ''}
          </small>
        </span>
        <button type="button" aria-label="Meciul următor" disabled={idx >= v.matches.length - 1} onClick={() => setId(v.matches[idx + 1]?.id)}>
          <IconNext />
        </button>
      </div>

      <section className="ad-board">
        <div className="ad-teams">
          <span className="ad-team">
            <Disc kit={H?.kit ?? null} size={64} />
            <b>{H?.name ?? refLabel(m.from?.home)}</b>
          </span>
          <span className="ad-score num">
            <Score value={h} />
            <i>-</i>
            <Score value={a} />
          </span>
          <span className="ad-team">
            <Disc kit={A?.kit ?? null} size={64} />
            <b>{A?.name ?? refLabel(m.from?.away)}</b>
          </span>
        </div>
        <div className={`ad-clock num ${m.status === 'live' && left <= 0 ? 'over' : ''}`}>{m.status === 'live' ? clock(Math.max(0, left)) : m.status === 'final' ? 'Final' : clock(total)}</div>
        {m.status === 'scheduled' && (
          <button type="button" className="btn red big" disabled={!ready} onClick={() => store.update((t) => startMatch(t, m.id, Date.now()))}>
            Fluier de start
          </button>
        )}
        {m.status === 'scheduled' && ready && (
          <button type="button" className="btn ghost" onClick={() => store.update((t) => finishWithoutClock(t, m.id))}>
            Meciul s-a jucat: trec doar scorul
          </button>
        )}
        {m.status === 'live' && (
          <button
            type="button"
            className="btn ink big"
            onClick={() => {
              store.update((t) => endMatch(t, m.id, Date.now()));
              if (!isGroupStage(m.stage) && h === a && !ps.decided) setPenAsk(true);
            }}
          >
            Fluier final
          </button>
        )}
        {m.status === 'final' && (
          <button type="button" className="btn ghost" onClick={() => store.update((t) => reopenMatch(t, m.id))}>
            <IconUndo size={18} />
            Redeschide meciul
          </button>
        )}
      </section>

      {m.status !== 'scheduled' && (
        <div className="ad-goals">
          {(['h', 'a'] as Side[]).map((s) => {
            const T = s === 'h' ? H : A;
            // The last goal of this team, for the undo button under it (a mistaken tap).
            const last = [...m.goals].reverse().find((g) => g.side === s);
            return (
              <div key={s} className="ad-goal-col">
                <button type="button" className="ad-goal" onClick={() => goal(s)} disabled={!ready}>
                  <Disc kit={T?.kit ?? null} size={44} />
                  <span className="ad-goal-plus">
                    <IconPlus size={22} />
                    Gol
                  </span>
                  <small>{T?.name}</small>
                </button>
                <button
                  type="button"
                  className="ad-goal-minus"
                  onClick={() => last && store.update((t) => removeGoal(t, m.id, last.id))}
                  disabled={!last}
                  aria-label={`Anulează ultimul gol al echipei ${T?.name ?? ''}`}
                >
                  − Anulează golul
                </button>
              </div>
            );
          })}
        </div>
      )}

      {m.goals.length > 0 && (
        <section className="ad-list">
          <h2>Golurile</h2>
          <ol>
            {[...m.goals]
              .sort((x, y) => x.sec - y.sec)
              .map((g) => {
                const T = g.side === 'h' ? H : A;
                const O = g.side === 'h' ? A : H;
                const who = g.own ? `Autogol${g.player ? ` (${O?.players.find((p) => p.id === g.player)?.name ?? ''})` : ''}` : g.player ? T?.players.find((p) => p.id === g.player)?.name : null;
                return (
                  <li key={g.id}>
                    <span className="num ad-min">{minuteOf(g.sec)}'</span>
                    <Disc kit={T?.kit ?? null} size={26} />
                    {who ? (
                      <button type="button" className="ad-who" onClick={() => setPicker({ goalId: g.id, side: g.side })}>
                        {who}
                      </button>
                    ) : (
                      <button type="button" className="ad-who missing" onClick={() => setPicker({ goalId: g.id, side: g.side })}>
                        Alege marcatorul
                      </button>
                    )}
                    <button type="button" className="ad-del" aria-label="Șterge golul" onClick={() => store.update((t) => removeGoal(t, m.id, g.id))}>
                      <IconClose size={18} />
                    </button>
                  </li>
                );
              })}
          </ol>
        </section>
      )}

      {needsPens && (
        <section className="ad-pens">
          <h2>Penalty-uri</h2>
          <PenaltyStrip pens={m.pens ?? { h: [], a: [] }} home={H?.kit ?? null} away={A?.kit ?? null} />
          {ps.decided ? (
            <>
              <p className="ad-pen-done">Câștigă {ps.winner === 'h' ? H?.name : A?.name}</p>
              {m.pens?.winner && !m.pens.h.length && !m.pens.a.length && (
                <button type="button" className="btn ghost" onClick={() => store.update((t) => setPenWinner(t, m.id, null))}>
                  Schimbă câștigătoarea
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="btn sun" onClick={() => setPenAsk(true)}>
                Aleg direct câștigătoarea
              </button>
              <p className="ad-pen-next">
                {ps.sudden ? 'Obligatea · ' : ''}Bate: <b>{ps.next === 'h' ? H?.name : A?.name}</b>
              </p>
              <div className="ad-pen-btns">
                <button type="button" className="btn sun big" onClick={() => store.update((t) => addKick(t, m.id, ps.next!, true))}>
                  <span className="ico">
                    <Check />
                  </span>
                  Gol
                </button>
                <button type="button" className="btn ink big" onClick={() => store.update((t) => addKick(t, m.id, ps.next!, false))}>
                  <span className="ico">
                    <Cross />
                  </span>
                  Ratat
                </button>
              </div>
            </>
          )}
          {m.pens && (m.pens.h.length > 0 || m.pens.a.length > 0) && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                const p = m.pens!;
                // undo the last kick: the side that kicked last has the longer list, or 'a' when equal (h kicks first)
                const side: Side = p.h.length > p.a.length ? 'h' : p.a.length > p.h.length ? 'a' : (p.first ?? 'h') === 'h' ? 'a' : 'h';
                store.update((t) => undoKick(t, m.id, side));
              }}
            >
              <IconUndo size={18} />
              Anulează ultima lovitură
            </button>
          )}
        </section>
      )}

      <AnimatePresence>
        {penAsk && H && A && (
          <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPenAsk(false)}>
            <motion.div
              className="sheet"
              role="dialog"
              aria-label="Cine a câștigat la penalty-uri"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.35, ease: EASE_EXPO }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-head pen-head">
                <b>
                  Egal {h}-{a}. Cine a câștigat la penalty-uri?
                </b>
                <button type="button" aria-label="Închide" onClick={() => setPenAsk(false)}>
                  <IconClose />
                </button>
              </div>
              <div className="sheet-grid">
                {(['h', 'a'] as Side[]).map((s) => {
                  const T = s === 'h' ? H : A;
                  return (
                    <button
                      key={s}
                      type="button"
                      className="pl-btn pen-pick"
                      onClick={() => {
                        store.update((t) => setPenWinner(t, m.id, s));
                        setPenAsk(false);
                      }}
                    >
                      <Disc kit={T.kit} size={36} />
                      {T.name}
                    </button>
                  );
                })}
              </div>
              <div className="sheet-more">
                <button type="button" className="btn ghost" onClick={() => setPenAsk(false)}>
                  Le trec lovitură cu lovitură
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {picker && scorerTeam && (
          <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPicker(null)}>
            <motion.div
              className="sheet"
              role="dialog"
              aria-label="Cine a marcat"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.35, ease: EASE_EXPO }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-head">
                <Disc kit={scorerTeam.kit} size={36} />
                <b>Cine a marcat pentru {scorerTeam.name}?</b>
                <button type="button" aria-label="Închide" onClick={() => setPicker(null)}>
                  <IconClose />
                </button>
              </div>
              <div className="sheet-grid">
                {scorerTeam.players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="pl-btn"
                    onClick={() => {
                      store.update((t) => setScorer(t, m.id, picker.goalId, p.id));
                      setPicker(null);
                    }}
                  >
                    <span className="num">{p.no}</span>
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="sheet-more">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    store.update((t) => setScorer(t, m.id, picker.goalId, null, true));
                    setPicker(null);
                  }}
                >
                  Autogol {opponents ? `(${opponents.name})` : ''}
                </button>
                <button type="button" className="btn ghost" onClick={() => setPicker(null)}>
                  Nu știu, completez după
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {next && (
        <section className="ad-delay" aria-label="Întârziere">
          <h2>Programul</h2>
          <p>
            Meciul {next.slot + 1} începe pe la <b className="num">{nextAt ? hhmm(nextAt) : '--:--'}</b>. Orele se mută singure după ora reală a fluierului de
            final.
          </p>
          <div className="ad-delay-row">
            <span>Întârziere în plus</span>
            <button type="button" className="btn ghost" aria-label="Cu 5 minute mai puțin" disabled={nextMin <= 0} onClick={() => store.update((t) => setDelay(t, next.slot, Math.max(0, (t.delay?.slot === next.slot ? t.delay.min : 0) - 5)))}>
              −5
            </button>
            <b className="num">{nextMin} min</b>
            <button type="button" className="btn ghost" aria-label="Cu 5 minute mai mult" onClick={() => store.update((t) => setDelay(t, next.slot, Math.max(0, (t.delay?.slot === next.slot ? t.delay.min : 0) + 5)))}>
              +5
            </button>
          </div>
        </section>
      )}
    </>
  );
}

/** When a round is over, a reminder to create the next one. */
function NextStep() {
  const v = useView();
  const s = useMemo(() => steps(v.t), [v.t]);
  const next = s.r2.kind === 'ready' ? 'perechile etapei 2' : s.ko.kind === 'ready' ? (v.t.qualifiers === 4 ? 'semifinalele' : 'sferturile') : null;
  const stale = s.koStale && s.ko.kind === 'done' && s.ko.redo;
  if (!next && !stale) return null;
  return (
    <Link to="/admin/turneu" className="ad-next">
      {stale ? 'Clasamentul s-a schimbat: refă eliminatoriile' : `Gata! Fă acum ${next}`} <IconNext size={18} />
    </Link>
  );
}
