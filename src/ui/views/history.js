// The history tab (מה היה): every logged event with filters, or a holidays-by-year table.
import { TODAY, addDays, byDate, yearOf } from '../../lib/dates.js';
import { HOLIDAYS, holidayName, rotationRows } from '../../lib/holidays.js';
import { store } from '../../store.js';
import { chip, esc, segmented } from '../dom.js';
import { swipeHint, swipeRow } from './rows.js';

export function historyHTML() {
  const f = store.filters;
  const head = segmented('lview', [['list', 'כל האירועים'], ['table', 'טבלת חגים']], f.view);
  return head + (f.view === 'table' ? tableHTML() : listHTML());
}

/** Which families can be picked: [value, label, colour]. The couple: the two families and home; parents: each child family. */
function familyOptions() {
  const b = store.board;
  const fams = b.kind === 'parents' ? b.kids.map(k => [k.id, k.n, k.c]) : ['A', 'B', 'home'].map(h => [h, h === 'home' ? 'בבית' : b.short(h), b.hostColor(h)]);
  return [['all', 'כל המשפחות', ''], ...fams];
}
/** The family picked, or 'all' when it is not on this board (a filter remembered from another board). */
const familyPicked = () => familyOptions().some(([v]) => v === store.filters.fam) ? store.filters.fam : 'all';
/** Does event e involve family v? Parents: the child family came, or was elsewhere. */
function involves(e, v) {
  if (v === 'all') return true;
  return store.board.kind === 'parents' ? Boolean(e.guests?.includes(v) || e.away?.includes(v)) : e.host === v;
}

function filtersHTML() {
  const f = store.filters, fam = familyPicked();
  let h = '<div class="ftabs" role="tablist">' + [['all', 'הכל'], ...store.board.categories.map(c => [c.k, c.n])]
    .map(([k, n]) => '<button role="tab" data-a="fcat" data-v="' + k + '" aria-selected="' + (f.cat === k) + '">' + n + '</button>').join('') + '</div>';
  if (f.cat === 'hol') h += '<div class="fsub"><select class="in" id="fhol" aria-label="איזה חג"><option value="all">כל החגים</option>' +
    HOLIDAYS.map(x => '<option value="' + x.k + '"' + (f.hol === x.k ? ' selected' : '') + '>' + x.n + '</option>').join('') + '</select></div>';
  if (f.cat === 'wed') h += '<div class="fsub">' + segmented('fwed', [['up', 'עתידיות'], ['arc', 'ארכיון']], f.wed, 'sm') + '</div>';
  h += '<div class="ffam" role="group" aria-label="סינון לפי משפחה">' + familyOptions().map(([v, n, c]) => chip('ffam', esc(v), fam, esc(n), c)).join('') + '</div>';
  return h;
}

function listHTML() {
  const f = store.filters;
  let h = filtersHTML();
  const fam = familyPicked();
  let L = store.board.list.filter(e => (f.cat === 'all' || e.cat === f.cat) && (f.cat !== 'hol' || f.hol === 'all' || e.hol === f.hol) && involves(e, fam));
  if (f.cat === 'wed') L = L.filter(e => f.wed === 'up' ? e.date >= TODAY : e.date < TODAY);
  L.sort(byDate);
  if (!(f.cat === 'wed' && f.wed === 'up')) L.reverse();

  // Shabbatot pile up fast: only the last month shows until asked for more.
  const cut = addDays(TODAY, -30 * store.shabbatMonths);
  const hidden = L.filter(e => e.cat === 'shab' && e.date < cut).length;
  if (hidden) L = L.filter(e => !(e.cat === 'shab' && e.date < cut));
  const more = hidden ? '<button class="btn ghost more" data-a="shmore">תצוגה ישנה יותר</button>' : '';

  if (!L.length) return h + (more ? '<div class="empty">אין שבתות בחודש האחרון</div>' + more : '<div class="empty">אין רישומים שמתאימים לסינון</div>');
  if (f.cat === 'wed' && f.wed === 'arc') {
    const gifts = L.reduce((s, e) => s + (+e.gift || 0), 0);
    if (gifts) h += '<p class="note">סה״כ מתנות בארכיון: ₪' + gifts.toLocaleString('he') + '</p>';
  }
  let out = '', y = null;
  for (const e of L) {
    if (yearOf(e.date) !== y) { if (y !== null) out += '</div>'; y = yearOf(e.date); out += '<div class="ylab"><span>' + y + '</span>' + (out ? '' : swipeHint('span')) + '</div><div class="card">'; }
    out += swipeRow(e);
  }
  return h + out + '</div>' + more;
}

/** Holidays by year: what happened (solid) and what the rotation expects (dashed). */
function tableHTML() {
  const b = store.board, Y = yearOf(TODAY), years = [Y - 3, Y - 2, Y - 1, Y, Y + 1];
  const cell = b.kind === 'parents' ? parentsCell : kidsCell;
  return '<section><div class="card scroll"><table><thead><tr><th>חג</th>' + years.map(y => '<th>' + y + '</th>').join('') + '</tr></thead><tbody>' +
    rotationRows(b.hanN).map(({ h, n }) => '<tr><td>' + (h.parts || h.nights ? holidayName(h.k, n) : h.n) + '</td>' + years.map(y => {
      const o = b.occ.find(o => o.k === h.k && o.n === n && yearOf(o.date) === y);
      return o ? cell(b, o) : '<td>–</td>';
    }).join('') + '</tr>').join('') +
    '</tbody></table></div>' + (b.kind === 'parents' ? parentsLegend(b) : '<p class="note">מלא: היינו שם · מקווקו: צפוי לפי הסבב</p>') +
    '<button class="btn ghost more edit-only" data-a="setup" data-v="2">השלמת היסטוריה</button></section>';
}

const NONE = '<td style="color:var(--mut)">–</td>';

function kidsCell(b, o) {
  const tag = (h, e, planned) => '<td><span class="tag' + (planned ? ' p' : '') + '" style="--c:' + b.hostColor(h) + '">' + esc(b.hostLabel(h, e)) + '</span></td>';
  const a = b.actual(o.k, o.n, o.date);
  if (a) return tag(a.host, a, a.date > TODAY);
  if (o.date >= TODAY) { const p = b.predict(o.k, o.n, o.date); if (p?.h) return tag(p.h, null, true); }
  return NONE;
}

/** Which child families were with the parents (solid dots) or are expected (dashed). */
function parentsCell(b, o) {
  const s = b.status(o), past = o.date < TODAY;
  const kids = s.kids.filter(x => x.side === 'in' && (x.done || !past));
  if (!kids.length) return s.done ? '<td><span class="kdots" title="אף אחד מהילדים">0</span></td>' : NONE;
  return '<td><span class="kdots">' + kids.map(x => '<i class="' + (x.done ? '' : 'p') + '" style="--c:' + x.kid.c + '" title="' + esc(x.kid.n) + '"></i>').join('') + '</span></td>';
}

const parentsLegend = b => '<div class="legend">' + b.kids.map(k => '<span><b style="--c:' + k.c + '">●</b> ' + esc(k.n) + '</span>').join('') + '</div>' +
  '<p class="note">נקודה מלאה: הגיעו אלינו · מקווקו: צפוי לפי הסבב</p>';
