// A screen: one flat colour field, the top bar, a centred column and the futsal penalty area drawn
// at the bottom in the field's deeper shade (as in every scene of the video).

import { useLayoutEffect, type ReactNode } from 'react';
import { TopBar } from './TopBar';

export type Tone = 'red' | 'teal' | 'paper' | 'sun';

const THEME: Record<Tone, string> = { red: '#DD1F2A', teal: '#1797BF', paper: '#FAF6EE', sun: '#FFC629' };

export function useFieldColor(tone: Tone) {
  useLayoutEffect(() => {
    document.body.style.background = THEME[tone];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME[tone]);
  }, [tone]);
}

export function Field({ tone, children, bar = true, className }: { tone: Tone; children: ReactNode; bar?: boolean; className?: string }) {
  useFieldColor(tone);
  return (
    <div className={`field f-${tone} ${className ?? ''}`}>
      {bar && <TopBar />}
      <main className="col">{children}</main>
      <Court />
    </div>
  );
}

export function Court() {
  return (
    <svg className="court" viewBox="0 1300 1080 620" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round">
        <path pathLength={1} d="M0 1880H1080" />
        <path pathLength={1} d="M135 1880A324 324 0 0 1 459 1556H621A324 324 0 0 1 945 1880" />
        <path pathLength={1} d="M459 1880V1920M621 1880V1920" />
      </g>
      <g fill="currentColor">
        <circle cx="540" cy="1556" r="13" />
        <circle cx="540" cy="1340" r="13" />
      </g>
    </svg>
  );
}
