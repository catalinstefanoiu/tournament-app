// Where the tournament comes from.
// - Real data: Firestore (live.ts, loaded on demand), once the Firebase project is configured.
// - Demo data: kept in memory and mirrored between tabs (BroadcastChannel), picked with ?demo=…;
//   also the default while there is no Firebase project yet. On the real site ?demo works only for
//   a signed-in organizer; everyone else keeps seeing the real data.
// Both expose the same small interface, so the screens never know which one they are on.

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Tournament } from '../domain/types';
import { buildDemo, isScenario, type Scenario } from './demo';
import { EMPTY } from './normalize';
import { firebaseConfig } from './firebaseConfig';
import { useSearchParam } from '../lib/router';
import type { Driver } from './live';
import { SIM_SPEED, simAt, simKey, simTime } from './sim';
import { setWarp } from '../lib/clock';
import { ADMIN_MARK_EVENT, hasAdminMark } from './adminMark';

export type Status = 'loading' | 'ready' | 'missing' | 'error';

export interface Snap {
  t: Tournament;
  status: Status;
  /** Changes made on this phone that the server has not confirmed yet (on their way, or offline). */
  pending: boolean;
  /** Last problem to show the admin, in Romanian. */
  error: string | null;
}

export interface Store {
  source: 'demo' | 'live';
  scenario: Scenario | null;
  snap(): Snap;
  update(fn: (t: Tournament) => Tournament): void;
  subscribe(l: () => void): () => void;
  /** Runs while mounted: opens the tab mirror (demo) or the Firestore listeners (live). */
  connect(): () => void;
  clearError(): void;
}

function core(initial: Snap) {
  let snap = initial;
  const listeners = new Set<() => void>();
  return {
    snap: () => snap,
    set(p: Partial<Snap>) {
      snap = { ...snap, ...p };
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

function demoStore(scenario: Exclude<Scenario, 'simulare'>): Store {
  const c = core({ t: buildDemo(scenario), status: 'ready', pending: false, error: null });
  let channel: BroadcastChannel | null = null;
  return {
    source: 'demo',
    scenario,
    snap: c.snap,
    subscribe: c.subscribe,
    clearError: () => c.set({ error: null }),
    update(fn) {
      const t = fn(c.snap().t);
      if (t === c.snap().t) return;
      c.set({ t });
      channel?.postMessage(t);
    },
    connect() {
      if (typeof BroadcastChannel === 'undefined') return () => {};
      const ch = new BroadcastChannel(`turneu-demo-${scenario}`);
      ch.onmessage = (e: MessageEvent<Tournament>) => c.set({ t: e.data });
      channel = ch;
      return () => {
        ch.close();
        if (channel === ch) channel = null;
      };
    },
  };
}

/** The self-playing simulation: read-only, recomputed from the clock a few times a second. */
function simStore(): Store {
  const warp = { at: simTime, speed: SIM_SPEED };
  setWarp(warp);
  const c = core({ t: simAt(simTime(Date.now())), status: 'ready', pending: false, error: null });
  let key = simKey(c.snap().t);
  return {
    source: 'demo',
    scenario: 'simulare',
    snap: c.snap,
    subscribe: c.subscribe,
    clearError: () => c.set({ error: null }),
    update() {},
    connect() {
      setWarp(warp);
      const id = window.setInterval(() => {
        const t = simAt(simTime(Date.now()));
        const k = simKey(t);
        if (k === key) return;
        key = k;
        c.set({ t });
      }, 250);
      // The warp stays while this store is the current one: child effects (useNow) may run before
      // this one re-connects. The provider turns it off when another store takes over.
      return () => window.clearInterval(id);
    },
  };
}

function liveStore(): Store {
  const c = core({ t: EMPTY, status: 'loading', pending: false, error: null });
  let driver: Driver | null = null;
  return {
    source: 'live',
    scenario: null,
    snap: c.snap,
    subscribe: c.subscribe,
    clearError: () => c.set({ error: null }),
    update(fn) {
      const prev = c.snap().t;
      if (!driver || c.snap().status !== 'ready') return;
      const next = fn(prev);
      if (next === prev) return;
      c.set({ t: next, pending: true });
      driver.write(prev, next);
    },
    connect() {
      let closed = false;
      import('./live')
        .then(({ startLive }) => {
          if (!closed) driver = startLive(c.set);
        })
        .catch(() => c.set({ status: 'error', error: 'Nu s-a putut încărca. Verifică internetul și reîncarcă pagina.' }));
      return () => {
        closed = true;
        driver?.stop();
        driver = null;
      };
    },
  };
}

const Ctx = createContext<Store | null>(null);

export function TournamentProvider({ children }: { children: ReactNode }) {
  const param = useSearchParam('demo');
  const wanted = isScenario(param) ? param : null;
  // While developing, or with no Firebase project, demo data is open to anyone.
  const open = import.meta.env.DEV || !firebaseConfig;
  const [adminOk, setAdminOk] = useState(false);
  // Signing in or out on the organizers' page changes the mark: check again, no reload needed.
  const [markTick, setMarkTick] = useState(0);
  useEffect(() => {
    const on = () => {
      setAdminOk(false);
      setMarkTick((n) => n + 1);
    };
    window.addEventListener(ADMIN_MARK_EVENT, on);
    return () => window.removeEventListener(ADMIN_MARK_EVENT, on);
  }, []);
  useEffect(() => {
    // Check only when it matters: demo asked for, or an organizer signed in on this phone before.
    if ((!wanted && !hasAdminMark()) || wanted === 'simulare' || open || adminOk) return;
    let alive = true;
    import('./adminCheck')
      .then((m) => m.isSignedInAdmin())
      .then((ok) => alive && setAdminOk(ok))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [wanted, open, adminOk, markTick]);
  // The simulation is open to anyone: it is clearly marked and never touches the real data.
  const scenario: Scenario | null = wanted && (open || adminOk || wanted === 'simulare') ? wanted : firebaseConfig ? null : 'etapa1';
  const store = useMemo(() => {
    if (scenario === 'simulare') return simStore();
    setWarp(null);
    return scenario ? demoStore(scenario) : liveStore();
  }, [scenario]);
  useEffect(() => store.connect(), [store]);
  return (
    <DemoOk.Provider value={open || adminOk}>
      <Ctx.Provider value={store}>{children}</Ctx.Provider>
    </DemoOk.Provider>
  );
}

const DemoOk = createContext(false);

/** May this person switch to demo data? Organizers on the real site; anyone while developing. */
export function useDemoAllowed(): boolean {
  return useContext(DemoOk);
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('TournamentProvider missing');
  return s;
}

export function useSnap(): Snap {
  const s = useStore();
  return useSyncExternalStore(s.subscribe, s.snap);
}

export function useTournament(): Tournament {
  return useSnap().t;
}
