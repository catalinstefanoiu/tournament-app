// Which Firebase project the site talks to. The web config is not a secret: it only names the
// project, and the security rules (firestore.rules) decide who may read and write.

import type { FirebaseOptions } from 'firebase/app';

/** From Firebase console → Project settings → Your apps → Web app. null = no project yet (demo data only). */
const PROJECT: FirebaseOptions | null = {
  apiKey: 'AIzaSyB2_nRPUpoMPSNDrqlW5LAuRHnyqx8UoTk',
  authDomain: 'turneu-cornu.firebaseapp.com',
  projectId: 'turneu-cornu',
  storageBucket: 'turneu-cornu.firebasestorage.app',
  messagingSenderId: '854838762460',
  appId: '1:854838762460:web:78308099dbe5e3c65d8d19',
};

/** `npm run dev:emu`: talk to the local Firebase emulators instead of the real project. */
export const EMULATORS = import.meta.env.VITE_EMULATORS === '1';

export const firebaseConfig: FirebaseOptions | null = EMULATORS
  ? { projectId: 'demo-turneu', apiKey: 'demo-key', authDomain: 'demo-turneu.firebaseapp.com', appId: 'demo-app' }
  : PROJECT;

/** Id of the tournament document the setup button creates. */
export const FIRST_TOURNAMENT_ID = 'cornu-2026';
