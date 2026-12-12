// The real-data driver behind the store: listens to config/site (which tournament is active) and to
// that tournament's document, and turns each admin change into the smallest Firestore update.
// While the page is hidden for a minute (phone locked, another app) it stops listening, so a
// forgotten tab does not use up the free daily reads; it catches up when it is shown again.

import { deleteField, doc, onSnapshot, updateDoc, writeBatch, type FirestoreError, type Unsubscribe } from 'firebase/firestore';
import type { Tournament } from '../domain/types';
import { fbDb } from './firebase';
import { normalizeTournament } from './normalize';
import { DELETE, diffTournament } from './patch';
import type { Snap } from './store';

const PAUSE_AFTER_MS = 60_000;
/** First visit with no connection: after this long, say so instead of loading forever. */
const OFFLINE_AFTER_MS = 12_000;

export function explain(e: unknown): string {
  const code = (e as FirestoreError | undefined)?.code;
  if (code === 'permission-denied') return 'Nu ai drept să faci asta. Intră cu contul de organizator.';
  if (code === 'unavailable') return 'Nu e conexiune. Modificările se trimit singure când revine semnalul.';
  return 'Ceva n-a mers. Reîncearcă.';
}

export interface Driver {
  write(prev: Tournament, next: Tournament): void;
  stop(): void;
}

export function startLive(set: (p: Partial<Snap>) => void): Driver {
  const db = fbDb();
  let activeId: string | null = null;
  let listening: string | null = null;
  let stopCfg: Unsubscribe | null = null;
  let stopT: Unsubscribe | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let answered = false; // the server (or the phone's cache) has said something definite
  const settle = (p: Partial<Snap>) => {
    answered = true;
    set(p);
  };
  const offline = setTimeout(() => {
    if (!answered) set({ status: 'error', error: explain({ code: 'unavailable' }) });
  }, OFFLINE_AFTER_MS);

  const fail = (e: FirestoreError) => set({ status: 'error', error: explain(e) });

  const listenTournament = (id: string) => {
    stopT?.();
    listening = id;
    stopT = onSnapshot(
      doc(db, 'tournaments', id),
      { includeMetadataChanges: true },
      (s) => {
        // Not in the phone's cache and no answer from the server yet: keep waiting.
        if (!s.exists()) return s.metadata.fromCache ? undefined : settle({ status: 'missing' });
        settle({ t: normalizeTournament(s.data(), id), status: 'ready', pending: s.metadata.hasPendingWrites, error: null });
      },
      fail,
    );
  };

  const start = () => {
    if (stopCfg) return;
    stopCfg = onSnapshot(
      doc(db, 'config', 'site'),
      // metadata changes too: the server confirming "no such document" changes only fromCache
      { includeMetadataChanges: true },
      (s) => {
        const id = s.exists() ? s.data().active : null;
        if (typeof id !== 'string' || !id) {
          if (s.metadata.fromCache) return; // offline, nothing saved yet: wait for the server
          activeId = null;
          stopT?.();
          stopT = null;
          listening = null;
          return settle({ status: 'missing' });
        }
        activeId = id;
        if (listening !== id) listenTournament(id);
      },
      fail,
    );
  };

  const pause = () => {
    stopCfg?.();
    stopT?.();
    stopCfg = stopT = null;
    listening = null;
  };

  const onVisibility = () => {
    clearTimeout(timer);
    if (document.hidden) timer = setTimeout(pause, PAUSE_AFTER_MS);
    else start();
  };
  document.addEventListener('visibilitychange', onVisibility);
  start();

  return {
    write(prev, next) {
      if (!activeId) return;
      const patch = diffTournament(prev, next);
      const keys = Object.keys(patch);
      if (!keys.length) return;
      const data = Object.fromEntries(keys.map((k) => [k, patch[k] === DELETE ? deleteField() : patch[k]]));
      // Not awaited: offline, the write waits in the local cache and the screens already show it.
      updateDoc(doc(db, 'tournaments', activeId), data).catch((e) => set({ error: explain(e) }));
    },
    stop() {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(timer);
      clearTimeout(offline);
      pause();
    },
  };
}

/** First run: the admin creates the tournament document and makes it the active one. */
export async function createTournament(t: Tournament): Promise<void> {
  const db = fbDb();
  const { id, ...data } = t;
  const batch = writeBatch(db);
  batch.set(doc(db, 'tournaments', id), data);
  batch.set(doc(db, 'config', 'site'), { active: id });
  await batch.commit();
}
