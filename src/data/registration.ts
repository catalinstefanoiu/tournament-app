// The captain's side of a registration, on real data. An invisible anonymous account on the phone
// owns registrations/{uid}: the captain can come back from the same phone, see the answer and fix
// the entry while it waits. Only the admins and that account can read it (firestore.rules).

import { signInAnonymously, type AuthError } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, type FirestoreError } from 'firebase/firestore';
import type { RegEntry, Registration } from '../domain/types';
import { fbDb } from './firebase';
import { fbAuth } from './firebaseAuth';

export async function loadMine(): Promise<Registration | null> {
  const auth = fbAuth();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (!u) return null;
  const s = await getDoc(doc(fbDb(), 'registrations', u.uid));
  if (!s.exists()) return null;
  const d = s.data();
  return { ...(d as Registration), createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now() };
}

export async function saveMine(entry: RegEntry, tournament: string, existing: boolean): Promise<void> {
  const auth = fbAuth();
  await auth.authStateReady();
  const u = auth.currentUser ?? (await signInAnonymously(auth)).user;
  const ref = doc(fbDb(), 'registrations', u.uid);
  if (existing) await updateDoc(ref, { ...entry, updatedAt: serverTimestamp() });
  else await setDoc(ref, { ...entry, tournament, status: 'pending', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export function explainSave(e: unknown): string {
  const code = (e as FirestoreError | AuthError | undefined)?.code ?? '';
  if (code === 'permission-denied') return 'Înscrierea n-a trecut: poate s-au închis înscrierile între timp. Reîncarcă pagina și încearcă din nou.';
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') return 'Înscrierea online nu e pornită încă. Anunță organizatorii.';
  if (code === 'unavailable' || code === 'auth/network-request-failed') return 'Nu e conexiune. Verifică internetul și încearcă din nou.';
  return 'Ceva n-a mers. Încearcă din nou.';
}
