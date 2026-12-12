// Firebase app and Firestore, created once. Only loaded when the site runs on real data, so the demo
// bundle never carries them. Auth lives in firebaseAuth.ts: visitors who only watch never load it.

import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore';
import { EMULATORS, firebaseConfig } from './firebaseConfig';

let app: FirebaseApp | undefined;
let db: Firestore | undefined;

export function fbApp(): FirebaseApp {
  if (!firebaseConfig) throw new Error('Firebase is not configured');
  return (app ??= initializeApp(firebaseConfig));
}

export function fbDb(): Firestore {
  if (!db) {
    db = initializeFirestore(fbApp(), {
      // Kept on the phone: the last scores show at once on the next visit and survive a weak signal
      // in the sports hall. Several open tabs share it.
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    });
    if (EMULATORS) connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return db;
}
