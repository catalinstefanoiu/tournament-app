// Security rules, checked against the Firestore emulator: `npm run test:rules` (needs Java).

import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const T = 'cornu-2026';
const ADMIN = 'org@example.com';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-turneu',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'config/site'), { active: T });
    await setDoc(doc(db, `tournaments/${T}`), { name: 'Turneu', registration: 'open', capacity: 12, teams: {}, matches: {}, tieBreaks: {} });
    await setDoc(doc(db, `admins/${ADMIN}`), { addedBy: 'console' });
  });
});

const visitor = () => env.unauthenticatedContext().firestore();
const admin = () => env.authenticatedContext('admin-uid', { email: ADMIN, email_verified: true }).firestore();
const stranger = () => env.authenticatedContext('google-uid', { email: 'someone@example.com', email_verified: true }).firestore();
const captain = (uid = 'cap1') => env.authenticatedContext(uid).firestore();

const entry = (over: Record<string, unknown> = {}) => ({
  tournament: T,
  team: 'Vulturii',
  captain: 'Andrei Pop',
  phone: '0722123456',
  isLocal: true,
  kit: { pattern: 'halves', a: '#FFC629', b: '#22232B' },
  players: ['Andrei P.', 'Mihai I.', 'Radu S.', 'Cosmin D.', 'Florin M.'],
  consent: true,
  status: 'pending',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...over,
});

describe('tournament', () => {
  it('anyone can read it', async () => {
    await assertSucceeds(getDoc(doc(visitor(), `tournaments/${T}`)));
    await assertSucceeds(getDoc(doc(visitor(), 'config/site')));
  });

  it('visitors, captains and other Google accounts cannot change it', async () => {
    await assertFails(updateDoc(doc(visitor(), `tournaments/${T}`), { name: 'x' }));
    await assertFails(updateDoc(doc(captain(), `tournaments/${T}`), { name: 'x' }));
    await assertFails(updateDoc(doc(stranger(), `tournaments/${T}`), { name: 'x' }));
    await assertFails(setDoc(doc(stranger(), 'config/site'), { active: 'other' }));
  });

  it('an admin can change it, one field at a time', async () => {
    await assertSucceeds(updateDoc(doc(admin(), `tournaments/${T}`), { 'matches.r1m1': { status: 'live', goals: [] } }));
    await assertSucceeds(setDoc(doc(admin(), 'config/site'), { active: T }));
  });

  it('refuses an admin email that is not verified, and deleting the tournament', async () => {
    const unverified = env.authenticatedContext('x', { email: ADMIN, email_verified: false }).firestore();
    await assertFails(updateDoc(doc(unverified, `tournaments/${T}`), { name: 'x' }));
    await assertFails(deleteDoc(doc(admin(), `tournaments/${T}`)));
  });
});

describe('admins', () => {
  it('a signed-in account can check only itself', async () => {
    await assertSucceeds(getDoc(doc(stranger(), 'admins/someone@example.com')));
    await assertFails(getDoc(doc(stranger(), `admins/${ADMIN}`)));
    await assertFails(getDocs(collection(stranger(), 'admins')));
    await assertFails(setDoc(doc(stranger(), 'admins/someone@example.com'), { addedBy: 'me' }));
  });

  it('admins add and remove others, but not themselves', async () => {
    await assertSucceeds(getDocs(collection(admin(), 'admins')));
    await assertSucceeds(setDoc(doc(admin(), 'admins/new@example.com'), { addedBy: ADMIN, addedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(admin(), 'admins/Upper@Example.com'), { addedBy: ADMIN }));
    await assertSucceeds(deleteDoc(doc(admin(), 'admins/new@example.com')));
    await assertFails(deleteDoc(doc(admin(), `admins/${ADMIN}`)));
  });
});

describe('registrations', () => {
  it('a captain registers while the form is open', async () => {
    await assertSucceeds(setDoc(doc(captain(), 'registrations/cap1'), entry()));
  });

  it('refuses someone else’s slot, self-approval, extra fields and bad data', async () => {
    const mine = doc(captain(), 'registrations/cap1');
    await assertFails(setDoc(doc(captain(), 'registrations/cap2'), entry()));
    await assertFails(setDoc(doc(visitor(), 'registrations/cap1'), entry()));
    await assertFails(setDoc(mine, entry({ status: 'approved' })));
    await assertFails(setDoc(mine, entry({ extra: 'x' })));
    await assertFails(setDoc(mine, entry({ phone: '12345' })));
    await assertFails(setDoc(mine, entry({ players: ['A', 'B'] })));
    await assertFails(setDoc(mine, entry({ players: [1, 2, 3, 4, 5] })));
    await assertFails(setDoc(mine, entry({ kit: { pattern: 'stars', a: '#000000', b: '#FFFFFF' } })));
    await assertFails(setDoc(mine, entry({ consent: false })));
    await assertFails(setDoc(mine, entry({ tournament: 'other' })));
    await assertFails(setDoc(mine, entry({ createdAt: 0 })));
  });

  it('is refused when the form is closed', async () => {
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), `tournaments/${T}`), { registration: 'closed' }));
    await assertFails(setDoc(doc(captain(), 'registrations/cap1'), entry()));
  });

  it('is private: only its captain and the admins can read it', async () => {
    await setDoc(doc(captain(), 'registrations/cap1'), entry());
    await assertSucceeds(getDoc(doc(captain(), 'registrations/cap1')));
    await assertSucceeds(getDoc(doc(admin(), 'registrations/cap1')));
    await assertSucceeds(getDocs(collection(admin(), 'registrations')));
    await assertFails(getDoc(doc(captain('cap2'), 'registrations/cap1')));
    await assertFails(getDoc(doc(visitor(), 'registrations/cap1')));
    await assertFails(getDoc(doc(stranger(), 'registrations/cap1')));
    await assertFails(getDocs(collection(captain(), 'registrations')));
  });

  it('the captain fixes it while it waits; only an admin approves it', async () => {
    const mine = doc(captain(), 'registrations/cap1');
    await setDoc(mine, entry());
    await assertSucceeds(updateDoc(mine, { team: 'Vulturii Cornu', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(mine, { status: 'approved', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(admin(), 'registrations/cap1'), { status: 'approved', teamId: 't1' }));
    await assertFails(updateDoc(mine, { team: 'Alt nume', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(mine));
    await assertSucceeds(deleteDoc(doc(admin(), 'registrations/cap1')));
  });
});
