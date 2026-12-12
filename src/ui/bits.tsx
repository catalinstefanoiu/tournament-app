// Small shared pieces: rising titles, segmented control, animated score, stopwatch.

import { useId, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_BACK, EASE_EXPO, rise } from '../lib/motion';

type Line = string | { text: string; className?: string };

/** A title whose words rise out of their own masks, one after another (as in the video). */
export function RisingTitle({ lines, className, delay = 0, as: Tag = 'h1' }: { lines: Line[]; className?: string; delay?: number; as?: 'h1' | 'h2' }) {
  let i = 0;
  return (
    <Tag className={`title ${className ?? ''}`}>
      {lines.map((l, li) => {
        const { text, className: lc } = typeof l === 'string' ? { text: l, className: undefined } : l;
        return (
          <span key={li} className={`title-line ${lc ?? ''}`}>
            {text.split(' ').map((w, wi) => (
              <span key={wi}>
                {wi > 0 && ' '}
                <span className="m">
                  <motion.span className="w" initial={{ y: '110%' }} animate={{ y: '0%' }} transition={rise(i++, delay)}>
                    {w}
                  </motion.span>
                </span>
              </span>
            ))}
          </span>
        );
      })}
    </Tag>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  const id = useId();
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} className={`seg-btn ${on ? 'on' : ''}`} onClick={() => onChange(o.value)}>
            {on && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ duration: 0.35, ease: EASE_EXPO }} />}
            <span className="seg-txt">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A score digit that drops in when it changes. */
export function Score({ value, className }: { value: number; className?: string }) {
  return (
    <span className={`score-num ${className ?? ''}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          style={{ display: 'inline-block' }}
          initial={{ y: '-60%', scale: 1.5, opacity: 0 }}
          animate={{ y: '0%', scale: 1, opacity: 1 }}
          exit={{ y: '50%', opacity: 0 }}
          transition={{ duration: 0.45, ease: EASE_BACK }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The stopwatch from the video: white face, red arc for the time played. */
export function Stopwatch({ sec, total, size = 76 }: { sec: number; total: number; size?: number }) {
  const f = Math.max(0, Math.min(1, sec / total));
  const C = 2 * Math.PI * 38;
  const minute = Math.min(Math.floor(sec / 60) + 1, Math.ceil(total / 60));
  const over = sec >= total;
  return (
    <div className={`watch ${over ? 'over' : ''}`} style={{ width: size, height: size * 1.08 }} role="timer" aria-label={`Minutul ${minute}`}>
      <svg viewBox="0 -8 100 108" width="100%" height="100%" aria-hidden="true">
        <rect x="42" y="-8" width="16" height="9" rx="2" fill="var(--ink)" />
        <circle cx="50" cy="50" r="48" fill="#fff" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--paper-deep)" strokeWidth="9" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="var(--red)" strokeWidth="9" strokeDasharray={`${f * C} ${C}`} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dasharray 1s linear' }} />
      </svg>
      <span className="watch-min num">
        {minute}
        <small>'</small>
      </span>
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="sec-title">{children}</h2>;
}
