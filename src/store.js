// App state: who is signed in, which board is open, and the screen's own choices.
// The open board stays live through Firestore; every change calls the listeners (the screen re-renders).
import { watchAuth, getHouseholdId, clearHousehold, subscribe, saveEvent, deleteEvent, saveConfig, saveEvents, deleteEvents } from './firebase.js';
import { KidsBoard } from './lib/board.js';
import { normalizeEvent } from './lib/events.js';
import { toast } from './ui/dom.js';

const UI_KEY = 'sv-ui';
const TABS = ['home', 'log', 'set'];

class Store {
  constructor() {
    this.authUser = null;
    this.me = null;
    this.hid = null;
    /* phase: boot (auth unknown) · out (landing) · loading · onboard (signed in, no board yet) · ready */
    this.phase = 'boot';
    this.ready = false;
    this.stale = false; // lost the connection to Firestore
    this.board = new KidsBoard();
    this.members = {};
    // the screen's own choices (tab and history filters are remembered on this device)
    this.tab = 'home';
    this.filters = { cat: 'all', hol: 'all', wed: 'up', view: 'list' };
    this.colorOpen = null;   // which family's colour palette is open in settings
    this.shabbatMonths = 1;  // how far back the history shows Shabbatot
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
  get needsBoard() { return this.phase === 'onboard'; }

  /* ---------- sign-in and the open board ---------- */
  start() {
    watchAuth(async u => {
      this.authUser = u; this.me = u?.uid || null; this.stop();
      if (!u) { this.phase = 'out'; this.changed(); return; }
      this.phase = 'loading'; this.changed();
      let hid = null;
      try { hid = await getHouseholdId(u.uid); } catch (e) { console.error(e); }
      if (!hid) { this.phase = 'onboard'; this.changed(); return; }
      this.openBoard(hid);
    });
  }

  openBoard(hid) {
    this._unsub?.();
    this.hid = hid; this.phase = 'loading'; this.changed();
    const got = { h: false, e: false, m: false };
    const update = () => {
      if (got.h && got.e && got.m && this.phase === 'loading') { this.phase = 'ready'; this.ready = true; }
      if (this.ready) this.changed();
    };
    this._unsub = subscribe(hid, {
      onHousehold: (d, cache) => { if (d) this.board.setConfig(d); if (!cache) got.h = true; update(); },
      onEvents: (o, cache) => { for (const id in o) o[id] = normalizeEvent(o[id]); this.board.events = o; if (!cache) got.e = true; update(); },
      onMembers: (o, cache) => {
        this.members = o;
        if (!cache) { got.m = true; if (!o[this.me]) { this.removed(); return; } }
        update();
      },
      onError: err => {
        console.error(err);
        if (err?.code === 'permission-denied') this.removed();
        else { this.stale = true; this.changed(); }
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
    if (this.phase === 'onboard') return;
    this.stop(); this.phase = 'onboard'; this.changed();
    try { await clearHousehold(this.me); } catch { /* best effort */ }
    toast('אינך משתתף/ת יותר בלוח הזה');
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
  putConfig(part) {
    this.board.setConfig({ ...this.board.cfg, ...part }); this.changed();
    saveConfig(this.hid, part).catch(err => this.failWrite(err));
  }
}

export const store = new Store();
