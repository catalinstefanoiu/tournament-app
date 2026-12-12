// Is the person on this phone signed in as an organizer? Loaded only when a page asks for demo
// data on the real site, so visitors never download the sign-in code.

import { doc, getDoc } from 'firebase/firestore';
import { fbDb } from './firebase';
import { fbAuth } from './firebaseAuth';

export async function isSignedInAdmin(): Promise<boolean> {
  const auth = fbAuth();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (!u || u.isAnonymous || !u.email) return false;
  try {
    return (await getDoc(doc(fbDb(), 'admins', u.email.toLowerCase()))).exists();
  } catch {
    return false;
  }
}
