// Firebase Auth, loaded only by the admin pages and the registration form.

import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { fbApp } from './firebase';
import { EMULATORS } from './firebaseConfig';

let auth: Auth | undefined;

export function fbAuth(): Auth {
  if (!auth) {
    auth = getAuth(fbApp());
    auth.languageCode = 'ro';
    if (EMULATORS) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return auth;
}
