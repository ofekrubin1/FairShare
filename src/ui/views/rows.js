// List rows shared by the home screen and the history.
import { TODAY, fmt } from '../../lib/dates.js';
import { holidayName, whenText } from '../../lib/holidays.js';
import { WEDDING_STATUS } from '../../lib/events.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';

/** A holiday occurrence on the plan: logged, expected by the rotation, or not decided. */
export function occurrenceRow(o) {
  const sum = store.board.summary(o);
  const pill = sum.state === 'done' ? '<span class="pill yes">נקבע</span>' : sum.state === 'none' ? '<span class="pill">לא בסבב</span>' : '<span class="pill">צפוי</span>';
  return '<button class="row" data-a="occ" data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '" style="--c:' + sum.color + '"' + (store.readOnly ? ' disabled' : '') + '>' +
    '<i class="dot' + (sum.state === 'done' ? '' : ' p') + '"></i><span class="t"><b>' + holidayName(o.k, o.n) + '</b><span>' + whenText(o.k, o.date) + ' · <em>' + esc(sum.text) + '</em></span></span>' + pill + '</button>';
}

/** One logged event. */
export function eventRow(e) {
  const b = store.board, d = b.describe(e);
  const st = e.cat === 'wed' && e.date >= TODAY ? WEDDING_STATUS.find(s => s[0] === (e.status || 'invited')) : null;
  const extra = [e.cat === 'hol' ? whenText(e.hol, e.date) : fmt(e.date)];
  if (e.venue) extra.push(e.venue);
  if (e.cat === 'wed' && e.gift) extra.push('מתנה ₪' + Number(e.gift).toLocaleString('he'));
  if (e.note) extra.push(e.note);
  const pill = st ? '<span class="pill ' + st[0] + '">' + st[1] + '</span>' : e.date > TODAY ? '<span class="pill plan">מתוכנן</span>' : '';
  return '<button class="row" data-a="edit" data-id="' + esc(e.id) + '" style="--c:' + d.color + '"><i class="dot' + (e.date > TODAY ? ' p' : '') + '"></i>' +
    '<span class="t"><b>' + esc(b.title(e)) + '</b><span><em>' + esc(d.who) + '</em> · ' + esc(extra.join(' · ')) + '</span></span>' + pill + '</button>';
}
