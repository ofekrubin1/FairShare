// Security-rules test against the local Firebase emulators.
// Run: firebase emulators:exec --only auth,firestore --project demo-fairshare "node --test tests/"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';

const PROJECT = 'demo-fairshare';
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });

let n = 0;
async function person(name) {
  const app = initializeApp({ apiKey: 'demo', projectId: PROJECT, authDomain: 'demo' }, 'p' + n++);
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const cred = GoogleAuthProvider.credential(JSON.stringify({ sub: name, email: name + '@example.com', email_verified: true }));
  const { user } = await signInWithCredential(auth, cred);
  return { app, db, uid: user.uid };
}
const ok = p => assert.doesNotReject(p);
const denied = async p => { await assert.rejects(p, e => e.code === 'permission-denied'); };

const A = await person('admin'), B = await person('family'), C = await person('partner'), D = await person('stranger');
const hid = 'h1', EDIT = 'EDIT22', VIEW = 'VIEW33';

test('admin creates a board in one batch', async () => {
  const b = writeBatch(A.db);
  b.set(doc(A.db, 'households', hid), { owner: A.uid, fam: {}, rules: {}, codeEdit: EDIT, codeView: VIEW });
  b.set(doc(A.db, 'households', hid, 'members', A.uid), { role: 'admin', name: 'A' });
  b.set(doc(A.db, 'joinCodes', EDIT), { hid, role: 'edit' });
  b.set(doc(A.db, 'joinCodes', VIEW), { hid, role: 'view' });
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

test('joining with a view code gives read-only access', async () => {
  await denied(setDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'edit', code: VIEW }));
  await ok(setDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'view', code: VIEW }));
  await ok(getDoc(doc(B.db, 'households', hid)));
  await ok(getDocs(collection(B.db, 'households', hid, 'events')));
  await denied(setDoc(doc(B.db, 'households', hid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', host: 'A' }));
  await denied(updateDoc(doc(B.db, 'households', hid), { rules: { rh: 'A' } }));
  await denied(updateDoc(doc(B.db, 'households', hid, 'members', B.uid), { role: 'edit' }));
});

test('joining with an edit code lets the partner edit, but not codes or people', async () => {
  await ok(setDoc(doc(C.db, 'households', hid, 'members', C.uid), { role: 'edit', code: EDIT }));
  await ok(setDoc(doc(C.db, 'households', hid, 'events', 'e1'), { cat: 'shab', date: '2026-12-11', host: 'A' }));
  await ok(updateDoc(doc(C.db, 'households', hid), { rules: { rh: 'A' } }));
  await denied(updateDoc(doc(C.db, 'households', hid), { codeEdit: 'HACKED' }));
  await denied(updateDoc(doc(C.db, 'households', hid, 'members', B.uid), { role: 'edit' }));
  await denied(deleteDoc(doc(C.db, 'households', hid, 'members', B.uid)));
  await denied(setDoc(doc(C.db, 'joinCodes', 'NEWONE'), { hid, role: 'edit' }));
});

test('admin manages roles, codes and people', async () => {
  await ok(updateDoc(doc(A.db, 'households', hid, 'members', B.uid), { role: 'edit' }));
  await ok(setDoc(doc(B.db, 'households', hid, 'events', 'e2'), { cat: 'shab', date: '2026-12-18', host: 'B' }));
  await denied(updateDoc(doc(A.db, 'households', hid, 'members', B.uid), { role: 'admin' }));
  const b = writeBatch(A.db);
  b.delete(doc(A.db, 'joinCodes', VIEW));
  b.set(doc(A.db, 'joinCodes', 'VIEW44'), { hid, role: 'view' });
  b.update(doc(A.db, 'households', hid), { codeView: 'VIEW44' });
  await ok(b.commit());
  await ok(deleteDoc(doc(A.db, 'households', hid, 'members', C.uid)));
  await denied(getDocs(collection(C.db, 'households', hid, 'events')));
  await denied(setDoc(doc(D.db, 'households', hid, 'members', D.uid), { role: 'view', code: VIEW }));
});

test('cleanup', async () => { for (const p of [A, B, C, D]) await deleteApp(p.app); });
