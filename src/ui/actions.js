// What every button does. Buttons carry data-a (the action) and data-v (its value).
import { configured, login, logout, createHousehold, joinWithCode, setRole, removeMember, rotateCode } from '../firebase.js';
import { TODAY } from '../lib/dates.js';
import { KidsBoard } from '../lib/board.js';
import { KINDS } from '../lib/boards.js';
import { eventsFromBackup, newEvent, newId } from '../lib/events.js';
import { kidsDemo, parentsDemo } from '../lib/demo.js';
import { store } from '../store.js';
import { $, AVATAR, closeSheet, esc, scrollTop, showSheet, toast } from './dom.js';
import { closeForm, formAction, formDateChanged, openForm, openOccurrence, submitForm } from './form.js';
import { ROLES, shareText } from './views/settings.js';
import { HATS } from './views/onboard.js';
import { KIDS_CYCLE, PARENTS_CYCLE, nextIn } from './views/setup.js';
import { showCard } from './render.js';
import { hideFillTip } from './views/home.js';

const goTo = (tab, filters) => { store.tab = tab; if (filters) Object.assign(store.filters, filters); store.saveUI(); store.changed(); scrollTop(); };
const parents = () => store.board.kind === 'parents';

/** Parents: put one child family at one holiday occurrence ('in', 'out' or '' to clear). */
function setKidAt(k, n, date, id, side) {
  const b = store.board, e = b.actual(k, n, date);
  const guests = (e?.guests || []).filter(x => x !== id), away = (e?.away || []).filter(x => x !== id);
  if (side === 'in') guests.push(id);
  if (side === 'out') away.push(id);
  if (!guests.length && !away.length) { if (e) store.deleteEvent(e.id); return; }
  store.putEvent(e ? { ...e, guests, away } : newEvent({ cat: 'hol', hol: k, n, date, host: '', guests, away }));
}

