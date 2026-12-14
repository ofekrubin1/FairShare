// The add / edit sheet for one event.
import { TODAY, addDays, fridayOf, isFriday } from '../lib/dates.js';
import { HOLIDAYS, eveningCount, eveningOffset, hasEvenings, nightLabel, whenText } from '../lib/holidays.js';
import { CATEGORIES, WEDDING_STATUS, newId } from '../lib/events.js';
import { isFamily } from '../lib/board.js';
import { store } from '../store.js';
import { $, chip, closeSheet, esc, toast } from './dom.js';

/** The event being edited (plus err: which field to complain about), or null when the sheet is closed. */
let F = null;
export const formOpen = () => Boolean(F);

const named = () => F.cat !== 'hol' && F.cat !== 'shab'; // weddings, birthdays and other events have a name
function setHolidayDate() { F.date = addDays(store.board.nearestFirstDay(F.hol, TODAY), eveningOffset(F.hol, F.n)); }

export function openForm(e) {
  F = e ? { ...e, err: '' } : { id: null, cat: 'hol', hol: store.board.tracked(TODAY)[0]?.k || 'rh', n: 1, date: '', host: '', place: '', title: '', gift: '', status: 'invited', note: '', err: '' };
  if (!F.date) { if (F.cat === 'hol') setHolidayDate(); else F.date = TODAY; }
  draw();
}
/** Opens the sheet on one holiday occurrence: its record if logged, otherwise a new one with the rotation's guess. */
export function openOccurrence(k, n, date) {
  const b = store.board, e = b.actual(k, n, date);
  if (e) { openForm(e); return; }
  openForm({ id: null, cat: 'hol', hol: k, n, date, host: b.predict(k, n, date)?.h || '', place: '', title: '', gift: '', status: '', note: '' });
}
export function closeForm() { F = null; closeSheet(); }

const ERRORS = { title: 'כתבו שם לאירוע', date: 'בחרו תאריך', fri: 'זה לא יום שישי. לשבת בוחרים את יום שישי של אותו סוף שבוע' };
function errorHTML(field) {
  if (F.err !== field && !(field === 'date' && F.err === 'fri')) return '';
  const msg = F.err === 'host' ? (named() ? 'בחרו מאיזה צד' : 'בחרו איפה הייתם') : ERRORS[F.err];
  return '<p class="err">' + msg + '</p>';
}

function hostPickerHTML() {
  const b = store.board, hosts = ['A', 'B', 'home', 'oth'].filter(x => !(named() && x === 'home'));
  return '<label class="f">' + (named() ? 'מאיזה צד?' : 'איפה?') + '</label><div class="hostpick" style="--n:' + hosts.length + '">' +
    hosts.map(x => '<button type="button" class="chip fam" style="--c:' + b.hostColor(x) + '" data-a="fho" data-v="' + x + '" aria-pressed="' + (F.host === x) + '" title="' + esc(b.hostName(x)) + '"><i></i><span>' +
      esc(isFamily(x) ? b.short(x) : x === 'oth' ? 'אחר' : b.hostName(x)) + '</span></button>').join('') + '</div>' + errorHTML('host');
}

function draw() {
  if (!F) { closeSheet(); return; }
  const b = store.board, isHol = F.cat === 'hol', isShab = F.cat === 'shab', isNamed = named(), wed = F.cat === 'wed';
  let h = '<div class="ov" data-a="close"><form class="sheet" id="frm" role="dialog" aria-label="אירוע"><div style="display:flex;justify-content:space-between;align-items:center"><h2>' + (F.id ? 'עריכה' : 'אירוע חדש') + '</h2>' +
    '<button type="button" class="btn ghost" data-a="close" aria-label="סגירה">✕</button></div>';
  h += '<label class="f">מה?</label><div class="chips row1">' + CATEGORIES.map(c => chip('fc', c.k, F.cat, c.n)).join('') + '</div>';
  if (isHol) {
    h += '<label class="f">איזה חג?</label><div class="chips">' + HOLIDAYS.map(x => chip('fh', x.k, F.hol, x.n)).join('') + '</div>';
    if (hasEvenings(F.hol)) h += '<label class="f">' + (F.hol === 'han' ? 'איזה נר?' : 'איזה ערב?') + '</label><div class="chips">' +
      Array.from({ length: eveningCount(F.hol) }, (_, i) => chip('fn', i + 1, F.n || 1, F.hol === 'han' ? 'נר ' + (i + 1) : nightLabel(F.hol, i + 1))).join('') + '</div>';
    h += '<p class="note">' + whenText(F.hol, F.date) + '</p>';
    if (!F.id && !F.host) { const p = b.predict(F.hol, F.n || 1, F.date); if (p?.h) h += '<p class="note">לפי הסבב: ' + esc(b.atName(p.h)) + '</p>'; }
  }
  if (isNamed) h += '<label class="f" for="f-title">' + (wed ? 'של מי החתונה?' : 'מה האירוע?') + '</label><input class="in" id="f-title" value="' + esc(F.title) + '" placeholder="' + (wed ? 'למשל: נועה ואיתי' : 'למשל: ברית לאחיין') + '">' + errorHTML('title');
  if (!isHol) h += '<label class="f" for="f-date">תאריך' + (isShab ? ' (יום שישי)' : '') + '</label><input class="in" type="date" id="f-date" value="' + esc(F.date) + '">' + errorHTML('date');
  if (isNamed) h += '<label class="f" for="f-venue">' + (wed ? 'איפה החתונה?' : 'איפה האירוע?') + ' <span style="opacity:.7">(לא חובה)</span></label><input class="in" id="f-venue" value="' + esc(F.venue || '') + '" placeholder="' + (wed ? 'למשל: אולמי הגן, ראשון לציון' : 'למשל: בבית של סבתא') + '">';
  h += hostPickerHTML();
  if (F.host === 'oth') h += '<input class="in" id="f-place" style="margin-top:10px" value="' + esc(F.place) + '" placeholder="' + (isNamed ? 'למשל: חברים מהעבודה' : 'אצל מי / איפה?') + '">';
  if (wed) {
    if (F.date > TODAY) h += '<label class="f">סטטוס</label><div class="chips">' + WEDDING_STATUS.map(([v, n]) => chip('fst', v, F.status || 'invited', n)).join('') + '</div>';
    h += '<label class="f" for="f-gift">מתנה (₪, לא חובה)</label><input class="in" id="f-gift" inputmode="numeric" value="' + esc(F.gift) + '">';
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
      if (F.host === 'home' && v !== 'hol' && v !== 'shab') F.host = '';
    },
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
  F.err = isNamed && !F.title ? 'title' : !F.date ? 'date' : F.cat === 'shab' && !isFriday(F.date) ? 'fri' : !F.host ? 'host' : '';
  if (F.err) { draw(); $('.sheet .err')?.scrollIntoView({ block: 'center' }); return; }
  const { err, ...rest } = F;
  const e = {
    ...rest, id: F.id || newId(), ts: F.ts || Date.now(),
    hol: F.cat === 'hol' ? F.hol : '', n: F.cat === 'hol' ? (F.n || 1) : 1,
    place: F.host === 'oth' ? F.place : '', venue: isNamed ? (F.venue || '') : '',
    gift: F.gift ? String(F.gift).replace(/[^\d.]/g, '') : '', status: F.cat === 'wed' ? (F.status || 'invited') : '',
  };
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
