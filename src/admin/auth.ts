// Admin sign-in with Google. An account is an admin when its email has a document in /admins
// (the first one is added by hand in the Firebase console, the others from Setări).

import { useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type AuthError } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { fbDb } from '../data/firebase';
import { fbAuth } from '../data/firebaseAuth';
import { setAdminMark } from '../data/adminMark';

export type AdminState = { kind: 'loading' } | { kind: 'out' } | { kind: 'denied'; email: string } | { kind: 'admin'; email: string };

export function useAdminState(): AdminState {
  const [state, setState] = useState<AdminState>({ kind: 'loading' });
  useEffect(() => {
    let alive = true;
    const stop = onAuthStateChanged(fbAuth(), async (u) => {
      // An anonymous account (from the registration form) is not an admin sign-in.
      if (!u || u.isAnonymous || !u.email) {
        setAdminMark(false);
        return alive && setState({ kind: 'out' });
      }
      const email = u.email.toLowerCase();
      if (alive) setState({ kind: 'loading' });
      try {
        const s = await getDoc(doc(fbDb(), 'admins', email));
        setAdminMark(s.exists());
        if (alive) setState(s.exists() ? { kind: 'admin', email } : { kind: 'denied', email });
      } catch {
        if (alive) setState({ kind: 'denied', email });
      }
    });
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return state;
}

/** Opens Google's account picker; falls back to a full-page redirect where pop-ups are blocked. */
export async function signInWithGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(fbAuth(), provider);
  } catch (e) {
    const code = (e as AuthError).code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(fbAuth(), provider);
    throw e;
  }
}

export const signOutAdmin = () => signOut(fbAuth());
