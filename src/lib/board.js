// A family board: its settings (cfg) and logged events, and what they mean (rotation rules, predictions).
// Board holds what every kind of board shares; KidsBoard is the couple who rotates between two families.
import { TODAY, addDays, yearOf } from './dates.js';
import { HOLIDAY, buildOccurrences, holidayName, onGatheringCandle, partOf } from './holidays.js';
import { CATEGORIES, CATEGORY_NAME } from './events.js';
import { predictAlternating, sameOccurrence } from './rotation.js';

export const COLORS = ['#2563eb', '#e8731a', '#0f9d8a', '#c0347a', '#7c4dcc', '#b8860b'];

/** Holiday dates 5 years back and 12 ahead, computed once. */
export const OCCURRENCES = buildOccurrences(yearOf(TODAY) - 5, yearOf(TODAY) + 12);

export class Board {
  constructor(cfg, events = {}, occurrences = OCCURRENCES) {
    this.baseOcc = occurrences;
    this.events = events;
    this.setConfig(cfg);
  }

  static defaults() { return { rules: {}, code: '', demo: false }; }
  /** Settings as stored, completed with defaults. */
  static fixCfg(c) { c = c || {}; return { ...this.defaults(), ...c, rules: { ...(c.rules || {}) } }; }
  setConfig(c) { this.cfg = this.constructor.fixCfg(c); }

  get list() { return Object.values(this.events); }

  /** Hanukkah: the candle the family gathers on (1-8). */
  get hanN() { return Math.min(8, Math.max(1, +this.cfg.hanN || 1)); }

  /** Holiday occurrences, with Hanukkah on the family's gathering candle. */
  get occ() {
    if (this._occN !== this.hanN) { this._occ = onGatheringCandle(this.baseOcc, this.hanN); this._occN = this.hanN; }
    return this._occ;
  }

  /** The rotation rule of holiday k, evening n. Each evening of a multi-evening holiday has its own (key k_n);
      older boards stored one per holiday. Hanukkah: only the gathering candle rotates. */
  rule(k, n) {
    const h = HOLIDAY[k], rules = this.cfg.rules || {};
    if (h?.nights) return (n || 1) === this.hanN ? (rules[k] || h.r) : 'none';
    const p = partOf(k, n);
    return (p && rules[k + '_' + (n || 1)]) || p?.r || rules[k] || h.r;
  }

  /** Logged records of holiday k, evening n. */
  holidayRecords(k, n) { return this.list.filter(e => e.cat === 'hol' && e.hol === k && (e.n || 1) === n); }
  /** The logged record of the occurrence on `date`, if any. */
  actual(k, n, date) { return this.holidayRecords(k, n).find(e => sameOccurrence(e.date, date)); }
  occDates(k, n) { return this.occ.filter(o => o.k === k && o.n === n).map(o => o.date); }

  upcoming(today, months) { const end = addDays(today, months * 30); return this.occ.filter(o => o.date >= today && o.date <= end); }
  /** Holidays in the rotation over the coming 14 months. */
  tracked(today) { return this.upcoming(today, 14).filter(o => this.rule(o.k, o.n) !== 'none'); }
  /** The holiday this one is logged as at the nearest occurrence (within the last 10 days or later): its first day. */
  nearestFirstDay(k, today) {
    return this.occ.find(x => x.k === k && (HOLIDAY[k].nights || x.n === 1) && x.d0 >= addDays(today, -10))?.d0 || today;
  }

  /** A wedding or a birthday says what it is: "חתונה לנועה ואיתי", "יום הולדת לאבא" (unless the name already says it). */
  title(e) {
    if (e.cat === 'hol') return holidayName(e.hol, e.n);
    if (e.cat === 'shab') return 'שבת';
    const t = (e.title || '').trim(), kind = { wed: 'חתונה', bday: 'יום הולדת' }[e.cat];
    if (!t) return CATEGORY_NAME[e.cat];
    return kind && !t.startsWith(kind.slice(0, 4)) ? kind + ' ל' + t : t;
  }
}

