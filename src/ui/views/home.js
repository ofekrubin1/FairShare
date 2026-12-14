// The plan tab (תכנון): the next holiday card, this Shabbat, coming holidays and weddings.
import { TODAY, byDate, dayMonth, daysBetween, nextFridays, yearOf } from '../../lib/dates.js';
import { HOLIDAY, gatheringDate, nightLabel, whenText } from '../../lib/holidays.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';
import { eventRow, occurrenceRow } from './rows.js';

/** The home screen fits a phone without scrolling much: a month of weekends, a few holidays. */
export const WEEKENDS = 4, HOLIDAY_ROWS = 4;

const occData = o => 'data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '"';

/** The big card at the top: the next holiday in the rotation. */
export function heroHTML() {
  const b = store.board;
  const o = b.tracked(TODAY)[0];
  if (!o) return '<div class="hero"><small>אין חגים בסבב בשנה הקרובה</small></div>';
  const h = HOLIDAY[o.k], st = b.status(o);

  const past = b.occ.filter(x => x.k === o.k && x.n === o.n && x.date < o.date).slice(-4);
  const strip = past.map(x => {
    const a = b.actual(x.k, x.n, x.date);
    return '<span' + (a ? '' : ' class="unk"') + '><b style="--c:' + (a ? b.hostColor(a.host) : 'var(--line)') + '">' + esc(a ? b.hostLabel(a.host, a) : 'לא ידוע') + '</b>' + yearOf(x.date) + '</span>';
  }).join('');

  const days = daysBetween(TODAY, gatheringDate(o.k, o.date));
  const countdown = days <= 1 ? '<div class="cd"><b>' + (days <= 0 ? 'הערב' : 'מחר') + '</b></div>' : '<div class="cd"><b>' + days + '</b><span>ימים</span></div>';

  let btns;
  if (st?.done) btns = '<span class="saved">נשמר ביומן</span><button class="btn ghost edit-only" data-a="edit" data-id="' + esc(st.e.id) + '">שינוי</button>';
  else if (st?.h) btns = '<button class="btn edit-only" data-a="confirm" ' + occData(o) + ' data-h="' + st.h + '">לאשר: ' + esc(b.atName(st.h)) + '</button><button class="btn ghost edit-only" data-a="occ" ' + occData(o) + '>בחירה אחרת</button>';
  else btns = '<button class="btn edit-only" data-a="occ" ' + occData(o) + '>לבחור איפה נהיה</button>';

  const sub = h.parts ? nightLabel(o.k, o.n) + ' · ' : h.sub ? h.sub + ' · ' : '';
  return '<div class="hero" style="--c:' + (st?.h ? b.hostColor(st.h) : 'var(--acc)') + '"><div class="hhead"><div><span class="kick">החג הבא</span><h2>' + h.n + '</h2><div class="when">' + sub + whenText(o.k, o.date) + '</div></div>' + countdown + '</div>' +
    '<div class="hbox"><div class="hlab">' + (st?.done ? 'התכנון שנקבע' : 'לפי הסבב') + '</div>' +
    '<div class="host"><i></i>' + (st?.h ? esc(b.atName(st.h, st.e)) : 'עוד לא ידוע') + '</div>' +
    (st?.done ? '' : '<div class="why">' + esc(st?.why || '') + '</div>') + '</div>' +
    (past.some(x => b.actual(x.k, x.n, x.date)) ? '<div class="hlab">בשנים הקודמות</div><div class="strip">' + strip + '</div>' : '') +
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
  const first = b.tracked(TODAY)[0];
  const coming = b.upcoming(TODAY, 14).filter(o => o !== first && b.rule(o.k, o.n) !== 'none').slice(0, HOLIDAY_ROWS);
  const weddings = b.list.filter(e => e.cat === 'wed' && e.date >= TODAY).sort(byDate).slice(0, 3);
  return (b.cfg.demo ? '<p class="demo">מוצגים נתוני דוגמה. אפשר למחוק אותם במסך ההגדרות.</p>' : '') +
    weekendsHTML() +
    '<section><div class="sh"><h3>החגים הבאים</h3><button class="link" data-a="table">טבלת כל השנים</button></div><div class="card">' +
    (coming.length ? coming.map(occurrenceRow).join('') : '<p class="note">אין עוד חגים בסבב בשנה הקרובה</p>') + '</div></section>' +
    '<section><div class="sh"><h3>חתונות קרובות</h3><button class="link" data-a="weds">כל החתונות</button></div><div class="card">' +
    (weddings.length ? weddings.map(eventRow).join('') : '<p class="note" style="margin:12px 0">אין חתונות קרובות</p>') + '</div></section>';
}

export function emptyHTML() {
  return '<div class="empty" style="padding-top:40px"><h3>עוד אין רישומים</h3><p>מסמנים איפה הייתם בחגים של השנים האחרונות, והסבב ממשיך משם. אפשר גם לטעון נתוני דוגמה כדי לראות איך זה נראה.</p>' +
    '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap" class="edit-only"><button class="btn" data-a="setup" data-v="2">השלמת היסטוריה</button><button class="btn ghost" data-a="demo">טעינת נתוני דוגמה</button><button class="btn ghost" data-a="tab" data-v="set">הגדרת משפחות</button></div></div>';
}
