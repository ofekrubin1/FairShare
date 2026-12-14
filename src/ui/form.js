// The add / edit sheet for one event.
import { TODAY, addDays, fridayOf, isFriday } from '../lib/dates.js';
import { HOLIDAYS, eveningCount, eveningOffset, hasEvenings, nightLabel, whenText } from '../lib/holidays.js';
import { WEDDING_STATUS, newId } from '../lib/events.js';
import { isFamily } from '../lib/board.js';
import { store } from '../store.js';
import { $, chip, closeSheet, esc, toast } from './dom.js';

/** The event being edited (plus err: which field to complain about), or null when the sheet is closed.
    Parents' boards: guests = the child families coming; host = 'home' | 'oth' for birthdays and events. */
let F = null;
export const formOpen = () => Boolean(F);
const forParents = () => store.board.kind === 'parents';

const named = () => F.cat !== 'hol' && F.cat !== 'shab'; // weddings, birthdays and other events have a name
function setHolidayDate() { F.date = addDays(store.board.nearestFirstDay(F.hol, TODAY), eveningOffset(F.hol, F.n)); }

export function openForm(e) {
  F = e ? { guests: [], ...e, err: '' } : { id: null, cat: 'hol', hol: store.board.tracked(TODAY)[0]?.k || 'rh', n: 1, date: '', host: forParents() ? 'home' : '', place: '', title: '', gift: '', status: 'invited', note: '', guests: [], err: '' };
  if (!F.date) { if (F.cat === 'hol') setHolidayDate(); else F.date = TODAY; }
  draw();
}
/** Opens the sheet on one holiday occurrence: its record if logged, otherwise a new one with the rotation's guess. */
export function openOccurrence(k, n, date) {
  const b = store.board, e = b.actual(k, n, date);
  if (e) { openForm(e); return; }
  if (forParents()) { openForm({ id: null, cat: 'hol', hol: k, n, date, host: '', place: '', title: '', gift: '', status: '', note: '', guests: b.status({ k, n, date }).coming.map(x => x.kid.id) }); return; }
  openForm({ id: null, cat: 'hol', hol: k, n, date, host: b.predict(k, n, date)?.h || '', place: '', title: '', gift: '', status: '', note: '' });
}
export function closeForm() { F = null; closeSheet(); }

const ERRORS = { title: 'כתבו שם לאירוע', date: 'בחרו תאריך', fri: 'זה לא יום שישי. לשבת בוחרים את יום שישי של אותו סוף שבוע' };
function errorHTML(field) {
  if (F.err !== field && !(field === 'date' && F.err === 'fri')) return '';
  const msg = F.err === 'host' ? (named() ? 'בחרו מאיזה צד' : 'בחרו איפה הייתם') : F.err === 'title' && F.cat === 'bday' ? 'כתבו למי חוגגים' : ERRORS[F.err];
  return '<p class="err">' + msg + '</p>';
}

function hostPickerHTML() {
  const b = store.board, hosts = ['A', 'B', 'home', 'oth'].filter(x => !(named() && x === 'home'));
  return '<label class="f">' + (named() ? 'מאיזה צד?' : 'איפה?') + '</label><div class="hostpick" style="--n:' + hosts.length + '">' +
    hosts.map(x => '<button type="button" class="chip fam" style="--c:' + b.hostColor(x) + '" data-a="fho" data-v="' + x + '" aria-pressed="' + (F.host === x) + '" title="' + esc(b.hostName(x)) + '"><i></i><span>' +
      esc(isFamily(x) ? b.short(x) : x === 'oth' ? 'אחר' : b.hostName(x)) + '</span></button>').join('') + '</div>' + errorHTML('host');
}

/** Parents: which child families come, and (birthdays, events) where it is. */
function parentsWhoHTML() {
  const b = store.board, isNamed = named();
  let h = '';
  if (isNamed) {
    h += '<label class="f">איפה?</label><div class="hostpick" style="--n:2">' + [['home', 'אצלנו'], ['oth', 'במקום אחר']].map(([v, n]) =>
      '<button type="button" class="chip fam" style="--c:' + (v === 'home' ? b.cfg.hosts.c : 'var(--oth)') + '" data-a="fho" data-v="' + v + '" aria-pressed="' + (F.host === v) + '"><i></i><span>' + n + '</span></button>').join('') + '</div>' + errorHTML('host');
    if (F.host === 'oth') h += '<input class="in" id="f-place" style="margin-top:10px" value="' + esc(F.place) + '" placeholder="למשל: אצל דנה ורון">';
  }
  h += '<label class="f">' + (isNamed ? 'מי מהילדים מגיע? <span style="opacity:.7">(לא חובה)</span>' : 'מי מגיע אלינו?') + '</label>';
  h += b.kids.length ? '<div class="chips">' + b.kids.map(k => chip('fg', k.id, F.guests.includes(k.id) ? k.id : '', esc(k.n), k.c)).join('') + '</div>' +
    (F.cat === 'hol' ? '<p class="note">מי שלא מסומן: אצל המחותנים</p>' : '') : '<p class="note">עוד לא הוספתם את המשפחות של הילדים (בהגדרות)</p>';
  return h;
}

