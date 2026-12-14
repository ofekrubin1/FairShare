// The settings tab: account, the two families, rotation rules, sharing and roles, data actions.
import { fmt } from '../../lib/dates.js';
import { ORDINALS, holidayName, rotationRows } from '../../lib/holidays.js';
import { COLORS } from '../../lib/board.js';
import { PARENT_RULES } from '../../lib/parents-board.js';
import { store } from '../../store.js';
import { esc } from '../dom.js';
import { HATS } from './onboard.js';

export const ROLES = { admin: 'מנהל', edit: 'עריכה', view: 'צפייה בלבד' };
const KIDS_RULES = [['alt', 'מתחלף כל שנה'], ['A', 'תמיד אצל א׳'], ['B', 'תמיד אצל ב׳'], ['none', 'לא בסבב']];

const disabled = () => store.readOnly ? ' disabled' : '';

export function shareText() {
  const b = store.board;
  const what = b.kind === 'parents' ? 'של ' + b.label + ', כדי לראות מי מגיע לחגים, לשבתות ולאירועים.' : 'של המשפחה שלנו, כדי לראות איפה אנחנו בכל חג ואירוע.';
  return 'הצטרפות ל־FairShare ' + what + '\nקוד הצטרפות: ' + b.cfg.code + '\n' + location.origin;
}

export function accountHTML() {
  const u = store.authUser || {};
  return '<section><div class="acct card"><span class="av">' + esc((u.displayName || u.email || '?').trim()[0] || '?') + '</span>' +
    '<span class="nm">' + esc(u.displayName || '') + '<span>' + esc(u.email || '') + ' · ' + esc(ROLES[store.role] || '') + '</span></span>' +
    '<button class="link" data-a="logout">התנתקות</button></div>' +
    '<div class="hatline">כובע: <b>' + HATS[store.board.kind].name + '</b>' + (store.hasManyBoards ? '<button class="link" data-a="hats">החלפה</button>' : '') +
    '<button class="link" data-a="addboard">' + (store.board.kind === 'parents' ? 'גם זוג עם סבבים? לוח נוסף' : 'גם הורים מארחים? לוח נוסף') + '</button></div></section>';
}

/** A name field with one colour dot that opens a palette. key = the colour/name owner (A, B, …). */
export function colorNameRow(key, name, color, label, extra = '') {
  const open = store.colorOpen === key && !store.readOnly;
  return '<div class="famrow"><button class="cdot" style="--c:' + color + '" data-a="colopen" data-v="' + key + '" aria-label="צבע של ' + esc(name) + '" aria-expanded="' + (store.colorOpen === key) + '"' + disabled() + '></button>' +
    '<input class="in" id="fn-' + key + '" value="' + esc(name) + '" aria-label="' + label + '"' + disabled() + '>' + extra + '</div>' +
    (open ? '<div class="swpop">' + COLORS.map(c => '<button style="--c:' + c + '" aria-label="צבע" aria-pressed="' + (color === c) + '" data-a="col" data-h="' + key + '" data-v="' + c + '"></button>').join('') + '</div>' : '');
}

