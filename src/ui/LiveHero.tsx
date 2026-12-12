// The match in progress, big: discs, a huge score, the stopwatch, the scorers. When a goal comes
// in, that team's disc pops and "GOL!" jumps out of it.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Match, Side } from '../domain/types';
import { score, STAGE_LABEL } from '../domain/match';
import { useView } from '../data/view';
import { useNow } from '../lib/useNow';
import { Link } from '../lib/router';
import { EASE_BACK_STRONG } from '../lib/motion';
import { Disc } from './Disc';
import { Score, Stopwatch } from './bits';
import { goalLines } from './goals';
import { PenaltyStrip } from './PenaltyStrip';

function useGoalFlash(m: Match): Side | null {
  const [h, a] = score(m);
  const prev = useRef<[string, number, number]>([m.id, h, a]);
  const [flash, setFlash] = useState<Side | null>(null);
  useEffect(() => {
    const [id, ph, pa] = prev.current;
    prev.current = [m.id, h, a];
    if (id !== m.id) return;
    const side: Side | null = h > ph ? 'h' : a > pa ? 'a' : null;
    if (!side) return;
    setFlash(side);
    const tm = window.setTimeout(() => setFlash(null), 1800);
    return () => window.clearTimeout(tm);
  }, [m.id, h, a]);
  return flash;
}

export function LiveHero({ m }: { m: Match }) {
  const v = useView();
  const now = useNow(1000);
  const { home, away } = v.sides(m);
  const H = home ? v.t.teams[home] : undefined;
  const A = away ? v.t.teams[away] : undefined;
  const [h, a] = score(m);
  const sec = m.startedAt ? (now - m.startedAt) / 1000 : 0;
  const flash = useGoalFlash(m);
  const gh = goalLines(v.t, m, 'h', home);
  const ga = goalLines(v.t, m, 'a', away);
  const number = v.matches.filter((x) => x.stage === m.stage).findIndex((x) => x.id === m.id) + 1;

  const team = (t: typeof H, s: Side) => (
    <Link to={t ? `/echipa/${t.id}` : '/'} className="hero-team">
      <span className="hero-disc">
        <motion.span key={flash === s ? `f${h}${a}` : 'x'} animate={flash === s ? { scale: [1, 1.22, 1] } : {}} transition={{ duration: 0.6, ease: EASE_BACK_STRONG }} style={{ display: 'block' }}>
          <Disc kit={t?.kit ?? null} size={88} />
        </motion.span>
        <AnimatePresence>
          {flash === s && (
            <motion.span className="goal-pop" initial={{ scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE_BACK_STRONG }}>
              Gol!
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="hero-name">{t?.name ?? 'De stabilit'}</span>
    </Link>
  );

  return (
    <section className="hero" aria-live="polite">
      <div className="hero-top">
        <span className="chip-live">
          <i />
          Live
        </span>
        <span className="hero-stage">
          {STAGE_LABEL[m.stage]} · meciul {number}
        </span>
      </div>
      <div className="hero-row">
        {team(H, 'h')}
        <div className="hero-mid">
          <div className="hero-score num" aria-label={`${h} la ${a}`}>
            <Score value={h} />
            <span className="hero-dash">-</span>
            <Score value={a} />
          </div>
          <Stopwatch sec={sec} total={v.t.matchMin * 60} size={62} />
        </div>
        {team(A, 'a')}
      </div>
      {(gh.length > 0 || ga.length > 0) && (
        <div className="hero-goals">
          <ul>
            {gh.map((g) => (
              <li key={g.key}>
                {g.who} <span>{g.minutes}</span>
              </li>
            ))}
          </ul>
          <ul>
            {ga.map((g) => (
              <li key={g.key}>
                {g.who} <span>{g.minutes}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {m.pens && (m.pens.h.length > 0 || m.pens.a.length > 0) && <PenaltyStrip pens={m.pens} home={H?.kit ?? null} away={A?.kit ?? null} />}
    </section>
  );
}
