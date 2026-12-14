// List rows shared by the home screen and the history.
import { TODAY, fmt, fmtShort } from '../../lib/dates.js';
import { gatheringDate, holidayName, whenText } from '../../lib/holidays.js';
import { WEDDING_STATUS } from '../../lib/events.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';

/** A holiday occurrence on the plan, on one line: solid dot = decided, dashed = what the rotation expects. */
export function occurrenceRow(o) {
  const sum = store.board.summary(o), done = sum.state === 'done';
  const who = sum.state === 'none' ? 'לא בסבב' : sum.text;
  return '<button class="row sm" data-a="occ" data-k="' + o.k + '" data-n="' + o.n + '" data-d="' + o.date + '" style="--c:' + sum.color + '"' + (store.readOnly ? ' disabled' : '') +
    ' aria-label="' + esc(holidayName(o.k, o.n) + ', ' + whenText(o.k, o.date) + ': ' + who + (done ? ' (נקבע)' : ' (צפוי)')) + '">' +
    '<i class="dot' + (done ? '' : ' p') + '"></i><span class="t"><b>' + holidayName(o.k, o.n) + '</b><span>' + fmtShort(gatheringDate(o.k, o.date)) + '</span></span>' +
    (store.board.kind === 'parents' ? kidDots(o) : '<em class="who" title="' + esc(who) + '">' + esc(who) + '</em>') + '</button>';
}

/** Parents: the child families coming, as colour dots (dashed: expected by the rotation). */
function kidDots(o) {
  const s = store.board.status(o), coming = s.kids.filter(x => x.side === 'in');
  if (!coming.length) return '<em class="who" style="--c:var(--mut)">' + (s.done ? 'אף אחד' : s.unknown.length ? 'עוד לא ידוע' : 'אף אחד') + '</em>';
  return '<span class="kdots">' + coming.map(x => '<i class="' + (x.done ? '' : 'p') + '" style="--c:' + x.kid.c + '"></i>').join('') + '</span>';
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
