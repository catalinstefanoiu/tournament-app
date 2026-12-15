// The standings from the video: sun rows for the top 8, the "SFERTURI" cut line, the "ELIMINATE"
// stamp once round 2 is over. Rows slide to their new place whenever a goal changes the order.

import { Fragment, useState, type CSSProperties } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import { CRITERION_LABEL, undecidedAtCut, type Criterion, type Row } from '../domain/standings';
import type { ScorerRow } from '../domain/scorers';
import { useView } from '../data/view';
import { Link } from '../lib/router';
import { SLIDE, EASE_BACK } from '../lib/motion';
import { signed } from '../lib/format';
import { Disc } from './Disc';

/** Only the criteria a reader would not guess get a chip. */
const CHIP: Partial<Record<Criterion, boolean>> = { h2h: true, oppPts: true, oppGd: true, oppGf: true, pens: true, lots: true };

function tieChip(r: Row, complete: boolean): string | null {
  if (r.tieGroup !== null) return complete ? 'egalitate · se decide' : null;
  if (r.tieBy && CHIP[r.tieBy]) return `prin ${CRITERION_LABEL[r.tieBy]}`;
  return null;
}

export function StandingsTable({ limit }: { limit?: number }) {
  const v = useView();
  const { rows, complete, started } = v.standings;
  const q = v.t.qualifiers;
  const shown = limit ? rows.slice(0, limit) : rows;
  const maxPts = Math.max(6, ...rows.map((r) => r.pts));
  // A perfect tie that crosses the quarterfinal line, still waiting for penalties or lots: its
  // teams are listed in alphabetical order, so none of them may look qualified or eliminated yet.
  const open = undecidedAtCut(v.standings, q);
  const undecided = (r: Row) => open.has(r.team);
  const lastOpen = rows.reduce((k, r, i) => (undecided(r) ? i : k), -1);
  const out = complete && !limit ? rows.length - Math.max(q, lastOpen + 1) : 0;

  return (
    <div className="st" style={{ '--out': out } as CSSProperties}>
      <div className="st-head" aria-hidden="true">
        <span>#</span>
        <span className="st-h-name">Echipa</span>
        <span>M</span>
        <span>GV</span>
        <span>Pct</span>
      </div>
      <LayoutGroup>
        <ol className="st-list">
          {shown.map((r, i) => {
            const team = v.t.teams[r.team];
            const chip = tieChip(r, complete);
            return (
              <Fragment key={r.team}>
                {!limit && started && i === q && rows.length > q && (
                  <motion.li layout="position" transition={SLIDE} className="st-cut" aria-label="Linia sferturilor">
                    <span>Sferturi</span>
                  </motion.li>
                )}
                <motion.li layout="position" transition={SLIDE} className={`st-row ${undecided(r) ? 'open' : started && i < q ? 'q' : ''} ${out && i >= q && !undecided(r) ? 'out' : ''}`}>
                  <Link to={`/echipa/${r.team}`} className="st-link">
                    <span className="st-rank num">{r.rank}</span>
                    <Disc kit={team?.kit ?? null} size={32} />
                    <span className="st-name">
                      <b>
                        {team?.name}
                        {r.live && <i className="st-live" title="Joacă acum" />}
                      </b>
                      {chip ? (
                        <small className={r.tieGroup !== null ? 'hot' : ''}>{chip}</small>
                      ) : (
                        <span className="st-bar">
                          <motion.i initial={false} animate={{ width: `${(r.pts / maxPts) * 100}%` }} transition={SLIDE} />
                        </span>
                      )}
                    </span>
                    <span className="st-n">{r.mp}</span>
                    <span className="st-n">{signed(r.gd)}</span>
                    <span className="st-pts num">{r.pts}</span>
                  </Link>
                </motion.li>
              </Fragment>
            );
          })}
        </ol>
      </LayoutGroup>
      {out > 0 && (
        <motion.div className="stamp" initial={{ scale: 2.4, opacity: 0, rotate: -16 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ duration: 0.45, ease: EASE_BACK, delay: 0.5 }}>
          Eliminate
        </motion.div>
      )}
    </div>
  );
}

export function ScorersAll() {
  const v = useView();
  const [all, setAll] = useState(false);
  const top = all ? v.scorers : v.scorers.slice(0, 10);
  return (
    <>
      <ScorersList rows={top} />
      {top.length < v.scorers.length && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          Toți marcatorii ({v.scorers.length})
        </button>
      )}
    </>
  );
}

export function ScorersList({ rows }: { rows?: ScorerRow[] }) {
  const v = useView();
  const list = rows ?? v.scorers;
  if (!list.length) return <p className="empty">Încă nu s-a marcat niciun gol.</p>;
  return (
    <ol className="sc">
      {list.map((r) => {
        const team = v.t.teams[r.team];
        return (
          <motion.li layout="position" transition={SLIDE} key={r.player} className={`sc-row ${r.rank === 1 ? 'top' : ''}`}>
            <Link to={`/echipa/${r.team}`} className="sc-link">
              <span className="st-rank num">{r.rank}</span>
              <Disc kit={team?.kit ?? null} size={32} />
              <span className="sc-name">
                <b>{r.name}</b>
                <small>{team?.name}</small>
              </span>
              <span className="sc-goals num">{r.goals}</span>
            </Link>
          </motion.li>
        );
      })}
    </ol>
  );
}
