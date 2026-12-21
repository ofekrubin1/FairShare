// The plan tab (תכנון): the next holiday card, this Shabbat, coming holidays and weddings.
import { TODAY, byDate, dayMonth, daysBetween, fmtShort, nextFridays, yearOf } from '../../lib/dates.js';
import { HOLIDAY, gatheringDate, nightLabel, whenText } from '../../lib/holidays.js';
import { store } from '../../store.js';
import { SAMPLE_DATA, esc } from '../dom.js';
import { swipeHint, swipeRow } from './rows.js';

/** The home screen fits a phone without scrolling much: the next holidays, a month of weekends. */
export const WEEKENDS = 4, HOLIDAY_CARDS = 3;

const occData = o => 'data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '"';

/** The next holidays in the rotation as compact cards to swipe: the card in view stands out, the next one
    peeks in smaller, and a dot per card shows where you are. card(o, i, compact) = one card. */
export function nextHTML(next, card) {
  if (next.length < 2) return card(next[0], 0, false);
  return '<div class="nexthd"><span>החגים הבאים</span><button class="link" data-a="table">טבלת כל השנים</button></div>' +
    '<div class="heros">' + next.map((o, i) => card(o, i, true)).join('') + '</div>' +
    '<div class="hdots">' + next.map((o, i) => '<button data-a="hgo" data-v="' + i + '" aria-label="' + esc(HOLIDAY[o.k].n) + ', חג ' + (i + 1) + ' מתוך ' + next.length + '"' + (i ? '' : ' class="on"') + '></button>').join('') + '</div>';
}

/** The card's title: the holiday, and which evening when it has several (each evening rotates on its own). */
export function heroHead(o, i) {
  const h = HOLIDAY[o.k];
  const part = h.parts ? '<span class="part">' + nightLabel(o.k, o.n) + '</span>' : '';
  return '<div class="hhead"><div><span class="kick">' + (['החג הבא', 'אחר כך', 'ואז'][i] || 'בהמשך') + '</span><h2>' + h.n + part + '</h2><div class="when">' + (h.sub ? h.sub + ' · ' : '') + whenText(o.k, o.date) + '</div></div>' + countdownHTML(o) + '</div>';
}

export function countdownHTML(o) {
  const days = daysBetween(TODAY, gatheringDate(o.k, o.date));
  // A small calendar page: a coloured band on top, the count below.
  return days <= 1 ? '<div class="cd"><i>בקרוב</i><b class="w">' + (days <= 0 ? 'הערב' : 'מחר') + '</b></div>' : '<div class="cd"><i>עוד</i><b>' + days + '</b><span>ימים</span></div>';
}

/** The cards at the top: the next holidays in the rotation. */
export function heroHTML() {
  const b = store.board, next = b.tracked(TODAY).slice(0, HOLIDAY_CARDS);
  if (!next.length) return '<div class="hero"><small>אין חגים בסבב בשנה הקרובה</small></div>';
  return nextHTML(next, heroCard);
}

/** compact: in the row of cards, without the past years (the table has them). */
function heroCard(o, i, compact) {
  const b = store.board, st = b.status(o);

  const past = b.occ.filter(x => x.k === o.k && x.n === o.n && x.date < o.date).slice(-4);
  const strip = past.map(x => {
    const a = b.actual(x.k, x.n, x.date);
    return '<span' + (a ? '' : ' class="unk"') + '><b style="--c:' + (a ? b.hostColor(a.host) : 'var(--line)') + '">' + esc(a ? b.hostLabel(a.host, a) : 'לא ידוע') + '</b>' + yearOf(x.date) + '</span>';
  }).join('');

  let btns;
  if (st?.done) btns = '<span class="saved">נשמר ביומן</span><button class="btn ghost edit-only" data-a="edit" data-id="' + esc(st.e.id) + '">שינוי</button>';
  else if (st?.h) btns = '<button class="btn edit-only" data-a="confirm" ' + occData(o) + ' data-h="' + st.h + '">לאשר: ' + esc(b.atName(st.h)) + '</button><button class="btn ghost edit-only" data-a="occ" ' + occData(o) + '>שינוי</button>';
  else btns = '<button class="btn edit-only" data-a="occ" ' + occData(o) + '>לבחור איפה נהיה</button>';

  return '<div class="hero' + (compact && !i ? ' on' : '') + '" style="--c:' + (st?.h ? b.hostColor(st.h) : 'var(--acc)') + '">' + heroHead(o, i) +
    '<div class="hbox"><div class="hlab">' + (st?.done ? 'התכנון שנקבע' : 'לפי הסבב') + '</div>' +
    '<div class="host"><i></i>' + (st?.h ? esc(b.atName(st.h, st.e)) : 'עוד לא ידוע') + '</div>' +
    (st?.done ? '' : '<div class="why">' + esc(st?.why || '') + '</div>') + '</div>' +
    (!compact && past.some(x => b.actual(x.k, x.n, x.date)) ? '<div class="hlab">בשנים הקודמות</div><div class="strip">' + strip + '</div>' : '') +
    '<div class="hbtns">' + btns + '</div></div>';
}

