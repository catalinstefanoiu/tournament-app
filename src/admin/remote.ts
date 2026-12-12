// Firestore work that only admins do: the private registrations and the list of admins.
// Each source has a demo twin kept in memory, so the admin pages also work on the demo data.

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { RegStatus, Registration, Team, Tournament } from '../domain/types';
import { fbDb } from '../data/firebase';
import { demoInbox } from '../data/demoInbox';
import { explain } from '../data/live';
import { putTeam, removeTeam } from '../data/ops';
import { useStore, type Store } from '../data/store';
import { demoRegistrations } from './demoRegs';

export type RegRow = Registration & { id: string };

export interface RegSource {
  subscribe(t: Tournament, cb: (rows: RegRow[] | null, error: string | null) => void): () => void;
  approve(r: RegRow, team: Team): Promise<void>;
  setStatus(r: RegRow, status: Exclude<RegStatus, 'approved'>): Promise<void>;
  /** Takes an approved team back out of the tournament (before the matches exist). */
  unapprove(r: RegRow): Promise<void>;
  remove(r: RegRow): Promise<void>;
  /** After the tournament: deletes every registration (phone numbers included). */
  removeAll(rows: RegRow[]): Promise<void>;
}

const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : typeof v === 'number' ? v : Date.now());

function liveRegs(): RegSource {
  const db = fbDb();
  const reg = (id: string) => doc(db, 'registrations', id);
  const tour = (id: string) => doc(db, 'tournaments', id);
  return {
    subscribe(t, cb) {
      return onSnapshot(
        query(collection(db, 'registrations'), where('tournament', '==', t.id)),
        (s) => cb(s.docs.map((d) => ({ ...(d.data() as Registration), id: d.id, createdAt: millis(d.data().createdAt) })), null),
        (e) => cb(null, explain(e)),
      );
    },
    async approve(r, team) {
      const b = writeBatch(db);
      b.update(tour(r.tournament), { [`teams.${team.id}`]: team });
      b.update(reg(r.id), { status: 'approved', teamId: team.id, updatedAt: serverTimestamp() });
      await b.commit();
    },
    async setStatus(r, status) {
      await updateDoc(reg(r.id), { status, updatedAt: serverTimestamp() });
    },
    async unapprove(r) {
      const b = writeBatch(db);
      if (r.teamId) b.update(tour(r.tournament), { [`teams.${r.teamId}`]: deleteField() });
      b.update(reg(r.id), { status: 'pending', teamId: null, updatedAt: serverTimestamp() });
      await b.commit();
    },
    async remove(r) {
      await deleteDoc(reg(r.id));
    },
    async removeAll(rows) {
      for (let i = 0; i < rows.length; i += 400) {
        const b = writeBatch(db);
        rows.slice(i, i + 400).forEach((r) => b.delete(reg(r.id)));
        await b.commit();
      }
    },
  };
}

/** Demo registrations survive switching between the admin sections. */
const DEMO_ROWS = new Map<string, RegRow[]>();

function demoRegs(store: Store): RegSource {
  const key = store.scenario ?? 'demo';
  const listeners = new Set<() => void>();
  let rows: RegRow[] = DEMO_ROWS.get(key) ?? demoRegistrations(key, store.snap().t);
  // Entries sent from the demo form in this tab, new ones or edits of ones still pending.
  for (const s of demoInbox(key)) {
    const row: RegRow = { ...s, tournament: store.snap().t.id, status: 'pending', teamId: null };
    const old = rows.find((x) => x.id === s.id);
    if (!old) rows = [...rows, row];
    else if (old.status === 'pending') rows = rows.map((x) => (x.id === s.id ? row : x));
  }
  DEMO_ROWS.set(key, rows);
  const set = (fn: (rows: RegRow[]) => RegRow[]) => {
    rows = fn(rows);
    DEMO_ROWS.set(key, rows);
    listeners.forEach((l) => l());
  };
  const patch = (id: string, p: Partial<RegRow>) => set((rs) => rs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return {
    subscribe(_t, cb) {
      const l = () => cb(rows, null);
      listeners.add(l);
      l();
      return () => listeners.delete(l);
    },
    async approve(r, team) {
      store.update((t) => putTeam(t, team));
      patch(r.id, { status: 'approved', teamId: team.id });
    },
    async setStatus(r, status) {
      patch(r.id, { status });
    },
    async unapprove(r) {
      if (r.teamId) store.update((t) => removeTeam(t, r.teamId!));
      patch(r.id, { status: 'pending', teamId: null });
    },
    async remove(r) {
      set((rs) => rs.filter((x) => x.id !== r.id));
    },
    async removeAll() {
      set(() => []);
    },
  };
}

export function useRegistrations() {
  const store = useStore();
  const t = store.snap().t;
  const src = useMemo(() => (store.source === 'demo' ? demoRegs(store) : liveRegs()), [store]);
  const [rows, setRows] = useState<RegRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(
    () =>
      src.subscribe(t, (r, e) => {
        setRows(r);
        setError(e);
      }),
    [src, t.id], // the tournament id is all the subscription depends on
  );
  return { rows, error, src };
}

// ------------------------------------------------------------------ admins

export interface AdminRow {
  email: string;
  addedBy?: string;
}

export function useAdmins(enabled: boolean) {
  const [rows, setRows] = useState<AdminRow[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      collection(fbDb(), 'admins'),
      (s) => setRows(s.docs.map((d) => ({ email: d.id, addedBy: typeof d.data().addedBy === 'string' ? d.data().addedBy : undefined }))),
      () => setRows([]),
    );
  }, [enabled]);
  return rows;
}

export const addAdmin = (email: string, by: string) => setDoc(doc(fbDb(), 'admins', email.trim().toLowerCase()), { addedBy: by, addedAt: serverTimestamp() });
export const removeAdmin = (email: string) => deleteDoc(doc(fbDb(), 'admins', email));
