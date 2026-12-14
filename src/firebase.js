// Firebase setup and every read/write the app makes.
// Data model:
//   users/{uid}                       -> { householdId (open last), boards: { hid: kind }, name, email }
//   households/{hid}                  -> { owner, kind, code, createdAt, rules, demo, … }
//                                        kids:    fam: { A, B }             (the couple's two families)
//                                        parents: hosts, kids: [{ id, n, c }] (the hosts and their children's families)
//   households/{hid}/members/{uid}    -> { role: 'admin'|'edit'|'view', name, email, at, code? }
//   households/{hid}/events/{eid}     -> one logged holiday / shabbat / event
//   joinCodes/{CODE}                  -> { hid }   (looked up by id only, never listed)
import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signOut, onAuthStateChanged, connectAuthEmulator, signInWithCredential,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, connectFirestoreEmulator, waitForPendingWrites,
} from 'firebase/firestore';
import { isoLocal } from './lib/dates.js';

// On the app's own Firebase Hosting address, sign in through that same address (its /__/auth/ pages).
// Safari on iPhone blocks storage shared across sites, so a sign-in finished on firebaseapp.com never
// reached the app on web.app: the user landed back on the welcome screen, still signed out.
const hostingDomain = /\.(web\.app|firebaseapp\.com)$/.test(location.hostname) ? location.host : '';
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: hostingDomain || import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const configured = Boolean(config.apiKey && config.projectId);
const app = configured ? initializeApp(config) : null;
const auth = configured ? getAuth(app) : null;
const db = configured
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null;
if (auth) auth.languageCode = 'he';
// Local development against `firebase emulators:start` (set VITE_USE_EMULATORS=1 in .env.local).
if (configured && import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === '1') {
  // Same host the page came from, so a phone on the LAN (http://<pc-ip>:5160) reaches the PC's emulators.
  const host = location.hostname === 'localhost' ? '127.0.0.1' : location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  // For the end-to-end tests: resolves once every change made so far has reached the (emulated) server.
  window.fsTest = { synced: () => waitForPendingWrites(db) };
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.random() * 32 | 0]).join('');
const today = () => isoLocal(new Date());

/* ---------- auth ---------- */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export async function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // Test server only (emulators): a pretend Google account, no Google screen. Each device gets its own
  // account the first time and keeps it, so the PC and the phone act as two family members.
  // Automated UI tests set localStorage.fsTestUser themselves. The whole branch is removed from production builds.
  if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === '1') {
    if (!localStorage.fsTestUser) {
      const n = Date.now().toString(36).slice(-4);
      localStorage.fsTestUser = JSON.stringify({ email: `test.${n}@gmail.com`, name: `בודק ${n}` });
    }
    const u = JSON.parse(localStorage.fsTestUser);
    return signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: u.email, email: u.email, name: u.name, email_verified: true })));
  }
  // Installed PWAs (especially on iOS) cannot open popups reliably: use a redirect there.
  if (standalone()) return signInWithRedirect(auth, provider);
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, provider);
    throw e;
  }
}
export const logout = () => signOut(auth);
export function watchAuth(cb) {
  if (!auth) { cb(null); return () => {}; }
  getRedirectResult(auth).catch(() => {});
  return onAuthStateChanged(auth, cb);
}

/* ---------- user / household membership ---------- */
/** The boards a person is on: { current: the one open last, boards: { hid: kind } }. */
export async function getUserBoards(uid) {
  const s = await getDoc(doc(db, 'users', uid));
  const d = s.exists() ? s.data() : {};
  const boards = { ...(d.boards || {}) };
  if (d.householdId && !boards[d.householdId]) boards[d.householdId] = 'kids'; // from before boards had kinds
  return { current: d.householdId || null, boards };
}
/** Board name and kind, for choosing between boards. */
export async function getBoardInfo(hid) {
  const s = await getDoc(doc(db, 'households', hid));
  return s.exists() ? s.data() : null;
}
export const rememberBoard = (uid, hid, kind) => setDoc(doc(db, 'users', uid), { householdId: hid, boards: { [hid]: kind } }, { merge: true });
export const forgetBoard = (uid, hid) => updateDoc(doc(db, 'users', uid), { householdId: null, ['boards.' + hid]: deleteField() });

