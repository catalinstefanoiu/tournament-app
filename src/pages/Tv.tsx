// TV mode for the screen in the hall (/tv): a 1920×1080 stage scaled to the window. Left, the match
// in progress (or the next one, or the champions); right, panels that take turns every 15 seconds;
// at the bottom, the next matches, the organisers and a QR code to the site. A goal fills the whole
// screen with the scoring team's colours. The screen stays awake and the cursor hides when idle.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { findTieBreak, provisionalSeeds } from '../domain/standings';
import { duelProgress, schemeText } from '../ui/duelText';
import { AnimatePresence, motion } from 'motion/react';
import type { Match, Side, Team } from '../domain/types';
import { KO_STAGES, score, STAGE_LABEL } from '../domain/match';
import { createKnockout } from '../domain/bracket';
import { estimateStarts, hhmm, dayStart } from '../domain/schedule';
import { useView, type View } from '../data/view';
import { useStore } from '../data/store';
import { useNow } from '../lib/useNow';
import { EASE_BACK_STRONG, EASE_EXPO } from '../lib/motion';
import { useFieldColor } from '../ui/Field';
import { Disc } from '../ui/Disc';
import { Score, Stopwatch } from '../ui/bits';
import { goalLines, refLabel } from '../ui/goals';
import { PenaltyStrip } from '../ui/PenaltyStrip';
import { StandingsTable, ScorersList } from '../ui/StandingsTable';
import { Bracket } from '../ui/Bracket';
import { Confetti } from '../ui/Confetti';
import { Cup } from '../ui/icons';
import { Qr, SITE_URL } from '../ui/Qr';
import '../styles/tv.css';

const W = 1920;
const H = 1080;
const ROTATE_MS = 15_000;

export default function Tv() {
  useFieldColor('red');
  const v = useView();
  const scale = useStageScale();
  const idle = useIdle(3000);
  useWakeLock();
  // development only: lets a test score a goal from the console (removed from the built site)
  const store = useStore();
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __tvStore?: unknown }).__tvStore = store;
  }, [store]);

  return (
    <div className={`tv-wrap ${idle ? 'idle' : ''}`}>
      <div className="tv" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        <TopLine v={v} />
        <div className="tv-main">
          <section className="tv-left">
            <Left v={v} />
          </section>
          <section className="tv-right">
            <Panels v={v} />
          </section>
        </div>
        <Foot v={v} />
        <GoalBurst v={v} />
      </div>
      {!idle && <FullscreenButton />}
    </div>
  );
}

// ------------------------------------------------------------------ stage, wake lock, cursor

function useStageScale(): number {
  const [s, setS] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setS(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return s;
}

function useIdle(ms: number): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let tm = window.setTimeout(() => setIdle(true), ms);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(tm);
      tm = window.setTimeout(() => setIdle(true), ms);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      window.clearTimeout(tm);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, [ms]);
  return idle;
}

