// List rows shared by the home screen and the history.
import { TODAY, fmt } from '../../lib/dates.js';
import { whenText } from '../../lib/holidays.js';
import { WEDDING_STATUS } from '../../lib/events.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';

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

/** An event row that slides right to show a delete button (src/ui/swipe.js). Only for those who can edit. */
export function swipeRow(e) {
  if (!store.canEdit) return eventRow(e);
  return '<div class="swr"><button class="swdel" data-a="rowdel" data-id="' + esc(e.id) + '" tabindex="-1" aria-label="מחיקת ' + esc(store.board.title(e)) + '">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/></svg></button>' + eventRow(e) + '</div>';
}

/** Above a list of rows that slide: how to delete. */
export const swipeHint = (tag = 'p') => store.canEdit ? '<' + tag + ' class="swhint">למחיקה החליקו ימינה</' + tag + '>' : '';