function draw() {
  if (!F) { closeSheet(); return; }
  const b = store.board, isHol = F.cat === 'hol', isShab = F.cat === 'shab', isNamed = named(), wed = F.cat === 'wed';
  let h = '<div class="ov" data-a="close"><form class="sheet" id="frm" role="dialog" aria-label="אירוע"><div style="display:flex;justify-content:space-between;align-items:center"><h2>' + (F.id ? 'עריכה' : 'אירוע חדש') + '</h2>' +
    '<button type="button" class="btn ghost" data-a="close" aria-label="סגירה">✕</button></div>';
  h += '<div class="chips row1" role="group" aria-label="מה?">' + b.categories.map(c => chip('fc', c.k, F.cat, c.n)).join('') + '</div>';
  if (isHol) {
    h += '<label class="f">איזה חג?</label><div class="chips">' + HOLIDAYS.map(x => chip('fh', x.k, F.hol, x.n)).join('') + '</div>';
    if (hasEvenings(F.hol)) h += '<label class="f">' + (F.hol === 'han' ? 'איזה נר?' : 'איזה ערב?') + '</label><div class="chips">' +
      Array.from({ length: eveningCount(F.hol) }, (_, i) => chip('fn', i + 1, F.n || 1, F.hol === 'han' ? 'נר ' + (i + 1) : nightLabel(F.hol, i + 1))).join('') + '</div>';
    let rot = '';
    if (forParents()) { if (!F.id) { const s = b.status({ k: F.hol, n: F.n || 1, date: F.date }); if (s.coming.length) rot = 'לפי הסבב: ' + s.coming.map(x => x.kid.n).join(', '); } }
    else if (!F.id && !F.host) { const p = b.predict(F.hol, F.n || 1, F.date); if (p?.h) rot = 'לפי הסבב: ' + b.atName(p.h); }
    h += '<p class="note">' + whenText(F.hol, F.date) + (rot ? ' · ' + esc(rot) : '') + '</p>';
  }
  const parents = forParents();
  // A birthday asks whom it is for: the lists show "יום הולדת ל…" (board.title).
  const bday = F.cat === 'bday';
  if (isNamed) h += '<label class="f" for="f-title">' + (wed ? 'של מי החתונה?' : bday ? 'למי חוגגים?' : 'מה האירוע?') + '</label><input class="in" id="f-title" value="' + esc(F.title) + '" placeholder="' + (wed ? 'למשל: נועה ואיתי' : bday ? (parents ? 'למשל: נועם, בן 5' : 'למשל: סבתא רחל, 80') : parents ? 'למשל: ארוחה לכבוד סבתא' : 'למשל: ברית לאחיין') + '">' + errorHTML('title');
  // Two short fields share a row, so the whole sheet fits one phone screen.
  const dateField = '<div><label class="f" for="f-date">תאריך' + (isShab ? ' (יום שישי)' : '') + '</label><input class="in" type="date" id="f-date" value="' + esc(F.date) + '"></div>';
  const venueField = isNamed && !parents ? '<div><label class="f" for="f-venue">איפה? <span style="opacity:.7">(לא חובה)</span></label><input class="in" id="f-venue" value="' + esc(F.venue || '') + '" placeholder="' + (wed ? 'למשל: אולמי הגן' : 'למשל: אצל סבתא') + '"></div>' : '';
  if (!isHol) h += (venueField ? '<div class="frow">' + dateField + venueField + '</div>' : dateField) + errorHTML('date');
  if (parents) h += parentsWhoHTML();
  else {
    h += hostPickerHTML();
    if (F.host === 'oth') h += '<input class="in" id="f-place" style="margin-top:10px" value="' + esc(F.place) + '" placeholder="' + (isNamed ? 'למשל: חברים מהעבודה' : 'אצל מי / איפה?') + '">';
  }
  if (wed) {
    const gift = '<div class="fgift"><label class="f" for="f-gift">מתנה ₪</label><input class="in" id="f-gift" inputmode="numeric" placeholder="לא חובה" value="' + esc(F.gift) + '"></div>';
    // Whether we are coming: always asked (a new wedding starts on today's date, and it was hidden until a later date was picked).
    h += '<label class="f">מגיעים?</label><div class="chips stat">' + WEDDING_STATUS.map(([v, n]) => chip('fst', v, F.status || 'invited', n)).join('') + '</div>' + gift;
  }
  h += '<div class="acts">' + (F.id ? '<button type="button" class="btn danger" data-a="del">מחיקה</button>' : '') + '<button class="btn" type="submit">שמירה</button></div></form></div>';
  const y = $('.sheet')?.scrollTop || 0;
  $('#ovl').innerHTML = h;
  $('.sheet').scrollTop = y;
}

