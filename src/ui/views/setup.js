// Filling in a board: right after opening one (step 1: who is in the family, step 2: history),
// or later from the history ("השלמת היסטוריה", step 2 only).
// The history grid: one row per holiday evening in the rotation, one column per year. Tapping a past
// cell cycles what happened there; next year's column shows what the rotation now expects.
import { TODAY, yearOf } from '../../lib/dates.js';
import { holidayName, rotationRows } from '../../lib/holidays.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';
import { colorNameRow, kidsListHTML } from './settings.js';

/** What a tap does next, per board kind. */
export const KIDS_CYCLE = ['', 'A', 'B', 'home'];
export const PARENTS_CYCLE = ['', 'in', 'out'];
export const nextIn = (cycle, cur) => { const i = cycle.indexOf(cur ?? ''); return i < 0 ? '' : cycle[(i + 1) % cycle.length]; };

const YEARS = () => { const Y = yearOf(TODAY); return [Y - 3, Y - 2, Y - 1, Y, Y + 1]; };

export function setupHTML() {
  const st = store.setup, b = store.board, isNew = st.from === 'new';
  const steps = isNew ? '<span class="kick">שלב ' + st.step + ' מתוך 2</span>' : '';
  if (st.step === 1) {
    const who = b.kind === 'parents'
      ? '<section><div class="sh"><h3>אנחנו</h3></div><div class="card">' + colorNameRow('hosts', b.cfg.hosts.n, b.cfg.hosts.c, 'השם שלנו') + '</div><p class="note">למשל: סבא וסבתא כהן</p></section>' + kidsListHTML()
      : '<section><div class="card">' + colorNameRow('A', b.fam('A').n, b.fam('A').c, 'המשפחה הראשונה') + colorNameRow('B', b.fam('B').n, b.fam('B').c, 'המשפחה השנייה') + '</div>' +
        '<p class="note">המשפחה שלך והמשפחה של בן/בת הזוג. למשל: משפחת כהן. הצבע של כל משפחה מופיע בכל האפליקציה.</p></section>';
    return '<div class="setup">' + steps + '<h2 class="stitle">' + (b.kind === 'parents' ? 'מי במשפחה?' : 'מי שתי המשפחות?') + '</h2>' + who +
      '<div class="acts"><button class="btn" data-a="setup" data-v="2">המשך</button></div><div class="btns" style="justify-content:center"><button class="link" data-a="setupdone">דילוג</button></div></div>';
  }
  const grid = b.kind === 'parents' ? parentsGridHTML(b) : kidsGridHTML(b);
  return '<div class="setup">' + steps + '<h2 class="stitle">' + (b.kind === 'parents' ? 'מי הגיע אליכם בשנים האחרונות?' : 'איפה הייתם בשנים האחרונות?') + '</h2>' + grid +
    '<p class="note">רואים כאן רק חגים שבסבב. אפשר להוסיף חגים לסבב בהגדרות.</p>' +
    '<div class="acts"><button class="btn" data-a="setupdone">סיום</button></div>' +
    // Not now: the home screen keeps a reminder to fill this in later.
    (isNew ? '<div class="btns" style="justify-content:center"><button class="link" data-a="setupskip">דילוג, אמלא אחר כך</button></div>' : '') + '</div>';
}

function gridHTML(b, cell) {
  const years = YEARS(), rows = rotationRows(b.hanN).filter(({ h, n }) => b.rule(h.k, n) !== 'none');
  return '<div class="card scroll"><table class="fill"><thead><tr><th>חג</th>' + years.map(y => '<th>' + y + (y > yearOf(TODAY) ? '<small>צפוי</small>' : '') + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(({ h, n }) => '<tr><td>' + (h.parts || h.nights ? holidayName(h.k, n) : h.n) + '</td>' + years.map(y => {
      const o = b.occ.find(o => o.k === h.k && o.n === n && yearOf(o.date) === y);
      return o ? cell(o) : '<td>–</td>';
    }).join('') + '</tr>').join('') + '</tbody></table></div>';
}

const cellButton = (action, o, label, filled, inner) => '<td><button class="cell' + (filled ? ' on' : '') + '" data-a="' + action + '" data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '" aria-label="' + esc(label) + '"' + (store.readOnly ? ' disabled' : '') + '>' + inner + '</button></td>';

function kidsGridHTML(b) {
  const tag = (h, e, planned) => '<span class="tag' + (planned ? ' p' : '') + '" style="--c:' + b.hostColor(h) + '">' + esc(b.hostLabel(h, e)) + '</span>';
  const cell = o => {
    const name = holidayName(o.k, o.n) + ' ' + yearOf(o.date);
    if (o.date >= TODAY) { const p = b.predict(o.k, o.n, o.date), a = b.actual(o.k, o.n, o.date); return '<td>' + (a ? tag(a.host, a, true) : p?.h ? tag(p.h, null, true) : '<span class="cdash">?</span>') + '</td>'; }
    const a = b.actual(o.k, o.n, o.date);
    return cellButton('fill', o, name + ': ' + (a ? b.atName(a.host, a) : 'לא סומן'), Boolean(a), a ? tag(a.host, a) : '<span class="cplus">+</span>');
  };
  return '<p class="note">לוחצים על משבצת: פעם אחת – ' + esc(b.short('A')) + ', פעמיים – ' + esc(b.short('B')) + ', שלוש – בבית, ארבע – מנקה. ' +
    'מספיק לסמן את הפעם האחרונה של כל חג, והסבב ממשיך משם.</p>' + gridHTML(b, cell);
}

function parentsGridHTML(b) {
  if (!b.kids.length) return '<div class="card pad"><p>קודם מוסיפים את המשפחות של הילדים.</p><button class="btn" data-a="setup" data-v="1">הוספת הילדים</button></div>';
  if (!b.kid(store.fillKid)) store.fillKid = b.kids[0].id;
  const kid = b.kid(store.fillKid);
  const pick = '<div class="chips">' + b.kids.map(k => '<button type="button" class="chip fam" style="--c:' + k.c + '" data-a="fillkid" data-v="' + esc(k.id) + '" aria-pressed="' + (k.id === kid.id) + '"><i></i>' + esc(k.n) + '</button>').join('') + '</div>';
  const label = side => side === 'in' ? 'אצלנו' : 'אצלם';
  const tag = (side, planned) => '<span class="tag' + (planned ? ' p' : '') + (side === 'out' ? ' out' : '') + '" style="--c:' + kid.c + '">' + label(side) + '</span>';
  const cell = o => {
    const g = b.guest(kid.id, o.k, o.n, o.date), name = holidayName(o.k, o.n) + ' ' + yearOf(o.date);
    if (o.date >= TODAY) return '<td>' + (g.side ? tag(g.side, true) : '<span class="cdash">?</span>') + '</td>';
    const side = g.done ? g.side : '';
    return cellButton('pfill', o, name + ', ' + kid.n + ': ' + (side === 'in' ? 'אצלנו' : side === 'out' ? 'אצל המחותנים' : 'לא סומן'), Boolean(side), side ? tag(side) : '<span class="cplus">+</span>');
  };
  return '<p class="note">בוחרים משפחה, ולוחצים על משבצת: פעם אחת – הגיעו אלינו, פעמיים – היו אצל המחותנים (אצלם), שלוש – מנקה. מספיק לסמן את הפעם האחרונה של כל חג.</p>' +
    pick + '<div style="margin-top:12px">' + gridHTML(b, cell) + '</div>';
}