export const isFamily = h => h === 'A' || h === 'B';
export const otherFamily = h => h === 'A' ? 'B' : 'A';

/** The couple's board: two families (A and B) and where the couple is for each holiday and Shabbat.
    An event's host is A, B, 'home' (at our place) or 'oth' (somewhere else, named in place). */
export class KidsBoard extends Board {
  static defaults() {
    return { ...super.defaults(), fam: { A: { n: 'משפחה א׳', c: COLORS[0] }, B: { n: 'משפחה ב׳', c: COLORS[1] } } };
  }
  static fixCfg(c) {
    const d = this.defaults(); c = c || {};
    return { ...super.fixCfg(c), fam: { A: { ...d.fam.A, ...(c.fam?.A || {}) }, B: { ...d.fam.B, ...(c.fam?.B || {}) } } };
  }

  get kind() { return 'kids'; }
  get categories() { return CATEGORIES; }
  get label() { return this.short('A') + ' · ' + this.short('B'); }
  fam(h) { return this.cfg.fam?.[h] || KidsBoard.defaults().fam[h]; }
  /** "משפחת כהן" -> "כהן" */
  short(h) { return this.fam(h).n.replace(/^משפחת\s+/, ''); }

  hostName(h, e) { return isFamily(h) ? this.fam(h).n : h === 'home' ? 'בבית' : h === 'oth' ? (e?.place || 'אחר') : '?'; }
  /** A short label for chips and tables. */
  hostLabel(h, e) { return isFamily(h) ? this.short(h) : this.hostName(h, e); }
  atName(h, e) { return h === 'home' ? 'בבית' : isFamily(h) ? 'אצל ' + this.fam(h).n : this.hostName(h, e); }
  hostColor(h) { return isFamily(h) ? this.fam(h).c : h === 'home' ? 'var(--home)' : h === 'oth' ? 'var(--oth)' : '#999'; }

  /** Where the couple is expected for holiday k, evening n, on `date`: { h, why }, or null when not in the rotation. */
  predict(k, n, date) {
    const r = this.rule(k, n);
    if (isFamily(r)) return { h: r, why: 'לפי ההגדרות: תמיד אצל ' + this.fam(r).n };
    if (r === 'none') return null;
    const records = this.holidayRecords(k, n).filter(e => isFamily(e.host)).map(e => ({ date: e.date, side: e.host }));
    const p = predictAlternating(records, this.occDates(k, n), date, otherFamily);
    if (!p) return { h: null, why: 'אין עדיין היסטוריה לחג הזה' };
    return { h: p.side, why: 'ב־' + yearOf(p.from.date) + ' הייתם אצל ' + this.fam(p.from.side).n };
  }

  /** A holiday occurrence in one line, for lists. */
  summary(o) {
    const s = this.status(o) || { h: null, done: false, none: true };
    return { text: s.h ? this.atName(s.h, s.e) : s.none ? 'עוד לא נקבע' : 'עוד לא ידוע', color: this.hostColor(s.h), state: s.done ? 'done' : s.none ? 'none' : 'expected' };
  }

  /** Who and where, for one logged event. */
  describe(e) {
    const who = e.cat === 'hol' || e.cat === 'shab' ? this.atName(e.host, e) : e.host === 'oth' ? this.hostName('oth', e) : this.hostName(e.host, e); // a wedding of משפחת כהן's side: just the family
    return { who, color: this.hostColor(e.host) };
  }

  /** What is known about an occurrence: logged ({ h, e, done: true }), predicted ({ h, why, done: false }) or null. */
  status(o) {
    const a = this.actual(o.k, o.n, o.date);
    if (a) return { h: a.host, e: a, done: true };
    const p = this.predict(o.k, o.n, o.date);
    return p ? { ...p, done: false } : null;
  }
}