/** One row per evening with its own rotation; Hanukkah adds the gathering candle. */
export function rotationHTML(options) {
  const b = store.board;
  const select = (h, n) => {
    const key = h.parts ? h.k + '_' + n : h.k;
    return '<select class="in" data-rule="' + key + '" aria-label="' + esc(holidayName(h.k, n)) + '"' + disabled() + '>' +
      options.map(([v, t]) => '<option value="' + v + '"' + (b.rule(h.k, n) === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>';
  };
  const candle = () => b.rule('han', b.hanN) !== 'none'
    ? '<div class="rule sub"><span>באיזה נר נפגשים?</span><select class="in" data-hann="1" aria-label="באיזה נר נפגשים"' + disabled() + '>' +
      ORDINALS.map((o, i) => '<option value="' + (i + 1) + '"' + (b.hanN === i + 1 ? ' selected' : '') + '>נר ' + o + '</option>').join('') + '</select></div>'
    : '<div class="rule sub"><p class="rnote">אפשר לקבוע נר מפגש משפחתי שעובר בסבב</p></div>';
  return '<section><div class="sh"><h3>סבב החגים</h3></div><div class="card">' +
    rotationRows(b.hanN).map(({ h, n }) => '<div class="rule"><span>' + (h.parts ? holidayName(h.k, n) : h.n) + '</span>' + select(h, n) + '</div>' + (h.nights ? candle() : '')).join('') +
    '</div></section>';
}

function inviteHTML() {
  const c = store.board.cfg.code;
  return '<div class="inv"><div class="ivh"><b>קוד הצטרפות</b> · מצטרפים עם הרשאת צפייה</div>' +
    (c ? '<div class="ivr"><span class="code">' + esc(c) + '</span><a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(shareText()) + '">וואטסאפ</a><button class="btn sm ghost" data-a="copycode">העתקה</button>' +
      (store.isAdmin ? '<button class="btn sm ghost" data-a="mkcode" title="קוד חדש" aria-label="קוד חדש">↻</button>' : '') + '</div>'
      : '<div class="ivr"><button class="btn sm" data-a="mkcode">יצירת קוד</button></div>') + '</div>';
}

function membersHTML() {
  const rank = { admin: 0, edit: 1, view: 2 }, M = store.members, owner = store.board.cfg.owner;
  const ids = Object.keys(M).sort((a, b) => (b === owner) - (a === owner) || (rank[M[a].role] ?? 3) - (rank[M[b].role] ?? 3));
  return ids.map(id => {
    const m = M[id];
    const name = (m.name || m.email || 'משתתף/ת') + (id === store.me ? ' (את/ה)' : '');
    const sub = [m.name && m.email ? m.email : '', m.at ? 'הצטרף/ה ב־' + fmt(m.at) : ''].filter(Boolean).join(' · ');
    const ctl = store.isAdmin && id !== store.me && id !== owner
      ? '<select class="in" data-role="' + esc(id) + '" aria-label="הרשאה">' + ['admin', 'edit', 'view'].map(r => '<option value="' + r + '"' + (m.role === r ? ' selected' : '') + '>' + ROLES[r] + '</option>').join('') + '</select>' +
        '<button class="x" data-a="rmmem" data-id="' + esc(id) + '" aria-label="הסרה">✕</button>'
      : '<span class="pill">' + esc(ROLES[m.role] || '') + '</span>';
    return '<div class="mem"><span class="nm">' + esc(name) + '<span>' + esc(sub) + '</span></span>' + ctl + '</div>';
  }).join('');
}

export function sharingHTML() {
  return '<section><div class="sh"><h3>שיתוף והרשאות</h3></div><div class="card">' + membersHTML() + (store.canEdit ? inviteHTML() : '') + '</div>' +
    '<p class="note">אחרי שמישהו מצטרף, בוחרים לו הרשאה: מנהל (מנהל משתתפים), עריכה (מוסיף ומשנה) או צפייה בלבד.</p></section>';
}

export function dataLinksHTML() {
  const links = [
    '<button class="link" data-a="setup" data-v="2">השלמת היסטוריה</button>',
    store.board.list.length ? '' : '<button class="link" data-a="demo">טעינת נתוני דוגמה</button>',
    store.isAdmin && store.board.kind === 'kids' ? '<label class="link" tabindex="0">ייבוא מהגרסה הקודמת<input type="file" id="imp" accept=".json,application/json" hidden></label>' : '',
    store.isAdmin ? '<button class="link dz" data-a="wipe">מחיקת כל הנתונים</button>' : '',
  ].filter(Boolean);
  return '<div class="foot edit-only">' + links.join('<span aria-hidden="true">·</span>') + '</div>';
}

export function settingsHTML() {
  const b = store.board;
  const rules = KIDS_RULES.map(([v, t]) => [v, t.replace('א׳', esc(b.short('A'))).replace('ב׳', esc(b.short('B')))]);
  return accountHTML() +
    '<section><div class="sh"><h3>שתי המשפחות</h3></div><div class="card">' +
    colorNameRow('A', b.fam('A').n, b.fam('A').c, 'שם המשפחה') + colorNameRow('B', b.fam('B').n, b.fam('B').c, 'שם המשפחה') + '</div></section>' +
    rotationHTML(rules) + sharingHTML() + dataLinksHTML();
}

/** The parents' children's families: rename, recolour, remove, add. */
export function kidsListHTML() {
  const b = store.board;
  const rows = b.kids.map(k => colorNameRow(k.id, k.n, k.c, 'שם המשפחה', store.readOnly ? '' : '<button class="x" data-a="rmkid" data-id="' + esc(k.id) + '" aria-label="הסרת ' + esc(k.n) + '">✕</button>')).join('');
  return '<section><div class="sh"><h3>המשפחות של הילדים</h3></div><div class="card">' + (rows || '<p class="note" style="margin:12px 0">עוד אין משפחות</p>') +
    '<form id="kidf" class="addrow edit-only"><input class="in" id="kid-name" placeholder="למשל: דנה ורון" aria-label="משפחה חדשה" autocomplete="off"><button class="btn sm" type="submit">הוספה</button></form></div>' +
    '<p class="note">כל ילד/ה עם בן/בת הזוג הם משפחה אחת: בכל חג הם אצלכם או אצל המחותנים.</p></section>';
}

export function parentsSettingsHTML() {
  const b = store.board;
  return accountHTML() +
    '<section><div class="sh"><h3>אנחנו</h3></div><div class="card">' + colorNameRow('hosts', b.cfg.hosts.n, b.cfg.hosts.c, 'השם שלנו') + '</div></section>' +
    kidsListHTML() + rotationHTML(PARENT_RULES) + sharingHTML() + dataLinksHTML();
}
