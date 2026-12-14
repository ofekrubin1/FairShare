// App state: who is signed in, which board is open, and the screen's own choices.
// The open board stays live through Firestore; every change calls the listeners (the screen re-renders).
import { watchAuth, logout, getUserBoards, getBoardInfo, rememberBoard, forgetBoard, subscribe, saveEvent, deleteEvent, saveConfig, saveEvents, deleteEvents } from './firebase.js';
import { KidsBoard } from './lib/board.js';
import { boardFor, kindOf } from './lib/boards.js';
import { normalizeEvent } from './lib/events.js';
import { toast } from './ui/dom.js';

const UI_KEY = 'sv-ui';
const TABS = ['home', 'log', 'set'];
const HAT_KEY = 'fs-hat'; // the board picked in this session (asked again on the next visit)

class Store {
  constructor() {
    this.authUser = null;
    this.me = null;
    this.hid = null;
    /* phase: boot (auth unknown) · out (landing) · loading · ready
             onboard (signed in, opening or joining a board) · choose (on several boards: which hat now) */
    this.phase = 'boot';
    this.boards = {};       // the person's boards: { hid: kind }
    this.boardInfo = {};    // for choosing: { hid: { kind, title } }
    this.returnTo = null;   // opening another board from inside one: where "back" goes
    this.ready = false;
    this.stale = false; // lost the connection to Firestore
    this.board = new KidsBoard();
    this.members = {};
    // the screen's own choices (tab and history filters are remembered on this device)
    this.tab = 'home';
    this.filters = { cat: 'all', hol: 'all', wed: 'up', view: 'list', fam: 'all' };
    this.colorOpen = null;   // which family's colour palette is open in settings
    this.shabbatMonths = 1;  // how far back the history shows Shabbatot
    this.setup = null;       // filling in a board: { step: 1 | 2, from: 'new' | <tab to return to> }
    this.fillKid = null;     // parents' history grid: which child family is being filled in
    this._unsub = null;
    this._listeners = new Set();
    try {
      const s = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
      if (s) { if (TABS.includes(s.tab)) this.tab = s.tab; Object.assign(this.filters, s.lf || {}); }
    } catch { /* private mode */ }
  }

