// The hosting parents' board: their children's families, and which of them comes for each holiday,
// Shabbat dinner, birthday and event. The in-laws' side is not tracked: a child family is either
// with us ('in') or elsewhere ('out').
//   cfg:   { kind: 'parents', hosts: { n, c }, kids: [{ id, n, c }], rules, hanN, … }
//   event: { cat, hol, n, date, guests: [kid ids that came], away: [kid ids that were elsewhere],
//            host: 'home' | 'oth' (birthdays and events only), place, title, … }
import { yearOf } from './dates.js';
import { CATEGORIES } from './events.js';
import { Board, COLORS } from './board.js';
import { predictAlternating } from './rotation.js';

export const PARENT_RULES = [['alt', 'מתחלף כל שנה'], ['all', 'כולם אצלנו'], ['none', 'לא בסבב']];
const flip = s => s === 'in' ? 'out' : 'in';
const names = list => list.join(', ');

export class ParentsBoard extends Board {
  static defaults() { return { ...super.defaults(), kind: 'parents', hosts: { n: 'המשפחה שלנו', c: COLORS[3] }, kids: [] }; }
  static fixCfg(c) {
    const d = this.defaults(); c = c || {};
    const kids = (Array.isArray(c.kids) ? c.kids : []).filter(k => k && k.id)
      .map((k, i) => ({ id: k.id, n: k.n || 'משפחה', c: k.c || COLORS[i % COLORS.length] }));
    return { ...super.fixCfg(c), kind: 'parents', hosts: { ...d.hosts, ...(c.hosts || {}) }, kids };
  }

  get kind() { return 'parents'; }
  get categories() { return CATEGORIES.filter(c => c.k !== 'wed'); }
  get kids() { return this.cfg.kids; }
  get label() { return this.cfg.hosts.n; }
  kid(id) { return this.kids.find(k => k.id === id); }
  kidName(id) { return this.kid(id)?.n || 'משפחה שהוסרה'; }
  /** A colour no family on the board uses yet (or the least used one). */
  nextColor() {
    const used = [this.cfg.hosts.c, ...this.kids.map(k => k.c)];
    return COLORS.find(c => !used.includes(c)) || COLORS[this.kids.length % COLORS.length];
  }

  /** One child family at one holiday occurrence: { side: 'in' | 'out' | null, done, why, none }. */
  guest(id, k, n, date, record = this.actual(k, n, date)) {
    if (record?.guests?.includes(id)) return { side: 'in', done: true };
    if (record?.away?.includes(id)) return { side: 'out', done: true };
    const r = this.rule(k, n);
    if (r === 'none') return { side: null, done: false, none: true };
    if (r === 'all') return { side: 'in', done: false, why: 'לפי ההגדרות: כולם אצלנו' };
    const records = this.holidayRecords(k, n).flatMap(e =>
      e.guests?.includes(id) ? [{ date: e.date, side: 'in' }] : e.away?.includes(id) ? [{ date: e.date, side: 'out' }] : []);
    const p = predictAlternating(records, this.occDates(k, n), date, flip);
    if (!p) return { side: null, done: false, why: 'אין עדיין היסטוריה' };
    return { side: p.side, done: false, why: 'ב־' + yearOf(p.from.date) + (p.from.side === 'in' ? ' היו אצלנו' : ' היו אצל המחותנים') };
  }

  /** Every child family at one occurrence. */
  status(o) {
    const e = this.actual(o.k, o.n, o.date);
    const kids = this.kids.map(kid => ({ kid, ...this.guest(kid.id, o.k, o.n, o.date, e) }));
    return {
      e, done: Boolean(e), none: !e && this.rule(o.k, o.n) === 'none', kids,
      coming: kids.filter(x => x.side === 'in'), away: kids.filter(x => x.side === 'out'), unknown: kids.filter(x => x.side === null),
    };
  }

  /** A holiday occurrence in one line, for lists. */
  summary(o) {
    const s = this.status(o);
    const text = !this.kids.length ? 'עוד לא הוספתם את הילדים'
      : s.coming.length ? 'אצלנו: ' + names(s.coming.map(x => x.kid.n))
      : s.none ? 'עוד לא נקבע' : s.unknown.length === s.kids.length ? 'עוד לא ידוע' : 'אף אחד מהילדים';
    return { text, color: this.cfg.hosts.c, state: s.done ? 'done' : s.none ? 'none' : 'expected' };
  }

  /** Who and where, for one logged event. */
  describe(e) {
    const who = (e.guests || []).map(id => this.kidName(id));
    if (e.cat === 'hol' || e.cat === 'shab') return { who: who.length ? 'אצלנו: ' + names(who) : 'אף אחד מהילדים', color: this.cfg.hosts.c };
    const where = e.host === 'oth' ? (e.place || 'במקום אחר') : 'אצלנו';
    return { who: where + (who.length ? ' · ' + names(who) : ''), color: this.cfg.hosts.c };
  }

  /** Friday dinners each child family came to in one year: { id: count }. */
  fridayCounts(year, until) {
    const count = {};
    for (const e of this.list) if (e.cat === 'shab' && yearOf(e.date) === year && e.date <= until) for (const id of e.guests || []) count[id] = (count[id] || 0) + 1;
    return count;
  }
}
