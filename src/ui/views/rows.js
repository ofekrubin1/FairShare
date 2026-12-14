// List rows shared by the home screen and the history.
import { TODAY, fmt } from '../../lib/dates.js';
import { holidayName, whenText } from '../../lib/holidays.js';
import { WEDDING_STATUS } from '../../lib/events.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';

/** A holiday occurrence on the plan: logged, expected by the rotation, or not decided. */
export function occurrenceRow(o) {
  const b = store.board, s = b.status(o) || { h: null, done: false, none: true };
  const where = s.h ? esc(b.atName(s.h, s.e)) : s.none ? 'עוד לא נקבע' : 'עוד לא ידוע';
  const pill = s.done ? '<span class="pill yes">נקבע</span>' : s.none ? '<span class="pill">לא בסבב</span>' : '<span class="pill">צפוי</span>';
  return '<button class="row" data-a="occ" data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '" style="--c:' + b.hostColor(s.h) + '"' + (store.readOnly ? ' disabled' : '') + '>' +
    '<i class="dot' + (s.done ? '' : ' p') + '"></i><span class="t"><b>' + holidayName(o.k, o.n) + '</b><span>' + whenText(o.k, o.date) + ' · <em>' + where + '</em></span></span>' + pill + '</button>';
}

/** One logged event. */
export function eventRow(e) {
  const b = store.board;
  const st = e.cat === 'wed' && e.date >= TODAY ? WEDDING_STATUS.find(s => s[0] === (e.status || 'invited')) : null;
  const extra = [e.cat === 'hol' ? whenText(e.hol, e.date) : fmt(e.date)];
  if (e.venue) extra.push(e.venue);
  if (e.cat === 'wed' && e.gift) extra.push('מתנה ₪' + Number(e.gift).toLocaleString('he'));
  if (e.note) extra.push(e.note);
  const who = e.cat === 'hol' || e.cat === 'shab' ? b.atName(e.host, e) : (e.host === 'oth' ? b.hostName('oth', e) : 'צד ' + b.hostName(e.host, e));
  const pill = st ? '<span class="pill ' + st[0] + '">' + st[1] + '</span>' : e.date > TODAY ? '<span class="pill plan">מתוכנן</span>' : '';
  return '<button class="row" data-a="edit" data-id="' + esc(e.id) + '" style="--c:' + b.hostColor(e.host) + '"><i class="dot' + (e.date > TODAY ? ' p' : '') + '"></i>' +
    '<span class="t"><b>' + esc(b.title(e)) + '</b><span><em>' + esc(who) + '</em> · ' + esc(extra.join(' · ')) + '</span></span>' + pill + '</button>';
}
