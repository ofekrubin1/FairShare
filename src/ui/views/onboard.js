// Signed in, but not on a board yet: open a new board or join one with a code.
import { store } from '../../store.js';
import { esc } from '../dom.js';

export function onboardHTML() {
  const first = (store.authUser?.displayName || '').split(' ')[0];
  return '<div class="card pad" style="margin-top:30px"><h3 style="font-size:26px">' + (first ? 'שלום ' + esc(first) + '!' : 'ברוכים הבאים!') + '</h3>' +
    '<p>כדי להתחיל, פותחים לוח משפחתי חדש, או מצטרפים ללוח קיים עם קוד שקיבלתם.</p>' +
    '<button class="btn" data-a="create" style="width:100%">פתיחת לוח חדש למשפחה שלנו</button>' +
    joinFormHTML() +
    '<div class="btns" style="margin-top:8px"><button class="link" data-a="logout">התנתקות</button></div></div>';
}

export function joinFormHTML() {
  return '<form id="joinf" style="margin-top:22px;border-top:1px solid var(--line);padding-top:4px"><label class="f" for="j-code">יש לי קוד הצטרפות</label>' +
    '<input class="in" id="j-code" autocomplete="off" autocapitalize="characters" style="letter-spacing:4px;direction:ltr;text-align:right" maxlength="6">' +
    '<p class="err" id="j-err" hidden></p><div class="acts"><button class="btn ghost" type="submit">הצטרפות</button></div></form>';
}