/* ---------- allowed to everyone, even before a board is open ---------- */
const OPEN = {
  close(t, ev) { if (t.classList.contains('ov') && ev.target !== t) return; closeForm(); },
  login(t) {
    if (!configured) { toast('האפליקציה עוד לא מחוברת ל־Firebase'); return; }
    t.disabled = true;
    login().catch(e => { console.error(e); if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') toast('ההתחברות לא הצליחה, נסו שוב'); })
      .finally(() => { t.disabled = false; });
  },
  logout() { closeSheet(); logout(); },
  /** The profile menu: who is signed in, the boards (the open one marked, a tap on another switches to it),
      opening or joining one more board, and signing out. Switching boards happens only here. */
  menu() {
    const u = store.authUser || {}, b = store.board, ids = Object.keys(store.boards);
    const inBoard = !store.gated && store.hid;
    const row = hid => {
      const on = inBoard && hid === store.hid, kind = store.boards[hid];
      const title = on && store.phase === 'ready' ? b.label : store.boardInfo[hid]?.title || (on ? b.label : 'טוען…');
      return '<button class="mbd' + (on ? ' on' : '') + '" role="menuitemradio" aria-checked="' + Boolean(on) + '" data-a="' + (on ? 'close' : 'pick') + '" data-v="' + esc(hid) + '">' +
        '<span class="hico" aria-hidden="true">' + (HATS[kind] || HATS.kids).icon + '</span><span class="mbt"><b>' + esc(title) + '</b><span>' +
        (on ? 'ההרשאה שלך: ' + esc(ROLES[store.role] || '…') : 'מעבר ללוח הזה') + '</span></span>' + (on ? '<span class="ck" aria-hidden="true">✓</span>' : '') + '</button>';
    };
    $('#ovl').innerHTML = '<div class="ov mov" data-a="close"><div class="menu" role="menu" aria-label="הפרופיל שלי">' +
      '<div class="mhead"><span class="av">' + AVATAR + '</span><span class="nm">' + esc(u.displayName || '') + '<span>' + esc(u.email || '') + '</span></span></div>' +
      (ids.length ? '<div class="mlab">' + (ids.length > 1 ? 'הלוחות שלך' : 'הלוח שלך') + '</div>' + ids.map(row).join('') : '') +
      (store.phase !== 'onboard' ? '<button class="mi madd" role="menuitem" data-a="addboard">+ לוח נוסף</button>' : '') +
      '<button class="mi dz" role="menuitem" data-a="logout">התנתקות</button></div></div>';
    $('#ovl .menu button')?.focus();
    // The other boards' names come from their own documents: fetch them once, then show them.
    if (ids.some(hid => !store.boardInfo[hid] && hid !== store.hid)) store.loadBoardInfo().then(() => { if ($('#ovl .menu')) OPEN.menu(); });
  },
  reload() { location.reload(); },
  /** A new board of the chosen kind, then the setup steps. */
  create(t, ev, kind) {
    t.disabled = true;
    const Board = KINDS[kind] || KidsBoard;
    createHousehold(store.authUser, Board.fixCfg({ kind }))
      .then(hid => {
        store.boards[hid] = kind;
        store.setup = { step: 1, from: 'new' }; store.tab = 'setup';
        store.pickBoard(hid);
        toast('הלוח נפתח!');
      })
      .catch(err => { t.disabled = false; store.failWrite(err); });
  },
  pick(t, ev, hid) { closeForm(); store.leaveSetup(); store.pickBoard(hid); },
  addboard() { closeForm(); store.addBoard(); },
  back() { store.back(); },
};

/* ---------- looking around (view-only members too) ---------- */
const VIEW = {
  /** The reminder to fill in past holidays: ✕ = not again (on this device). */
  nofill() { hideFillTip(); store.changed(); },
  tab(t, ev, v) { store.setup = null; goTo(v); },
  lview(t, ev, v) { store.filters.view = v; store.saveUI(); store.changed(); },
  fcat(t, ev, v) { Object.assign(store.filters, { cat: v, hol: 'all' }); store.shabbatMonths = 1; store.saveUI(); store.changed(); },
  shmore() { store.shabbatMonths += 3; store.changed(); },
  fwed(t, ev, v) { store.filters.wed = v; store.saveUI(); store.changed(); },
  ffam(t, ev, v) { store.filters.fam = v; store.shabbatMonths = 1; store.saveUI(); store.changed(); },
  /** The dots under the holiday cards: show that card. */
  hgo(t, ev, v) { showCard(+v); },
  events() { goTo('log', { view: 'list', cat: 'all' }); },
  table() { goTo('log', { view: 'table' }); },
  copycode() { navigator.clipboard?.writeText(shareText()).then(() => toast('ההזמנה הועתקה'), () => toast('ההעתקה נחסמה בדפדפן')); },
};

/* ---------- changes (admins and editors) ---------- */
const EDIT = {
  /** The delete button behind a slid event row: delete, with undo. */
  rowdel(t, ev, v) {
    const old = store.board.events[t.dataset.id];
    if (!old) return;
    store.deleteEvent(old.id); toast('נמחק: ' + store.board.title(old), () => store.putEvent(old));
  },
  new() { openForm(); },
  edit(t) { openForm(store.board.events[t.dataset.id]); },
  occ(t) { openOccurrence(t.dataset.k, +t.dataset.n || 1, t.dataset.d); },
  confirm(t) {
    const e = newEvent({ cat: 'hol', hol: t.dataset.k, n: +t.dataset.n || 1, date: t.dataset.d, host: t.dataset.h });
    store.putEvent(e); toast('נשמר ביומן', () => store.deleteEvent(e.id));
  },
  shab(t) { // the couple's Shabbat, one tap; the same tap again clears it
    const d = t.dataset.d, h = t.dataset.h, cur = store.board.list.find(e => e.cat === 'shab' && e.date === d);
    if (cur?.host === h) { store.deleteEvent(cur.id); toast('בוטל: שבת ' + store.board.atName(h), () => store.putEvent(cur)); return; }
    store.putEvent(cur ? { ...cur, host: h, place: '' } : newEvent({ cat: 'shab', date: d, host: h }));
    toast('נשמר: שבת ' + store.board.atName(h));
  },

  /* parents */
  pconfirm(t) { // save who the rotation expects
    const k = t.dataset.k, n = +t.dataset.n || 1, date = t.dataset.d, s = store.board.status({ k, n, date });
    const e = newEvent({ cat: 'hol', hol: k, n, date, host: '', guests: s.coming.map(x => x.kid.id), away: s.away.map(x => x.kid.id) });
    store.putEvent(e); toast('נשמר ביומן', () => store.deleteEvent(e.id));
  },
  pshab(t) { // Friday dinner: one tap per child family
    const d = t.dataset.d, id = t.dataset.g, b = store.board, cur = b.list.find(e => e.cat === 'shab' && e.date === d);
    const was = cur?.guests || [], guests = was.includes(id) ? was.filter(x => x !== id) : [...was, id];
    if (!guests.length) store.deleteEvent(cur.id);
    else store.putEvent(cur ? { ...cur, guests } : newEvent({ cat: 'shab', date: d, host: '', guests, away: [] }));
    toast(guests.includes(id) ? b.kidName(id) + ' מגיעים בשישי' : b.kidName(id) + ' לא מגיעים בשישי');
  },
  rmkid(t) {
    const kid = store.board.kid(t.dataset.id);
    showSheet('<div class="sheet"><h2>להסיר את ' + esc(kid.n) + '?</h2><p>הם לא יופיעו יותר בתכנון. מה שכבר נרשם עליהם נשאר ביומן.</p>' +
      '<div class="acts"><button class="btn ghost" data-a="close">ביטול</button><button class="btn danger" data-a="rmkidok" data-id="' + esc(kid.id) + '">הסרה</button></div></div>');
  },
  rmkidok(t) { closeSheet(); store.putConfig({ kids: store.board.kids.filter(k => k.id !== t.dataset.id) }); },

  /* filling in a board */
  setup(t, ev, v) {
    store.setup = { step: +v || 2, from: store.setup?.from || store.tab };
    store.tab = 'setup'; store.changed(); scrollTop();
  },
  setupdone() {
    const from = store.setup?.from;
    store.setup = null;
    goTo(!from || from === 'new' || from === 'setup' ? 'home' : from);
  },
  /** History, not now: home has a reminder (fillTipHTML) to come back to it. */
  setupskip() { EDIT.setupdone(); },
  fill(t) { // couple: cycle where we were
    const k = t.dataset.k, n = +t.dataset.n || 1, date = t.dataset.d, b = store.board, e = b.actual(k, n, date);
    const next = nextIn(KIDS_CYCLE, e?.host);
    if (!next) { if (e) store.deleteEvent(e.id); return; }
    store.putEvent(e ? { ...e, host: next, place: '' } : newEvent({ cat: 'hol', hol: k, n, date, host: next }));
  },
  pfill(t) { // parents: cycle where this child family was
    const k = t.dataset.k, n = +t.dataset.n || 1, date = t.dataset.d, id = store.fillKid, g = store.board.guest(id, k, n, date);
    setKidAt(k, n, date, id, nextIn(PARENTS_CYCLE, g.done ? g.side : ''));
  },
  fillkid(t, ev, v) { store.fillKid = v; store.changed(); },

  /* settings */
  colopen(t, ev, v) { store.colorOpen = store.colorOpen === v ? null : v; store.changed(); },
  col(t, ev, v) { store.colorOpen = null; store.putConfig(colorChange(t.dataset.h, { c: v })); },
  mkcode() { if (!store.isAdmin) return; rotateCode(store.hid, store.board.cfg.code).then(() => toast('נוצר קוד חדש. הקוד הקודם כבר לא עובד')).catch(e => store.failWrite(e)); },
  rmmem(t) { removeMember(store.hid, t.dataset.id).then(() => toast('המשתתף הוסר')).catch(e => store.failWrite(e)); },
  /** Sample data (test server only). Over a board that already has data: ask, then replace it. */
  demo() {
    if (!store.board.list.length) return EDIT.demook();
    closeForm();
    showSheet('<div class="sheet"><h2>לטעון נתוני דוגמה?</h2><p>מה שרשום עכשיו בלוח יימחק ויוחלף בנתוני הדוגמה.</p><div class="acts"><button class="btn ghost" data-a="close">ביטול</button><button class="btn" data-a="demook">טעינה</button></div></div>');
  },
  async demook() {
    closeSheet();
    if (store.board.list.length && !(await store.deleteAllEvents())) return;
    const { cfg, events } = (parents() ? parentsDemo : kidsDemo)(store.board.occ, TODAY);
    store.putConfig(cfg);
    if (await store.putEvents(events)) toast('נטענו ' + events.length + ' רישומים לדוגמה');
  },
  wipe() {
    closeForm();
    showSheet('<div class="sheet"><h2>למחוק הכל?</h2><p>כל הרישומים וההגדרות יימחקו לכל המשתתפים. אי אפשר לבטל.</p><div class="acts"><button class="btn ghost" data-a="close">ביטול</button><button class="btn danger" data-a="wipeok">מחיקה</button></div></div>');
  },
  async wipeok() {
    closeSheet();
    const d = store.board.constructor.defaults();
    store.putConfig(parents() ? { hosts: d.hosts, kids: [], rules: {}, demo: false } : { fam: d.fam, rules: {}, demo: false });
    if (await store.deleteAllEvents()) toast('כל הנתונים נמחקו');
  },
};

/** The settings change for a new name or colour of a family: key = A / B (couple), hosts or a child family's id
    (parents). Families and hosts change one value at a time; the children's families are one list. */
function colorChange(key, part) {
  const b = store.board, only = prefix => Object.fromEntries(Object.entries(part).map(([f, v]) => [prefix + f, v]));
  if (!parents()) return only('fam.' + key + '.');
  if (key === 'hosts') return only('hosts.');
  return { kids: b.kids.map(k => k.id === key ? { ...k, ...part } : k) };
}
const currentName = key => parents() ? (key === 'hosts' ? store.board.cfg.hosts.n : store.board.kid(key)?.n) : store.board.fam(key).n;

async function join(code) {
  const er = $('#j-err'); er.hidden = true;
  try {
    const r = await joinWithCode(store.authUser, code);
    store.pickBoard(r.hid);
    toast('הצטרפת! מנהל הלוח יכול לתת לך הרשאת עריכה');
  } catch (e) {
    if (e.message !== 'bad-code') console.error(e); // a mistyped code is the person's, not the app's
    er.hidden = false;
    er.textContent = e.message === 'bad-code' ? 'הקוד לא נכון. בדקו אותו ונסו שוב.' : 'ההצטרפות נכשלה. אם כבר הצטרפת ללוח הזה בעבר, בקשו מהמנהל להסיר אותך ולהצטרף מחדש.';
  }
}

function addKid() {
  const input = $('#kid-name'), n = input.value.trim();
  if (!n) { input.focus(); return; }
  input.value = ''; input.blur();
  const b = store.board;
  store.putConfig({ kids: [...b.kids, { id: 'g' + newId(), n, c: b.nextColor() }] });
}

async function importBackup(file) {
  try {
    const d = JSON.parse(await file.text());
    const events = eventsFromBackup(d.events);
    if (d.cfg) { const c = KidsBoard.fixCfg(d.cfg); store.putConfig({ fam: c.fam, rules: c.rules }); }
    if (await store.putEvents(events)) toast('יובאו ' + events.length + ' רישומים');
  } catch (e) { console.error(e); toast('הקובץ לא תקין'); }
}

export function listen() {
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a, v = t.dataset.v;
    if (OPEN[a]) { OPEN[a](t, ev, v); return; }
    if (store.gated) return;
    if (VIEW[a]) { VIEW[a](t, ev, v); return; }
    if (store.readOnly) return;
    if (EDIT[a]) { EDIT[a](t, ev, v); return; }
    formAction(a, v);
  });

  document.addEventListener('submit', ev => {
    ev.preventDefault();
    if (ev.target.id === 'joinf') { join($('#j-code').value); return; }
    if (ev.target.id === 'kidf') { if (!store.readOnly) addKid(); return; }
    submitForm();
  });

  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.tagName === 'SELECT') t.blur(); // a choice is made: let the screen update (it waits while a field has focus)
    if (t.id === 'fhol') { store.filters.hol = t.value; store.saveUI(); store.changed(); return; }
    if (t.id === 'f-date') { formDateChanged(); return; }
    if (t.id === 'imp' && t.files?.[0]) { importBackup(t.files[0]); t.value = ''; return; }
    if (t.dataset.rule) { store.putConfig({ ['rules.' + t.dataset.rule]: t.value }); return; }
    if (t.dataset.hann) { store.putConfig({ hanN: +t.value }); return; }
    if (t.dataset.role) { const id = t.dataset.role; setRole(store.hid, id, t.value).then(() => toast('ההרשאה עודכנה')).catch(e => store.failWrite(e)); return; }
    const m = t.id?.match(/^fn-(.+)$/); // a family's name
    if (m) {
      const name = t.value.trim();
      if (name && name !== currentName(m[1])) { t.blur(); store.putConfig(colorChange(m[1], { n: name })); }
    }
  });

  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('#ovl').innerHTML) closeForm(); });
}