  onChange(fn) { this._listeners.add(fn); }
  changed() { for (const fn of this._listeners) fn(); }
  saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify({ tab: this.tab, lf: this.filters })); } catch { /* private mode */ } }
  setTab(tab) { this.tab = tab; this.saveUI(); this.changed(); }

  /* roles: admin (created the board, manages people), edit (adds and changes), view (wider family) */
  get role() { return this.members[this.me]?.role || null; }
  get isAdmin() { return this.role === 'admin'; }
  get readOnly() { return this.role === 'view'; }
  get canEdit() { return this.role === 'admin' || this.role === 'edit'; }
  /** No board open on purpose (starting out, or choosing between boards): only the start-screen buttons work. */
  get gated() { return this.phase === 'onboard' || this.phase === 'choose'; }

  /* ---------- sign-in and the open board ---------- */
  start() {
    watchAuth(async u => {
      this.authUser = u; this.me = u?.uid || null; this.stop();
      if (!u) { this.phase = 'out'; this.changed(); return; }
      this.phase = 'loading'; this.changed();
      // A sign-in kept by the browser can be dead (the account was removed, or the test emulator restarted):
      // nothing would ever load. Then start over from the sign-in screen.
      try { await u.getIdToken(); }
      catch (e) {
        if (String(e?.code).startsWith('auth/') && e.code !== 'auth/network-request-failed') {
          console.warn('sign-in expired', e.code); toast('צריך להתחבר מחדש'); logout(); return;
        }
      }
      let current = null;
      try { ({ current, boards: this.boards } = await getUserBoards(u.uid)); } catch (e) { console.error(e); this.boards = {}; }
      const ids = Object.keys(this.boards);
      if (!ids.length) { this.phase = 'onboard'; this.changed(); return; }
      // On several boards: open the one used last. Switching is only from the profile menu.
      let picked = null; try { picked = sessionStorage.getItem(HAT_KEY); } catch { /* private mode */ }
      this.openBoard(this.boards[picked] ? picked : this.boards[current] ? current : ids[0]);
    });
  }

  /** On several boards: show them, and wait for a pick. */
  async choose() {
    this.returnTo = this.hid; this.leaveSetup();
    this.stop(); this.phase = 'choose'; this.changed();
    await this.loadBoardInfo();
    if (this.phase === 'choose') this.changed();
  }
  /** The names of the person's other boards, for choosing between them. */
  async loadBoardInfo() {
    await Promise.all(Object.keys(this.boards).filter(hid => !this.boardInfo[hid]).map(async hid => {
      try { const d = await getBoardInfo(hid); if (d) this.boardInfo[hid] = { kind: kindOf(d), title: boardFor(kindOf(d), d).label }; }
      catch { /* no longer a member: forgotten when opened */ }
    }));
  }
  pickBoard(hid) {
    try { sessionStorage.setItem(HAT_KEY, hid); } catch { /* private mode */ }
    this.returnTo = null; this.openBoard(hid);
  }
  /** Start screen for opening or joining one more board, with a way back. */
  addBoard() { this.returnTo = this.hid || this.returnTo; this.leaveSetup(); this.stop(); this.phase = 'onboard'; this.changed(); }
  leaveSetup() { this.setup = null; if (this.tab === 'setup') this.tab = 'home'; }
  back() { if (this.returnTo) this.pickBoard(this.returnTo); else if (Object.keys(this.boards).length) this.choose(); }

  openBoard(hid) {
    this._unsub?.();
    this.hid = hid; this.phase = 'loading'; this.slow = false;
    this.board = boardFor(this.boards[hid]);
    // Never just spin: if the board has not loaded after a while, say so and offer a way out.
    clearTimeout(this._slowTimer);
    this._slowTimer = setTimeout(() => { if (this.hid === hid && this.phase === 'loading') { this.slow = true; this.changed(); } }, 12000);
    this.changed();
    const got = { h: false, e: false, m: false };
    let remembered = false;
    const update = () => {
      if (got.h && got.e && got.m && this.phase === 'loading') { this.phase = 'ready'; this.ready = true; }
      if (this.ready) this.changed();
    };
    this._unsub = subscribe(hid, {
      onHousehold: (d, cache) => {
        if (d) {
          const kind = kindOf(d);
          if (kind !== this.board.kind) this.board = boardFor(kind, d, this.board.events); else this.board.setConfig(d);
          if (!cache && !remembered) { remembered = true; this.boards[hid] = kind; rememberBoard(this.me, hid, kind).catch(e => console.error(e)); }
        }
        if (!cache) got.h = true;
        update();
      },
      onEvents: (o, cache) => { for (const id in o) o[id] = normalizeEvent(o[id]); this.board.events = o; if (!cache) got.e = true; update(); },
      onMembers: (o, cache) => {
        this.members = o;
        if (!cache) { got.m = true; if (!o[this.me]) { this.removed(); return; } }
        update();
      },
      onError: err => {
        if (err?.code === 'permission-denied') { this.removed(); return; } // removed from the board: expected, not a fault
        console.error(err);
        this.stale = true; this.changed();
      },
    });
  }

  stop() {
    this._unsub?.(); this._unsub = null;
    this.board = new KidsBoard(); this.members = {};
    this.hid = null; this.ready = false; this.stale = false;
  }

  /** Someone removed us from the board (or it is gone): back to the start screen. */
  async removed() {
    if (this.gated) return;
    const hid = this.hid;
    delete this.boards[hid];
    this.stop();
    try { await forgetBoard(this.me, hid); } catch { /* best effort */ }
    toast('אינך משתתף/ת יותר בלוח הזה');
    const other = Object.keys(this.boards)[0];
    if (other) this.openBoard(other); else { this.phase = 'onboard'; this.changed(); }
  }

  /* ---------- writes: shown right away, saved in the background ---------- */
  failWrite(err) {
    console.error(err);
    toast(err?.code === 'permission-denied' ? 'אין לך הרשאה לבצע את השינוי' : 'השמירה נכשלה, נסו שוב');
  }
  async putEvent(e) {
    this.board.events[e.id] = e; this.changed();
    try { await saveEvent(this.hid, e); } catch (err) { this.failWrite(err); }
  }
  async deleteEvent(id) {
    delete this.board.events[id]; this.changed();
    try { await deleteEvent(this.hid, id); } catch (err) { this.failWrite(err); }
  }
  /** Saves many events in batches. Returns false when saving failed. */
  async putEvents(list) {
    list.forEach(e => { this.board.events[e.id] = e; }); this.changed();
    try { await saveEvents(this.hid, list); return true; } catch (err) { this.failWrite(err); return false; }
  }
  async deleteAllEvents() {
    const ids = Object.keys(this.board.events);
    this.board.events = {}; this.changed();
    try { await deleteEvents(this.hid, ids); return true; } catch (err) { this.failWrite(err); return false; }
  }
  /** Saves part of the board's settings. A key may be a path ('rules.pes_1', 'fam.A.n'): then only that
      one value is written, so quick changes in a row, or two people changing different settings at the
      same moment, never undo each other. */
  putConfig(part) {
    const cfg = { ...this.board.cfg };
    for (const [key, value] of Object.entries(part)) {
      const path = key.split('.'), last = path.pop();
      let o = cfg;
      for (const k of path) o = o[k] = { ...(o[k] || {}) };
      o[last] = value;
    }
    this.board.setConfig(cfg); this.changed();
    saveConfig(this.hid, part).catch(err => this.failWrite(err));
  }

}

export const store = new Store();
