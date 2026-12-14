// The hosting parents' home tab (אצלנו): who comes for the next holiday, this Friday's dinner,
// coming holidays, birthdays and events.
import { TODAY, byDate, dayMonth, daysBetween, nextFridays, yearOf } from '../../lib/dates.js';
import { HOLIDAY, gatheringDate, nightLabel, whenText } from '../../lib/holidays.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';
import { eventRow, occurrenceRow } from './rows.js';
import { HOLIDAY_ROWS, WEEKENDS } from './home.js';

const occData = o => 'data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '"';
/** A child family as a small tag. state: in (coming), plan (expected to come), out (elsewhere), unk (not known). */
export const kidTag = (kid, state) => '<span class="ktag ' + state + '" style="--c:' + kid.c + '"><i></i>' + esc(kid.n) + '</span>';

function countdownHTML(o) {
  const days = daysBetween(TODAY, gatheringDate(o.k, o.date));
  return days <= 1 ? '<div class="cd"><b>' + (days <= 0 ? 'הערב' : 'מחר') + '</b></div>' : '<div class="cd"><b>' + days + '</b><span>ימים</span></div>';
}

export function parentsHeroHTML() {
  const b = store.board, c = b.cfg.hosts.c;
  if (!b.kids.length) {
    return '<div class="hero" style="--c:' + c + '"><span class="kick">מתחילים</span><h2>מי הילדים?</h2>' +
      '<div class="why">מוסיפים את המשפחות של הילדים, ואז רואים מי מגיע אליכם בכל חג.</div><div class="hbtns"><button class="btn edit-only" data-a="setup" data-v="1">הוספת הילדים</button></div></div>';
  }
  const o = b.tracked(TODAY)[0];
  if (!o) return '<div class="hero"><small>אין חגים בסבב בשנה הקרובה</small></div>';
  const h = HOLIDAY[o.k], s = b.status(o);
  const sub = h.parts ? nightLabel(o.k, o.n) + ' · ' : h.sub ? h.sub + ' · ' : '';
  const head = !s.coming.length ? (s.unknown.length === s.kids.length ? 'עוד לא ידוע' : 'אף אחד מהילדים')
    : s.coming.length === s.kids.length ? 'כל הילדים אצלנו' : s.coming.length + ' מתוך ' + s.kids.length + ' משפחות אצלנו';
  const group = (label, list, state) => list.length ? '<div class="hlab">' + label + '</div><div class="ktags">' + list.map(x => kidTag(x.kid, state(x))).join('') + '</div>' : '';
  const why = s.done ? '' : [...new Set(s.kids.map(x => x.why).filter(Boolean))].length === 1 ? s.kids.find(x => x.why).why : 'לפי הסבב של כל משפחה';

  let btns;
  if (s.done) btns = '<span class="saved">נשמר ביומן</span><button class="btn ghost edit-only" data-a="occ" ' + occData(o) + '>שינוי</button>';
  else if (s.coming.length || s.away.length) btns = '<button class="btn edit-only" data-a="pconfirm" ' + occData(o) + '>לאשר את הרשימה</button><button class="btn ghost edit-only" data-a="occ" ' + occData(o) + '>עריכה</button>';
  else btns = '<button class="btn edit-only" data-a="occ" ' + occData(o) + '>לסמן מי מגיע</button>';

  return '<div class="hero" style="--c:' + c + '"><div class="hhead"><div><span class="kick">החג הבא</span><h2>' + h.n + '</h2><div class="when">' + sub + whenText(o.k, o.date) + '</div></div>' + countdownHTML(o) + '</div>' +
    '<div class="hbox"><div class="hlab">' + (s.done ? 'מה שנקבע' : 'לפי הסבב') + '</div><div class="host"><i></i>' + head + '</div>' + (why ? '<div class="why">' + esc(why) + '</div>' : '') + '</div>' +
    group(s.done ? 'מגיעים' : 'צפויים להגיע', s.coming, x => x.done ? 'in' : 'plan') +
    group('אצל המחותנים', s.away, () => 'out') +
    group('עוד לא ידוע', s.unknown, () => 'unk') +
    '<div class="hbtns">' + btns + '</div></div>';
}

