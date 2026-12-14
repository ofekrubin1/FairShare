// Start screens: choosing a hat and opening (or joining) a board, and choosing between boards.
import { store } from '../../store.js';
import { esc } from '../dom.js';

/** The two ways to use the app. */
export const HATS = {
  kids: { name: 'אנחנו זוג', board: 'לוח של זוג', short: 'זוג', icon: '⇄', text: 'החגים והשבתות מתחלקים בין המשפחה שלי לשל בן/בת הזוג. זוכרים איפה הייתם ומי הבא בתור.' },
  parents: { name: 'אנחנו ההורים', board: 'לוח של הורים מארחים', short: 'הורים', icon: '⌂', text: 'הילדים הנשואים מגיעים אלינו לחגים ולשבתות. זוכרים מי היה אצלנו ומי צפוי להגיע.' },
};

const hatCard = (kind, action, extra = '') =>
  '<button class="hatc" data-a="' + action + '" data-v="' + kind + '"' + extra + '><span class="hico" aria-hidden="true">' + HATS[kind].icon + '</span>' +
  '<span class="htx"><b>' + HATS[kind].name + '</b><span>' + HATS[kind].text + '</span></span></button>';

export function onboardHTML() {
  const first = (store.authUser?.displayName || '').split(' ')[0];
  const adding = Boolean(store.returnTo) || Object.keys(store.boards).length > 0;
  return '<div class="card pad" style="margin-top:30px">' +
    (adding ? '<h3 style="font-size:26px">לוח נוסף</h3><p>פותחים לוח חדש, או מצטרפים ללוח של בן משפחה עם קוד.</p>'
      : '<h3 style="font-size:26px">' + (first ? 'שלום ' + esc(first) + '!' : 'ברוכים הבאים!') + '</h3><p>מה מתאר אתכם?</p>') +
    '<div class="hats">' + hatCard('kids', 'create') + hatCard('parents', 'create') + '</div>' +
    joinFormHTML() +
    '<div class="btns" style="margin-top:8px">' + (adding ? '<button class="link" data-a="back">חזרה ללוח</button>' : '<button class="link" data-a="logout">התנתקות</button>') + '</div></div>';
}

export function joinFormHTML() {
  return '<form id="joinf" style="margin-top:22px;border-top:1px solid var(--line);padding-top:4px"><label class="f" for="j-code">קיבלתם קוד הצטרפות מבן משפחה?</label>' +
    '<input class="in" id="j-code" autocomplete="off" autocapitalize="characters" style="letter-spacing:4px;direction:ltr;text-align:right" maxlength="6">' +
    '<p class="err" id="j-err" hidden></p><div class="acts"><button class="btn ghost" type="submit">הצטרפות</button></div></form>';
}

/** On several boards: which hat now? */
export function chooseHTML() {
  const ids = Object.keys(store.boards);
  const card = hid => {
    const info = store.boardInfo[hid], kind = info?.kind || store.boards[hid];
    return '<button class="hatc" data-a="pick" data-v="' + esc(hid) + '"><span class="hico" aria-hidden="true">' + HATS[kind].icon + '</span>' +
      '<span class="htx"><b>' + esc(info?.title || 'טוען…') + '</b><span>' + HATS[kind].board + (hid === store.returnTo ? ' · פתוח עכשיו' : '') + '</span></span></button>';
  };
  return '<div class="card pad" style="margin-top:30px"><h3 style="font-size:26px">איזה לוח לפתוח?</h3><p>אתם בכמה לוחות, למשל הלוח שלכם והלוח של ההורים. אפשר לעבור ביניהם בכל רגע מהתפריט שבתמונת הפרופיל.</p>' +
    '<div class="hats">' + ids.map(card).join('') + '</div>' +
    '<div class="btns" style="margin-top:12px">' + (store.returnTo ? '<button class="link" data-a="back">ביטול</button>' : '') +
    '<button class="link" data-a="addboard">לוח נוסף</button><button class="link" data-a="logout">התנתקות</button></div></div>';
}