/** The coming four weekends, one tap each (tap again to clear), and this year's balance. */
function weekendsHTML() {
  const b = store.board, ro = store.readOnly;
  const label = h => esc(h === 'home' ? 'בבית' : b.short(h));
  const rows = nextFridays(TODAY, WEEKENDS).map((fr, i) => {
    const cur = b.list.find(e => e.cat === 'shab' && e.date === fr);
    const btns = ['A', 'B', 'home'].map(h => '<button ' + (ro ? 'disabled ' : '') + 'style="--c:' + b.hostColor(h) + '" aria-pressed="' + (cur?.host === h) + '" data-a="shab" data-h="' + h + '" data-d="' + fr +
      '" aria-label="' + esc('שבת ' + dayMonth(fr) + ': ' + b.atName(h)) + '"><i></i>' + label(h) + '</button>').join('');
    const other = cur?.host === 'oth' ? '<span class="wo" title="' + esc(b.hostName('oth', cur)) + '">' + esc(b.hostName('oth', cur)) + '</span>' : '';
    return '<div class="wk"><span class="wd"><b>' + dayMonth(fr) + '</b><small>' + (i === 0 ? 'השבוע' : 'שישי') + '</small></span><div class="quick sm">' + btns + '</div>' + other + '</div>';
  }).join('');

  const Y = yearOf(TODAY), done = b.list.filter(e => e.cat === 'shab' && yearOf(e.date) === Y && e.date <= TODAY);
  const count = { A: 0, B: 0, home: 0, oth: 0 };
  done.forEach(e => { count[e.host] = (count[e.host] || 0) + 1; });
  const total = done.length || 1;
  const balance = done.length
    ? '<div class="bal">' + ['A', 'B', 'home', 'oth'].filter(h => count[h]).map(h => '<div style="--c:' + b.hostColor(h) + ';width:' + (count[h] / total * 100) + '%"></div>').join('') + '</div>' +
      '<div class="legend"><span>שבתות ב־' + Y + ':</span>' + ['A', 'B', 'home'].map(h => '<span><b style="--c:' + b.hostColor(h) + '">' + label(h) + '</b> ' + (count[h] || 0) + '</span>').join('') + '</div>'
    : '';
  return '<section><div class="sh"><h3>סופי השבוע הקרובים</h3></div><div class="card pad wks">' + rows + balance + '</div></section>';
}

export function homeHTML() {
  const b = store.board;
  // Weddings, birthdays and other events alike; each row says which it is.
  const events = b.list.filter(e => EVENT_KINDS.includes(e.cat) && e.date >= TODAY).sort(byDate).slice(0, 4);
  return (b.cfg.demo ? '<p class="demo">מוצגים נתוני דוגמה. אפשר למחוק אותם במסך ההגדרות.</p>' : '') +
    fillTipHTML() + weekendsHTML() +
    '<section><div class="sh"><h3>אירועים קרובים</h3><button class="link" data-a="events">כל האירועים</button></div>' + (events.length ? swipeHint() : '') + '<div class="card">' +
    (events.length ? events.map(swipeRow).join('') : '<p class="note" style="margin:12px 0">אין אירועים קרובים. חתונה, יום הולדת או אירוע אחר מוסיפים בכפתור +</p>') + '</div></section>';
}

/** Few past holidays marked yet (6 or fewer): a card on the home screen that opens the history grid.
    ✕ hides it for good on this device (per board). Viewers cannot fill it in, so they never see it. */
/** The kinds of event shown under אירועים קרובים ('oth' is an old name of 'fam'). */
const EVENT_KINDS = ['wed', 'bday', 'fam', 'oth'];
const TIP_KEY = hid => 'fairshare.nofill.' + hid;
export const FILL_ENOUGH = 6;
export function fillTipHTML() {
  const b = store.board;
  if (store.readOnly) return '';
  try { if (localStorage.getItem(TIP_KEY(store.hid))) return ''; } catch { /* private mode */ }
  if (b.list.filter(e => e.cat === 'hol' && e.date < TODAY).length > FILL_ENOUGH) return '';
  const parents = b.kind === 'parents', empty = !b.list.length;
  // One slim row: an icon, a short line (and sample data while nothing is logged), a small button, ✕.
  return '<section class="edit-only"><div class="tip"><span class="tipi" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/></svg></span>' +
    '<span class="tipt"><b>' + (parents ? 'מי הגיע אליכם בחגים האחרונים?' : 'איפה הייתם בחגים האחרונים?') + '</b>' +
    (empty && SAMPLE_DATA ? '<span>או <button class="link" data-a="demo">לטעון נתוני דוגמה</button></span>' : '<span>כדי שהסבב יידע של מי התור</span>') + '</span>' +
    '<button class="btn sm" data-a="setup" data-v="2">למילוי</button>' +
    '<button class="tipx" data-a="nofill" aria-label="לא להציג את זה יותר">✕</button></div></section>';
}
export function hideFillTip() { try { localStorage.setItem(TIP_KEY(store.hid), '1'); } catch { /* private mode */ } }
