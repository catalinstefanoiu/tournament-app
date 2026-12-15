// The app's clock. Normally the real time; while the self-playing simulation runs (?demo=simulare)
// it is a faster virtual clock, so every timer, minute and schedule on screen follows the simulation.

type Warp = { at: (real: number) => number; speed: number };

let warp: Warp | null = null;

export function setWarp(w: Warp | null): void {
  warp = w;
}

/** Current time in milliseconds: real, or the simulation's. */
export function now(): number {
  return warp ? warp.at(Date.now()) : Date.now();
}

/** How many times faster than real time the clock runs (1 normally). */
export function speed(): number {
  return warp ? warp.speed : 1;
}
