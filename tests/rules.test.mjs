// Security-rules test against the local Firebase emulators.
// Run: `npm test` (starts its own emulators), or `node --test tests/rules.test.mjs` while `npm run emu` is running.
// Every run uses fresh people, board and codes, so it never touches data you are testing with by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';

const PROJECT = 'demo-fairshare';
const RUN = Date.now().toString(36).toUpperCase().slice(-4);

let n = 0;
async function person(name) {
  const app = initializeApp({ apiKey: 'demo', projectId: PROJECT, authDomain: 'demo' }, 'p' + n++);
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const id = name + '.' + RUN;
  const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: id, email: id + '@example.com', email_verified: true }));
  const { user } = await signInWithCredential(auth, cred);
  return { app, db, uid: user.uid };
}
const ok = p => assert.doesNotReject(p);
const denied = async p => { await assert.rejects(p, e => e.code === 'permission-denied'); };

const A = await person('admin'), B = await person('family'), C = await person('partner'), D = await person('stranger');
const hid = 'h-' + RUN, CODE = 'JN' + RUN, CODE2 = 'J4' + RUN;

test('admin creates a board in one batch', async () => {
  const b = writeBatch(A.db);
  b.set(doc(A.db, 'households', hid), { owner: A.uid, fam: {}, rules: {}, code: CODE });
  b.set(doc(A.db, 'households', hid, 'members', A.uid), { role: 'admin', name: 'A' });
  b.set(doc(A.db, 'joinCodes', CODE), { hid });
  b.set(doc(A.db, 'users', A.uid), { householdId: hid });
  await ok(b.commit());
});

test('a stranger cannot read the board or take it over', async () => {
  await denied(getDoc(doc(D.db, 'households', hid)));
  await denied(getDocs(collection(D.db, 'households', hid, 'events')));
  await denied(setDoc(doc(D.db, 'households', hid, 'members', D.uid), { role: 'admin' }));
  await denied(setDoc(doc(D.db, 'households', 'h2'), { owner: A.uid }));
  await denied(getDocs(collection(D.db, 'joinCodes')));
  await denied(getDoc(doc(D.db, 'users', A.uid)));
});

test('everyone joins with the code as view-only', async () => {
  await denied(setDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'edit', code: CODE }));
  await denied(setDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'view', code: 'WRONG1' }));
  await ok(setDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'view', code: CODE }));
  await ok(setDoc(doc(C.db, 'households', hid, 'members', C.uid), { role: 'view', code: CODE }));
  await ok(getDoc(doc(B.db, 'households', hid)));
  await ok(getDocs(collection(B.db, 'households', hid, 'events')));
  await denied(setDoc(doc(B.db, 'households', hid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', host: 'A' }));
  await denied(updateDoc(doc(B.db, 'households', hid), { rules: { rh: 'A' } }));
  await denied(updateDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'edit' }));
});

test('admin makes the partner an editor: edits, but no codes or people', async () => {
  await ok(updateDoc(doc(A.db, 'households', hid, 'members', C.uid), { role: 'edit' }));
  await ok(setDoc(doc(C.db, 'households', hid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', host: 'A' }));
  await ok(updateDoc(doc(C.db, 'households', hid), { rules: { rh: 'A' } }));
  await denied(updateDoc(doc(C.db, 'households', hid), { code: 'HACKED' }));
  await denied(updateDoc(doc(C.db, 'households', hid), { owner: C.uid }));
  await denied(updateDoc(doc(C.db, 'households', hid, 'members', B.uid), { role: 'edit' }));
  await denied(deleteDoc(doc(C.db, 'households', hid, 'members', B.uid)));
  await denied(setDoc(doc(C.db, 'joinCodes', 'NEWONE'), { hid }));
});

test('a second admin manages people, but never the owner', async () => {
  await ok(updateDoc(doc(A.db, 'households', hid, 'members', B.uid), { role: 'admin' }));
  await ok(updateDoc(doc(B.db, 'households', hid, 'members', C.uid), { role: 'view' }));
  await denied(updateDoc(doc(B.db, 'households', hid, 'members', A.uid), { role: 'view' }));
  await denied(deleteDoc(doc(B.db, 'households', hid, 'members', A.uid)));
  await denied(updateDoc(doc(A.db, 'households', hid, 'members', B.uid), { role: 'owner' }));
  await ok(updateDoc(doc(A.db, 'households', hid, 'members', B.uid), { role: 'view' }));
});

test('admin rotates the code and removes people', async () => {
  const b = writeBatch(A.db);
  b.delete(doc(A.db, 'joinCodes', CODE));
  b.set(doc(A.db, 'joinCodes', CODE2), { hid });
  b.update(doc(A.db, 'households', hid), { code: CODE2 });
  await ok(b.commit());
  await denied(setDoc(doc(D.db, 'households', hid, 'members', D.uid), { role: 'view', code: CODE }));
  await ok(deleteDoc(doc(A.db, 'households', hid, 'members', C.uid)));
  await denied(getDocs(collection(C.db, 'households', hid, 'events')));
  await ok(deleteDoc(doc(B.db, 'households', hid, 'members', B.uid)));
  await denied(deleteDoc(doc(A.db, 'households', hid, 'members', A.uid)));
});

test('a parents board: any kind of board works the same, and never changes kind', async () => {
  const phid = 'p-' + RUN, PCODE = 'PA' + RUN;
  const b = writeBatch(A.db);
  b.set(doc(A.db, 'households', phid), { owner: A.uid, kind: 'parents', hosts: { n: 'סבא וסבתא' }, kids: [], rules: {}, code: PCODE });
  b.set(doc(A.db, 'households', phid, 'members', A.uid), { role: 'admin', name: 'A' });
  b.set(doc(A.db, 'joinCodes', PCODE), { hid: phid });
  b.set(doc(A.db, 'users', A.uid), { householdId: phid, boards: { [hid]: 'kids', [phid]: 'parents' } }, { merge: true });
  await ok(b.commit());
  await denied(setDoc(doc(A.db, 'households', 'x-' + RUN), { owner: A.uid, kind: 'other' }));
  await denied(updateDoc(doc(A.db, 'households', phid), { kind: 'kids' }));
  await ok(updateDoc(doc(A.db, 'households', phid), { kids: [{ id: 'g1', n: 'דנה ורון' }] }));
  await ok(setDoc(doc(D.db, 'households', phid, 'members', D.uid), { role: 'view', code: PCODE }));
  await ok(getDocs(collection(D.db, 'households', phid, 'events')));
  await denied(setDoc(doc(D.db, 'households', phid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', guests: ['g1'] }));
  await ok(setDoc(doc(A.db, 'households', phid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', guests: ['g1'] }));
});

test('cleanup', async () => { for (const p of [A, B, C, D]) await deleteApp(p.app); });
