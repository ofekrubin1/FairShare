// What every button does. Buttons carry data-a (the action) and data-v (its value).
import { configured, login, logout, createHousehold, joinWithCode, setRole, removeMember, rotateCode } from '../firebase.js';
import { TODAY } from '../lib/dates.js';
import { KidsBoard } from '../lib/board.js';
import { eventsFromBackup, newEvent } from '../lib/events.js';
import { kidsDemo } from '../lib/demo.js';
import { store } from '../store.js';
import { $, closeSheet, scrollTop, showSheet, toast } from './dom.js';
import { closeForm, formAction, formDateChanged, openForm, openOccurrence, submitForm } from './form.js';
import { shareText } from './views/settings.js';

const goTo = (tab, filters) => { store.tab = tab; if (filters) Object.assign(store.filters, filters); store.saveUI(); store.changed(); scrollTop(); };

/* ---------- allowed to everyone, even before joining a board ---------- */
const OPEN = {
  close(t, ev) { if (t.classList.contains('ov') && ev.target !== t) return; closeForm(); },
  login(t) {
    if (!configured) { toast('האפליקציה עוד לא מחוברת ל־Firebase'); return; }
    t.disabled = true;
    login().catch(e => { console.error(e); if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') toast('ההתחברות לא הצליחה, נסו שוב'); })
      .finally(() => { t.disabled = false; });
  },
  logout() { logout(); },
  create(t) {
    t.disabled = true;
    createHousehold(store.authUser, KidsBoard.fixCfg({}))
      .then(hid => { store.tab = 'set'; store.saveUI(); store.openBoard(hid); toast('הלוח נפתח! מתחילים מהשמות של שתי המשפחות'); })
      .catch(err => { t.disabled = false; store.failWrite(err); });
  },
};

/* ---------- looking around (view-only members too) ---------- */
const VIEW = {
  tab(t, ev, v) { goTo(v); },
  lview(t, ev, v) { store.filters.view = v; store.saveUI(); store.changed(); },
  fcat(t, ev, v) { Object.assign(store.filters, { cat: v, hol: 'all' }); store.shabbatMonths = 1; store.saveUI(); store.changed(); },
  shmore() { store.shabbatMonths += 3; store.changed(); },
  fwed(t, ev, v) { store.filters.wed = v; store.saveUI(); store.changed(); },
  weds() { goTo('log', { view: 'list', cat: 'wed', wed: 'up' }); },
  table() { goTo('log', { view: 'table' }); },
  copycode() { navigator.clipboard?.writeText(shareText()).then(() => toast('ההזמנה הועתקה'), () => toast('ההעתקה נחסמה בדפדפן')); },
};

/* ---------- changes (admins and editors) ---------- */
const EDIT = {
  new() { openForm(); },
  edit(t) { openForm(store.board.events[t.dataset.id]); },
  occ(t) { openOccurrence(t.dataset.k, +t.dataset.n || 1, t.dataset.d); },
  confirm(t) {
    const e = newEvent({ cat: 'hol', hol: t.dataset.k, n: +t.dataset.n || 1, date: t.dataset.d, host: t.dataset.h });
    store.putEvent(e); toast('נשמר ביומן', () => store.deleteEvent(e.id));
  },
  shab(t) { // this Shabbat, one tap
    const d = t.dataset.d, h = t.dataset.h, cur = store.board.list.find(e => e.cat === 'shab' && e.date === d);
    store.putEvent(cur ? { ...cur, host: h, place: '' } : newEvent({ cat: 'shab', date: d, host: h }));
    toast('נשמר: שבת ' + store.board.atName(h));
  },
  colopen(t, ev, v) { store.colorOpen = store.colorOpen === v ? null : v; store.changed(); },
  col(t, ev, v) { const h = t.dataset.h, b = store.board; store.colorOpen = null; store.putConfig({ fam: { ...b.cfg.fam, [h]: { ...b.fam(h), c: v } } }); },
  mkcode() { if (!store.isAdmin) return; rotateCode(store.hid, store.board.cfg.code).then(() => toast('נוצר קוד חדש. הקוד הקודם כבר לא עובד')).catch(e => store.failWrite(e)); },
  rmmem(t) { removeMember(store.hid, t.dataset.id).then(() => toast('המשתתף הוסר')).catch(e => store.failWrite(e)); },
  async demo() {
    const { cfg, events } = kidsDemo(store.board.occ, TODAY);
    store.putConfig(cfg);
    if (await store.putEvents(events)) toast('נטענו ' + events.length + ' רישומים לדוגמה');
  },
  wipe() {
    closeForm();
    showSheet('<div class="sheet"><h2>למחוק הכל?</h2><p>כל הרישומים וההגדרות יימחקו לכל המשתתפים. אי אפשר לבטל.</p><div class="acts"><button class="btn ghost" data-a="close">ביטול</button><button class="btn danger" data-a="wipeok">מחיקה</button></div></div>');
  },
  async wipeok() {
    closeSheet();
    store.putConfig({ fam: KidsBoard.defaults().fam, rules: {}, demo: false });
    if (await store.deleteAllEvents()) toast('כל הנתונים נמחקו');
  },
};

async function join(code) {
  const er = $('#j-err'); er.hidden = true;
  try {
    const r = await joinWithCode(store.authUser, code);
    store.openBoard(r.hid);
    toast('הצטרפת! מנהל הלוח יכול לתת לך הרשאת עריכה');
  } catch (e) {
    console.error(e);
    er.hidden = false;
    er.textContent = e.message === 'bad-code' ? 'הקוד לא נכון. בדקו אותו ונסו שוב.' : 'ההצטרפות נכשלה. אם כבר הצטרפת ללוח הזה בעבר, בקשו מהמנהל להסיר אותך ולהצטרף מחדש.';
  }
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
    if (store.needsBoard) return;
    if (VIEW[a]) { VIEW[a](t, ev, v); return; }
    if (store.readOnly) return;
    if (EDIT[a]) { EDIT[a](t, ev, v); return; }
    formAction(a, v);
  });

  document.addEventListener('submit', ev => {
    ev.preventDefault();
    if (ev.target.id === 'joinf') { join($('#j-code').value); return; }
    submitForm();
  });

  document.addEventListener('change', ev => {
    const t = ev.target, b = store.board;
    if (t.id === 'fhol') { store.filters.hol = t.value; store.saveUI(); store.changed(); return; }
    if (t.id === 'f-date') { formDateChanged(); return; }
    if (t.id === 'imp' && t.files?.[0]) { importBackup(t.files[0]); t.value = ''; return; }
    if (t.dataset.rule) { store.putConfig({ rules: { ...b.cfg.rules, [t.dataset.rule]: t.value } }); return; }
    if (t.dataset.hann) { store.putConfig({ hanN: +t.value }); return; }
    if (t.dataset.role) { const id = t.dataset.role; t.blur(); setRole(store.hid, id, t.value).then(() => toast('ההרשאה עודכנה')).catch(e => store.failWrite(e)); return; }
    const m = t.id?.match(/^fn-(A|B)$/);
    if (m) {
      const name = t.value.trim();
      if (name && name !== b.fam(m[1]).n) { t.blur(); store.putConfig({ fam: { ...b.cfg.fam, [m[1]]: { ...b.fam(m[1]), n: name } } }); }
    }
  });

  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('#ovl').innerHTML) closeForm(); });
}
