// The confetti burst from the end of the video: seeded, so it looks the same every time.

import { useMemo, type CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';
import { seeded } from '../domain/rng';

const COLORS = ['#FFC629', '#FFFFFF', '#1797BF', '#18191E', '#DD1F2A'];

export function Confetti({ count = 56, seed = 23, delay = 0 }: { count?: number; seed?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const pieces = useMemo(() => {
    const rnd = seeded(seed);
    return Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4;
      const v = 150 + rnd() * 250;
      return {
        '--w': `${8 + Math.round(rnd() * 7)}px`,
        '--h': `${13 + Math.round(rnd() * 9)}px`,
        '--c': COLORS[i % COLORS.length],
        '--dx': `${Math.round(Math.cos(a) * v)}px`,
        '--dy': `${Math.round(Math.sin(a) * v)}px`,
        '--dx2': `${Math.round(Math.cos(a) * v * 1.25)}px`,
        '--dy2': `${Math.round(Math.sin(a) * v + 220 + rnd() * 260)}px`,
        '--r1': `${Math.round((rnd() - 0.5) * 450)}deg`,
        '--r2': `${Math.round((rnd() - 0.5) * 900)}deg`,
        '--dl': `${delay + rnd() * 0.12}s`,
      } as CSSProperties;
    });
  }, [count, seed, delay]);
  if (reduce) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}
