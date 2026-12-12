// Penalties kick by kick, as in the video: ✓ in a sun circle, ✗ in white; the divider marks where
// the 3 regular kicks end and "obligatea" (sudden death) begins.

import { Fragment } from 'react';
import { motion } from 'motion/react';
import type { Kit, Pens } from '../domain/types';
import { penState, REGULAR_KICKS } from '../domain/penalties';
import { EASE_BACK_STRONG } from '../lib/motion';
import { Disc } from './Disc';
import { Check, Cross } from './icons';

export function PenaltyStrip({ pens, home, away }: { pens: Pens; home: Kit | null; away: Kit | null }) {
  const st = penState(pens);
  const n = Math.max(REGULAR_KICKS, pens.h.length, pens.a.length);
  const row = (kicks: boolean[], kit: Kit | null, label: string) => (
    <div className="pk-row" aria-label={`${label}: ${kicks.filter(Boolean).length} din ${kicks.length}`}>
      <Disc kit={kit} size={28} />
      {Array.from({ length: n }, (_, i) => (
        <Fragment key={i}>
          {i === REGULAR_KICKS && <span className="pk-div" />}
          {kicks[i] === undefined ? (
            <span className="pk empty" />
          ) : (
            <motion.span className={`pk ${kicks[i] ? 'ok' : 'miss'}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.3, ease: EASE_BACK_STRONG }}>
              {kicks[i] ? <Check color="var(--ink)" /> : <Cross color="var(--red)" w={15} />}
            </motion.span>
          )}
        </Fragment>
      ))}
    </div>
  );
  return (
    <div className="pk-box">
      <div className="pk-head">
        <span>Penalty-uri</span>
        <b className="num">
          {st.h}-{st.a}
        </b>
      </div>
      <div className="pk-grid">
        <div className="pk-cols" style={{ ['--n' as string]: n }}>
          <span>Câte 3</span>
          {n > REGULAR_KICKS && <span className="pk-ob">Obligatea</span>}
        </div>
        {row(pens.h, home, 'Gazde')}
        {row(pens.a, away, 'Oaspeți')}
      </div>
    </div>
  );
}