const profile = u => ({ name: u.displayName || '', email: u.email || '' });

export async function createHousehold(user, cfg) {
  const hid = doc(collection(db, 'households')).id;
  const code = newCode();
  const b = writeBatch(db);
  b.set(doc(db, 'households', hid), { ...cfg, owner: user.uid, code, createdAt: today() });
  b.set(doc(db, 'households', hid, 'members', user.uid), { role: 'admin', ...profile(user), at: today() });
  b.set(doc(db, 'joinCodes', code), { hid });
  b.set(doc(db, 'users', user.uid), { householdId: hid, boards: { [hid]: cfg.kind || 'kids' }, ...profile(user) }, { merge: true });
  await b.commit();
  return hid;
}

/** Everyone joins read-only; an admin then sets their role. Returns { hid, role } or throws Error('bad-code'). */
export async function joinWithCode(user, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('bad-code');
  let s;
  try { s = await getDoc(doc(db, 'joinCodes', code)); } catch { throw new Error('bad-code'); }
  if (!s.exists()) throw new Error('bad-code');
  const { hid } = s.data(), role = 'view';
  const b = writeBatch(db);
  b.set(doc(db, 'households', hid, 'members', user.uid), { role, code, ...profile(user), at: today() });
  b.set(doc(db, 'users', user.uid), { householdId: hid, ...profile(user) }, { merge: true });
  await b.commit();
  return { hid, role };
}

/* ---------- live data ---------- */
export function subscribe(hid, { onHousehold, onEvents, onMembers, onError }) {
  const map = s => Object.fromEntries(s.docs.map(d => [d.id, { ...d.data(), id: d.id }]));
  // includeMetadataChanges: we also need the "server confirmed" event, which carries no data change
  // when the local cache already held the same documents (e.g. right after creating the board).
  const meta = { includeMetadataChanges: true };
  const un = [
    onSnapshot(doc(db, 'households', hid), meta, s => onHousehold(s.exists() ? s.data() : null, s.metadata.fromCache), onError),
    onSnapshot(collection(db, 'households', hid, 'events'), meta, s => onEvents(map(s), s.metadata.fromCache), onError),
    onSnapshot(collection(db, 'households', hid, 'members'), meta, s => onMembers(map(s), s.metadata.fromCache), onError),
  ];
  return () => un.forEach(f => f());
}

/* ---------- writes ---------- */
const clean = e => { const { id, err, ...rest } = e; return rest; };
export const saveEvent = (hid, e) => setDoc(doc(db, 'households', hid, 'events', e.id), clean(e));
export const deleteEvent = (hid, id) => deleteDoc(doc(db, 'households', hid, 'events', id));
export const saveConfig = (hid, part) => updateDoc(doc(db, 'households', hid), part);
export const setRole = (hid, uid, role) => updateDoc(doc(db, 'households', hid, 'members', uid), { role });
export const removeMember = (hid, uid) => deleteDoc(doc(db, 'households', hid, 'members', uid));

export async function rotateCode(hid, oldCode) {
  const code = newCode(), b = writeBatch(db);
  if (oldCode) b.delete(doc(db, 'joinCodes', oldCode));
  b.set(doc(db, 'joinCodes', code), { hid });
  b.update(doc(db, 'households', hid), { code });
  await b.commit();
  return code;
}

async function inBatches(items, fn) {
  for (let i = 0; i < items.length; i += 400) {
    const b = writeBatch(db);
    items.slice(i, i + 400).forEach(x => fn(b, x));
    await b.commit();
  }
}
export const saveEvents = (hid, list) => inBatches(list, (b, e) => b.set(doc(db, 'households', hid, 'events', e.id), clean(e)));
export const deleteEvents = (hid, ids) => inBatches(ids, (b, id) => b.delete(doc(db, 'households', hid, 'events', id)));