/** Keeps the screen on; asks again whenever the page comes back into view. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
    const ask = () => {
      if (document.visibilityState !== 'visible' || !nav.wakeLock) return;
      nav.wakeLock
        .request('screen')
        .then((l) => (lock = l))
        .catch(() => undefined);
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => undefined);
    };
  }, []);
}

function FullscreenButton() {
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  return (
    <button
      type="button"
      className="tv-full"
      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}
    >
      {full ? 'Ieși din ecran complet' : 'Ecran complet'}
    </button>
  );
}

// ------------------------------------------------------------------ top line and footer

function TopLine({ v }: { v: View }) {
  const now = useNow(10_000);
  return (
    <header className="tv-top">
      <span className="tv-title">{v.t.name}</span>
      <span className="tv-where">{v.t.venue}</span>
      <span className="tv-clock num">{hhmm(now)}</span>
    </header>
  );
}

function Foot({ v }: { v: View }) {
  const now = useNow(30_000);
  const times = useMemo(() => estimateStarts(v.t, now), [v.t, now]);
  // the next two matches that are not on right now
  const next = v.next.slice(0, 2);
  return (
    <footer className="tv-foot">
      <div className="tv-next">
        <span className="tv-lbl">{next.length ? 'Urmează' : v.phase === 'done' ? 'Mulțumim!' : 'Programul'}</span>
        {next.length ? (
          next.map((m) => <NextRow key={m.id} v={v} m={m} when={times.get(m.slot)?.at} />)
        ) : (
          <p className="tv-next-none">{v.phase === 'done' ? 'Ne vedem la anul!' : 'Meciurile apar după tragerea la sorți.'}</p>
        )}
      </div>
      <div className="tv-org">
        <span className="tv-lbl">Organizat și susținut de</span>
        <div className="tv-logos">
          <img src="/logos/tsd-red.webp" alt="TSD Cornu" />
          <img src="/logos/psd-red.webp" alt="PSD" />
        </div>
      </div>
      <div className="tv-qr">
        <Qr size={150} />
        <span>
          <b>Scorurile live pe telefon</b>
          {SITE_URL.replace('https://', '')}
        </span>
      </div>
    </footer>
  );
}

function NextRow({ v, m, when }: { v: View; m: Match; when?: number }) {
  const { home, away } = v.sides(m);
  const A = home ? v.t.teams[home] : undefined;
  const B = away ? v.t.teams[away] : undefined;
  return (
    <div className="tv-next-row">
      <span className="tv-next-time num">{when ? hhmm(when) : ''}</span>
      <Disc kit={A?.kit ?? null} size={40} />
      <b>{A?.name ?? refLabel(m.from?.home)}</b>
      <i>vs</i>
      <b>{B?.name ?? refLabel(m.from?.away)}</b>
      <Disc kit={B?.kit ?? null} size={40} />
    </div>
  );
}

// ------------------------------------------------------------------ left: live, next, before, champions

function Left({ v }: { v: View }) {
  if (v.champion) return <Champion v={v} />;
  const live = v.live[0];
  if (live) return <Live v={v} m={live} />;
  if (v.next[0]) return <Upcoming v={v} m={v.next[0]} />;
  return <Before v={v} />;
}

function stageLine(v: View, m: Match): string {
  const n = v.matches.filter((x) => x.stage === m.stage).findIndex((x) => x.id === m.id) + 1;
  return KO_STAGES.includes(m.stage) && m.stage !== 'f' ? `${STAGE_LABEL[m.stage]} · ${n}` : m.stage === 'f' ? 'Finala' : `${STAGE_LABEL[m.stage]} · meciul ${n}`;
}

function TeamBig({ team, from, size = 220 }: { team?: Team; from?: string; size?: number }) {
  return (
    <div className="tv-team">
      <Disc kit={team?.kit ?? null} size={size} />
      <span className="tv-team-name">{team?.name ?? refLabel(from)}</span>
    </div>
  );
}

function Live({ v, m }: { v: View; m: Match }) {
  const now = useNow(1000);
  const { home, away } = v.sides(m);
  const A = home ? v.t.teams[home] : undefined;
  const B = away ? v.t.teams[away] : undefined;
  const [h, a] = score(m);
  const sec = m.startedAt ? (now - m.startedAt) / 1000 : 0;
  const gh = goalLines(v.t, m, 'h', home);
  const ga = goalLines(v.t, m, 'a', away);
  const pens = m.pens && (m.pens.h.length > 0 || m.pens.a.length > 0);
  return (
    <div className="tv-live">
      <div className="tv-live-top">
        <span className="chip-live tv-chip">
          <i />
          Live
        </span>
        <span className="tv-stage">{stageLine(v, m)}</span>
      </div>
      <div className="tv-live-row">
        <TeamBig team={A} from={m.from?.home} />
        <div className="tv-live-mid">
          <div className="tv-score num">
            <Score value={h} />
            <span className="tv-dash">-</span>
            <Score value={a} />
          </div>
          <Stopwatch sec={sec} total={v.t.matchMin * 60} size={130} />
        </div>
        <TeamBig team={B} from={m.from?.away} />
      </div>
      {(gh.length > 0 || ga.length > 0) && (
        <div className="tv-goals">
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
      {pens && (
        <div className="tv-pens">
          <PenaltyStrip pens={m.pens!} home={A?.kit ?? null} away={B?.kit ?? null} />
        </div>
      )}
    </div>
  );
}

function Upcoming({ v, m }: { v: View; m: Match }) {
  const now = useNow(30_000);
  const at = useMemo(() => estimateStarts(v.t, now), [v.t, now]).get(m.slot)?.at;
  const { home, away } = v.sides(m);
  return (
    <div className="tv-up">
      <span className="tv-kicker">Urmează · {stageLine(v, m)}</span>
      <div className="tv-live-row">
        <TeamBig team={home ? v.t.teams[home] : undefined} from={m.from?.home} size={200} />
        <div className="tv-live-mid">
          <span className="tv-vs">vs</span>
          {at && <span className="tv-at num">{hhmm(at)}</span>}
        </div>
        <TeamBig team={away ? v.t.teams[away] : undefined} from={m.from?.away} size={200} />
      </div>
      {m.note && <p className="tv-note">{m.note}</p>}
    </div>
  );
}

function Before({ v }: { v: View }) {
  const now = useNow(1000);
  const left = Math.max(0, dayStart(v.t) - now);
  const d = Math.floor(left / 86_400_000);
  const hh = Math.floor((left % 86_400_000) / 3_600_000);
  const mm = Math.floor((left % 3_600_000) / 60_000);
  const ss = Math.floor((left % 60_000) / 1000);
  return (
    <div className="tv-before">
      <h1 className="tv-big-title">
        Turneu caritabil
        <br />
        de fotbal în sală
      </h1>
      {left > 0 && (
        <div className="tv-count num">
          {d > 0 && <Unit n={d} l="zile" />}
          <Unit n={hh} l="ore" />
          <Unit n={mm} l="min" />
          {d === 0 && <Unit n={ss} l="sec" />}
        </div>
      )}
      <div className="tv-discs">
        {v.teams.map((t) => (
          <Disc key={t.id} kit={t.kit} size={84} label={t.name} />
        ))}
      </div>
      <p className="tv-cause">Jucăm pentru o cauză: fondurile strânse ajută familiile care au nevoie de sprijin de sărbători.</p>
    </div>
  );
}

const Unit = ({ n, l }: { n: number; l: string }) => (
  <span className="tv-unit">
    <b>{String(n).padStart(2, '0')}</b>
    <small>{l}</small>
  </span>
);

function Champion({ v }: { v: View }) {
  const team = v.t.teams[v.champion!];
  const f = v.t.matches.f;
  const sides = f ? v.sides(f) : { home: null, away: null };
  const [h, a] = f ? score(f) : [0, 0];
  return (
    <div className="tv-champ">
      <span className="tv-kicker">Campionii</span>
      <span className="tv-cup">
        <Cup fill="var(--sun)" />
      </span>
      <Disc kit={team.kit} size={240} />
      <h1 className="tv-champ-name">{team.name}</h1>
      {f && (
        <p className="tv-champ-final">
          Finala: {v.t.teams[sides.home ?? '']?.name} {h}-{a} {v.t.teams[sides.away ?? '']?.name}
          {f.pens && (f.pens.h.length || f.pens.a.length || f.pens.winner) ? ', după penalty-uri' : ''}
        </p>
      )}
      <Confetti delay={0.4} />
    </div>
  );
}

// ------------------------------------------------------------------ right: rotating panels

type PanelId = 'standings' | 'scorers' | 'bracket' | 'teams' | 'duels';

function Panels({ v }: { v: View }) {
  const duels = v.standings.decisions.some((d) => d.method === 'pens');
  const list: PanelId[] = useMemo(() => {
    // a tie across the quarterfinal line: the duels come first, next to the standings
    if (duels) return ['duels', 'standings'];
    if (v.phase === 'before') return v.matches.length ? ['standings', 'bracket'] : ['teams'];
    if (v.phase === 'groups') return v.scorers.length ? ['standings', 'scorers', 'bracket'] : ['standings', 'bracket'];
    return v.scorers.length ? ['bracket', 'scorers', 'standings'] : ['bracket', 'standings'];
  }, [duels, v.phase, v.matches.length, v.scorers.length]);
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((x) => x + 1), ROTATE_MS);
    return () => window.clearInterval(id);
  }, []);
  const id = list[i % list.length];
  return (
    <div className="tv-panels">
      <div className="tv-dots" aria-hidden="true">
        {list.map((p, k) => (
          <i key={p} className={k === i % list.length ? 'on' : ''} />
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={id} className="tv-panel" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -60, opacity: 0 }} transition={{ duration: 0.5, ease: EASE_EXPO }}>
          <Panel id={id} v={v} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Panel({ id, v }: { id: PanelId; v: View }): ReactNode {
  if (id === 'standings')
    return (
      <>
        <h2 className="tv-h">Clasament</h2>
        <Fit max={1.3}>
          <StandingsTable />
        </Fit>
      </>
    );
  if (id === 'scorers')
    return (
      <>
        <h2 className="tv-h">Golgheteri</h2>
        <Fit max={1.35}>
          <ScorersList rows={v.scorers.slice(0, 8)} />
        </Fit>
      </>
    );
  if (id === 'duels') {
    const name = (x: string) => v.t.teams[x]?.name ?? x;
    return (
      <>
        <h2 className="tv-h">Dueluri de penalty-uri</h2>
        {v.standings.decisions
          .filter((d) => d.method === 'pens')
          .map((d) => {
            const lines = duelProgress(findTieBreak(Object.values(v.t.tieBreaks), d.teams, 'pens'), name);
            return (
              <div key={d.teams.join()} className="tv-duels">
                <div className="tv-duel-teams">
                  {d.teams.map((x) => (
                    <span key={x}>
                      <Disc kit={v.t.teams[x]?.kit ?? null} size={56} />
                      {name(x)}
                    </span>
                  ))}
                </div>
                <p>
                  Egalitate perfectă pentru {d.spots === 1 ? 'ultimul loc' : `ultimele ${d.spots} locuri`} din sferturi. {schemeText(d.teams.length, d.spots)}
                </p>
                {lines.length > 0 ? (
                  <ul>
                    {lines.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="tv-duel-wait">Urmează tragerea la sorți a perechilor.</p>
                )}
              </div>
            );
          })}
      </>
    );
  }
  if (id === 'teams')
    return (
      <>
        <h2 className="tv-h">{v.teams.length} echipe</h2>
        <ul className="tv-teams">
          {v.teams.map((t) => (
            <li key={t.id}>
              <Disc kit={t.kit} size={48} />
              {t.name}
            </li>
          ))}
        </ul>
      </>
    );
  return <BracketPanel v={v} />;
}

function BracketPanel({ v }: { v: View }) {
  const real = v.matches.filter((m) => KO_STAGES.includes(m.stage));
  const provisional = real.length === 0;
  const ko = useMemo(() => {
    const list = provisional ? createKnockout(provisionalSeeds(v.standings, v.t.qualifiers), v.t.qualifiers, 0) : real;
    return Object.fromEntries(list.map((m) => [m.id, m])) as Record<string, Match>;
  }, [provisional, real, v.standings, v.t.qualifiers]);
  return (
    <>
      <h2 className="tv-h">{provisional ? 'Tabloul de acum' : 'Eliminatorii'}</h2>
      <Fit max={1.15}>
        <Bracket ko={ko} provisional={provisional} />
      </Fit>
    </>
  );
}

/** Scales its content (built for a phone column) to fill the panel without overflowing it. */
function Fit({ max, children }: { max: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1);
  useLayoutEffect(() => {
    const b = box.current;
    const c = inner.current;
    if (!b || !c) return;
    const fit = () => {
      const natural = c.offsetHeight;
      if (!natural) return;
      // the rows' height hardly depends on the width, so one measurement is enough; keep the
      // layout width at 420px or more so names still fit
      const next = Math.min(max, b.clientHeight / natural, b.clientWidth / 420);
      setZ((old) => (Math.abs(next - old) < 0.01 ? old : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    ro.observe(c);
    return () => ro.disconnect();
  }, [max]);
  return (
    <div ref={box} className="tv-fit">
      <div ref={inner} className="tv-fit-in" style={{ width: `${100 / z}%`, transform: `scale(${z})` }}>
        {children}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ GOL! over the whole screen

interface Burst {
  key: string;
  match: string;
  side: Side;
  team?: Team;
  score: string;
}

/** The latest scorer of that side; often picked a few seconds after the goal, so read it live. */
function lastScorer(v: View, b: Burst): string {
  const m = v.t.matches[b.match];
  const last = m?.goals.filter((g) => g.side === b.side).sort((x, y) => x.sec - y.sec).at(-1);
  if (!last) return '';
  if (last.own) return 'Autogol';
  return last.player ? (b.team?.players.find((pl) => pl.id === last.player)?.name ?? '') : '';
}

function GoalBurst({ v }: { v: View }) {
  const seen = useRef<Map<string, [number, number]> | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => {
    const prev = seen.current;
    const next = new Map<string, [number, number]>();
    let found: Burst | null = null;
    for (const m of v.matches) {
      const [h, a] = score(m);
      next.set(m.id, [h, a]);
      const p = prev?.get(m.id);
      if (!p || m.status !== 'live') continue;
      const side: Side | null = h > p[0] ? 'h' : a > p[1] ? 'a' : null;
      if (!side) continue;
      const sides = v.sides(m);
      const teamId = side === 'h' ? sides.home : sides.away;
      const team = teamId ? v.t.teams[teamId] : undefined;
      found = { key: `${m.id}-${h}-${a}`, match: m.id, side, team, score: `${h}-${a}` };
    }
    seen.current = next;
    if (found) setBurst(found);
  }, [v]);

  const key = burst?.key;
  useEffect(() => {
    if (!key) return;
    const tm = window.setTimeout(() => setBurst(null), 5000);
    return () => window.clearTimeout(tm);
  }, [key]);
  const who = burst ? lastScorer(v, burst) : '';

  const kit = burst?.team?.kit;
  return (
    <AnimatePresence>
      {burst && (
        <motion.div
          key={burst.key}
          className="tv-burst"
          style={{ '--ka': kit?.a ?? 'var(--sun)', '--kb': kit?.b ?? 'var(--red)' } as CSSProperties}
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          exit={{ clipPath: 'inset(0 0 0 100%)' }}
          transition={{ duration: 0.55, ease: EASE_EXPO }}
        >
          <motion.span className="tv-burst-gol" initial={{ scale: 0.3, rotate: -8 }} animate={{ scale: 1, rotate: -4 }} transition={{ delay: 0.25, duration: 0.6, ease: EASE_BACK_STRONG }}>
            Gol!
          </motion.span>
          <div className="tv-burst-team">
            {burst.team && <Disc kit={burst.team.kit} size={120} />}
            <span>{burst.team?.name}</span>
          </div>
          {who && <span className="tv-burst-who">{who}</span>}
          <span className="tv-burst-score num">{burst.score}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