/** "דנה ורון" → "דנה": one line per weekend; the colour and the legend tell the families apart. */
const shortName = n => n.split(/\s+ו/)[0].trim() || n;

/** Friday dinners for the coming four weekends: one tap per child family. */
function fridaysHTML() {
  const b = store.board, ro = store.readOnly;
  const Y = yearOf(TODAY), count = b.fridayCounts(Y, TODAY);
  const rows = nextFridays(TODAY, WEEKENDS).map((fr, i) => {
    const cur = b.list.find(e => e.cat === 'shab' && e.date === fr);
    const chips = b.kids.map(k => '<button type="button" class="chip fam sm" style="--c:' + k.c + '" data-a="pshab" data-g="' + esc(k.id) + '" data-d="' + fr + '" aria-pressed="' + Boolean(cur?.guests?.includes(k.id)) +
      '" aria-label="' + esc(k.n + ', שישי ' + dayMonth(fr)) + '"' + (ro ? ' disabled' : '') + '><i></i><span>' + esc(shortName(k.n)) + '</span></button>').join('');
    return '<div class="wk"><span class="wd"><b>' + dayMonth(fr) + '</b><small>' + (i === 0 ? 'השבוע' : 'שישי') + '</small></span><div class="kq" style="--n:' + Math.min(b.kids.length, 4) + '">' + chips + '</div></div>';
  }).join('');
  const legend = Object.keys(count).length
    ? '<div class="legend"><span>ארוחות שישי ב־' + Y + ':</span>' + b.kids.map(k => '<span><b style="--c:' + k.c + '">' + esc(k.n) + '</b> ' + (count[k.id] || 0) + '</span>').join('') + '</div>' : '';
  return '<section><div class="sh"><h3>ארוחות שישי</h3><small>מי מגיע? לחיצה מסמנת</small></div><div class="card pad wks">' + rows + legend + '</div></section>';
}

export function parentsHomeHTML() {
  const b = store.board;
  if (!b.kids.length) return '';
  const first = b.tracked(TODAY)[0];
  const coming = b.upcoming(TODAY, 14).filter(o => o !== first && b.rule(o.k, o.n) !== 'none').slice(0, HOLIDAY_ROWS);
  const events = b.list.filter(e => (e.cat === 'bday' || e.cat === 'fam') && e.date >= TODAY).sort(byDate).slice(0, 4);
  const noHistory = !b.list.some(e => e.cat === 'hol' && e.date < TODAY);
  return (b.cfg.demo ? '<p class="demo">מוצגים נתוני דוגמה. אפשר למחוק אותם במסך ההגדרות.</p>' : '') +
    (noHistory ? '<section class="edit-only"><div class="card pad tip"><b>שהאפליקציה תדע מי מגיע</b><p class="note">מסמנים בדקה מי היה אצלכם בחגים של השנים האחרונות, והסבב של כל משפחה ממשיך משם.</p><button class="btn" data-a="setup" data-v="2">השלמת היסטוריה</button></div></section>' : '') +
    fridaysHTML() +
    '<section><div class="sh"><h3>החגים הבאים</h3><button class="link" data-a="table">טבלת כל השנים</button></div><div class="card">' +
    (coming.length ? coming.map(occurrenceRow).join('') : '<p class="note">אין עוד חגים בסבב בשנה הקרובה</p>') + '</div></section>' +
    '<section><div class="sh"><h3>ימי הולדת ואירועים</h3><button class="link" data-a="events">כל האירועים</button></div><div class="card">' +
    (events.length ? events.map(eventRow).join('') : '<p class="note" style="margin:12px 0">אין אירועים קרובים. מוסיפים עם +</p>') + '</div></section>';
}
