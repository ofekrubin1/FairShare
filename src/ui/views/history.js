// The history tab (מה היה): every logged event with filters, or a holidays-by-year table.
import { TODAY, addDays, byDate, yearOf } from '../../lib/dates.js';
import { HOLIDAYS, holidayName, rotationRows } from '../../lib/holidays.js';
import { CATEGORIES } from '../../lib/events.js';
import { store } from '../../store.js';
import { esc, segmented } from '../dom.js';
import { eventRow } from './rows.js';

export function historyHTML() {
  const f = store.filters;
  const head = segmented('lview', [['list', 'כל האירועים'], ['table', 'טבלת חגים']], f.view);
  return head + (f.view === 'table' ? tableHTML() : listHTML());
}

function filtersHTML() {
  const f = store.filters;
  let h = '<div class="ftabs" role="tablist">' + [['all', 'הכל'], ...CATEGORIES.map(c => [c.k, c.n])]
    .map(([k, n]) => '<button role="tab" data-a="fcat" data-v="' + k + '" aria-selected="' + (f.cat === k) + '">' + n + '</button>').join('') + '</div>';
  if (f.cat === 'hol') h += '<div class="fsub"><select class="in" id="fhol" aria-label="איזה חג"><option value="all">כל החגים</option>' +
    HOLIDAYS.map(x => '<option value="' + x.k + '"' + (f.hol === x.k ? ' selected' : '') + '>' + x.n + '</option>').join('') + '</select></div>';
  if (f.cat === 'wed') h += '<div class="fsub">' + segmented('fwed', [['up', 'עתידיות'], ['arc', 'ארכיון']], f.wed, 'sm') + '</div>';
  return h;
}

function listHTML() {
  const f = store.filters;
  let h = filtersHTML();
  let L = store.board.list.filter(e => (f.cat === 'all' || e.cat === f.cat) && (f.cat !== 'hol' || f.hol === 'all' || e.hol === f.hol));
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
    if (yearOf(e.date) !== y) { if (y !== null) out += '</div>'; y = yearOf(e.date); out += '<div class="ylab">' + y + '</div><div class="card">'; }
    out += eventRow(e);
  }
  return h + out + '</div>' + more;
}

/** Holidays by year: what happened (solid) and what the rotation expects (dashed). */
function tableHTML() {
  const b = store.board, Y = yearOf(TODAY), years = [Y - 3, Y - 2, Y - 1, Y, Y + 1];
  const tag = (h, e, planned) => '<td><span class="tag' + (planned ? ' p' : '') + '" style="--c:' + b.hostColor(h) + '">' + esc(b.hostLabel(h, e)) + '</span></td>';
  const cell = (h, n, y) => {
    const o = b.occ.find(o => o.k === h.k && o.n === n && yearOf(o.date) === y);
    if (!o) return '<td>–</td>';
    const a = b.actual(h.k, n, o.date);
    if (a) return tag(a.host, a, a.date > TODAY);
    if (o.date >= TODAY) { const p = b.predict(h.k, n, o.date); if (p?.h) return tag(p.h, null, true); }
    return '<td style="color:var(--mut)">–</td>';
  };
  return '<section><div class="card scroll"><table><thead><tr><th>חג</th>' + years.map(y => '<th>' + y + '</th>').join('') + '</tr></thead><tbody>' +
    rotationRows(b.hanN).map(({ h, n }) => '<tr><td>' + (h.parts || h.nights ? holidayName(h.k, n) : h.n) + '</td>' + years.map(y => cell(h, n, y)).join('') + '</tr>').join('') +
    '</tbody></table></div><p class="note">מלא: היינו שם · מקווקו: צפוי לפי הסבב</p></section>';
}
