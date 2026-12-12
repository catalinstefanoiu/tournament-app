import type { Kit, KitPattern } from './types';
import type { Rng } from './rng';

/** Team palette from the promo video (turneu-v2/tools/gen.mjs, constant K). */
export const PALETTE = [
  '#FFC629', // sun
  '#22232B', // ink
  '#FFFFFF', // white
  '#E4252F', // red
  '#1797BF', // teal
  '#1FAE69', // green
  '#FF7F27', // orange
  '#7B4BE0', // violet
  '#6CCBF4', // sky
  '#FF6FA8', // pink
  '#A6D63E', // lime
  '#8E1B2C', // maroon
] as const;

export const PATTERNS: readonly KitPattern[] = ['solid', 'halves', 'hoop', 'stripes', 'sash', 'cross', 'quarters'];

export const PATTERN_LABEL: Record<KitPattern, string> = {
  solid: 'Plin',
  halves: 'Jumătăți',
  hoop: 'Bandă',
  stripes: 'Dungi',
  sash: 'Diagonală',
  cross: 'Cruce',
  quarters: 'Sferturi',
};

const [sun, ink, white, red, teal, green, orange, violet, sky, pink, lime, maroon] = PALETTE;

/** The 12 kits from the promo video, in order A–L. */
export const DEFAULT_KITS: readonly Kit[] = [
  { pattern: 'halves', a: sun, b: ink },
  { pattern: 'hoop', a: green, b: white },
  { pattern: 'sash', a: red, b: white },
  { pattern: 'halves', a: sky, b: white },
  { pattern: 'stripes', a: orange, b: ink },
  { pattern: 'cross', a: teal, b: white },
  { pattern: 'hoop', a: pink, b: ink },
  { pattern: 'halves', a: green, b: sun },
  { pattern: 'sash', a: violet, b: sun },
  { pattern: 'halves', a: maroon, b: sky },
  { pattern: 'hoop', a: ink, b: sun },
  { pattern: 'stripes', a: lime, b: ink },
];

/** CSS background of a team disc: flat colours with hard stops (as in the video). */
export function kitBackground(k: Kit): string {
  const { a, b } = k;
  switch (k.pattern) {
    case 'solid':
      return a;
    case 'halves':
      return `linear-gradient(90deg, ${a} 0 50%, ${b} 50% 100%)`;
    case 'hoop':
      return `linear-gradient(180deg, ${a} 0 33%, ${b} 33% 67%, ${a} 67% 100%)`;
    case 'stripes':
      return `linear-gradient(90deg, ${a} 0 20%, ${b} 20% 40%, ${a} 40% 60%, ${b} 60% 80%, ${a} 80% 100%)`;
    case 'sash':
      return `linear-gradient(135deg, ${a} 0 35%, ${b} 35% 65%, ${a} 65% 100%)`;
    case 'cross':
      return `linear-gradient(90deg, transparent 0 36%, ${b} 36% 64%, transparent 64% 100%), linear-gradient(180deg, ${a} 0 36%, ${b} 36% 64%, ${a} 64% 100%)`;
    case 'quarters':
      return `conic-gradient(${a} 0 25%, ${b} 0 50%, ${a} 0 75%, ${b} 0)`;
  }
}

const norm = (c: string) => c.trim().toUpperCase();

/** Two discs that look alike (same pattern, same two colours). */
export function sameLook(x: Kit, y: Kit): boolean {
  if (x.pattern !== y.pattern) return false;
  const cx = [norm(x.a), norm(x.b)].sort().join();
  const cy = [norm(y.a), norm(y.b)].sort().join();
  return cx === cy;
}

/** A new disc unlike the used ones: the video's kits first, then random combinations. */
export function nextKit(used: readonly Kit[], rng: Rng = Math.random): Kit {
  const free = DEFAULT_KITS.find((k) => !used.some((u) => sameLook(u, k)));
  if (free) return { ...free };
  for (let i = 0; i < 500; i++) {
    const k = randomKit(rng);
    if (!used.some((u) => sameLook(u, k))) return k;
  }
  return randomKit(rng);
}

export function randomKit(rng: Rng = Math.random): Kit {
  const pattern = PATTERNS[1 + Math.floor(rng() * (PATTERNS.length - 1))];
  const a = PALETTE[Math.floor(rng() * PALETTE.length)];
  let b = a;
  while (b === a) b = PALETTE[Math.floor(rng() * PALETTE.length)];
  return { pattern, a, b };
}