/** Copies typed fields into F (the sheet is redrawn on every choice). */
function read() { for (const k of ['title', 'date', 'place', 'gift', 'venue']) { const el = $('#f-' + k); if (el) F[k] = el.value.trim(); } }

/** Sheet buttons. Returns true when the action belonged to the sheet. */
export function formAction(a, v) {
  if (!F) return false;
  const handlers = {
    fc() { // category
      const was = F.cat; F.cat = v;
      if (v === 'hol') { F.n = 1; setHolidayDate(); }
      else if (v === 'shab') { if (!isFriday(F.date)) F.date = fridayOf(TODAY); }
      else if (was === 'hol' && !F.id) F.date = TODAY;
      if (v !== 'wed') F.gift = '';
      if (v === 'hol' || v === 'shab') F.title = '';
      if (F.host === 'home' && v !== 'hol' && v !== 'shab' && !forParents()) F.host = '';
      if (forParents() && !F.host) F.host = 'home';
    },
    fg() { F.guests = F.guests.includes(v) ? F.guests.filter(x => x !== v) : [...F.guests, v]; },
    fh() { F.hol = v; F.n = 1; setHolidayDate(); if (!F.id) F.host = ''; },
    fn() { F.n = +v; setHolidayDate(); },
    fho() { F.host = v; },
    fst() { F.status = v; },
  };
  if (a === 'del') {
    const old = store.board.events[F.id];
    closeForm(); store.deleteEvent(old.id); toast('נמחק', () => store.putEvent(old));
    return true;
  }
  if (!handlers[a]) return false;
  read(); F.err = '';
  handlers[a]();
  draw();
  return true;
}

export function submitForm() {
  if (!F) return;
  read();
  const isNamed = named();
  const needsHost = forParents() ? isNamed : true;
  F.err = isNamed && !F.title ? 'title' : !F.date ? 'date' : F.cat === 'shab' && !isFriday(F.date) ? 'fri' : needsHost && !F.host ? 'host' : '';
  if (F.err) { draw(); $('.sheet .err')?.scrollIntoView({ block: 'center' }); return; }
  const { err, ...rest } = F;
  const e = {
    ...rest, id: F.id || newId(), ts: F.ts || Date.now(),
    hol: F.cat === 'hol' ? F.hol : '', n: F.cat === 'hol' ? (F.n || 1) : 1,
    place: F.host === 'oth' ? F.place : '', venue: isNamed ? (F.venue || '') : '',
    gift: F.gift ? String(F.gift).replace(/[^\d.]/g, '') : '', status: F.cat === 'wed' ? (F.status || 'invited') : '',
  };
  if (forParents()) {
    // A holiday or Friday dinner: everyone not coming is elsewhere. Birthdays and events: only who comes.
    const kids = store.board.kids.map(k => k.id);
    e.guests = [...F.guests];
    e.away = F.cat === 'hol' ? kids.filter(id => !e.guests.includes(id)) : [];
    if (!isNamed) e.host = '';
  } else { delete e.guests; }
  const isNew = !F.id;
  closeForm();
  store.putEvent(e);
  toast(isNew ? 'נשמר: ' + store.board.title(e) : 'העדכון נשמר');
}

/** The date field: complain right away when a Shabbat is not on a Friday. */
export function formDateChanged() {
  if (!F) return;
  read();
  const bad = F.cat === 'shab' && !isFriday(F.date);
  if (bad !== (F.err === 'fri')) { F.err = bad ? 'fri' : ''; draw(); }
}
