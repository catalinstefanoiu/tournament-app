// The team disc from the video: white ring, the kit pattern inside, a flat shadow.

import type { CSSProperties } from 'react';
import { motion } from 'motion/react';
import type { Kit } from '../domain/types';
import { kitBackground } from '../domain/kits';
import { useTournament } from '../data/store';
import { Link } from '../lib/router';
import { pop as popT } from '../lib/motion';

interface DiscProps {
  kit: Kit | null;
  size?: number;
  /** Pop in on mount (index for the stagger). */
  pop?: number | boolean;
  delay?: number;
  /** Winner ring in sun yellow. */
  win?: boolean;
  dim?: boolean;
  label?: string;
  className?: string;
}

const ringFor = (d: number) => (d >= 140 ? 10 : d >= 100 ? 8 : d >= 64 ? 6 : d >= 40 ? 4 : 3);

export function Disc({ kit, size = 40, pop, delay = 0, win, dim, label, className }: DiscProps) {
  const style = { '--d': `${size}px`, '--rw': `${ringFor(size)}px` } as CSSProperties;
  const cls = ['disc', !kit && 'tbd', win && 'win', dim && 'dim', className].filter(Boolean).join(' ');
  const inner = kit ? <i style={{ background: kitBackground(kit) }} /> : <i>?</i>;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  if (pop === undefined || pop === false)
    return (
      <span className={cls} style={style} {...a11y}>
        {inner}
      </span>
    );
  return (
    <motion.span className={cls} style={style} {...a11y} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={popT(typeof pop === 'number' ? pop : 0, delay)}>
      {inner}
    </motion.span>
  );
}

/** A team's disc by id; null id = not decided yet. */
export function TeamDisc({ id, link = false, ...rest }: Omit<DiscProps, 'kit'> & { id: string | null; link?: boolean }) {
  const t = useTournament();
  const team = id ? t.teams[id] : undefined;
  const disc = <Disc kit={team?.kit ?? null} label={team?.name} {...rest} />;
  return link && team ? (
    <Link to={`/echipa/${team.id}`} className="disc-link" aria-label={team.name}>
      {disc}
    </Link>
  ) : (
    disc
  );
}
