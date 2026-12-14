// Dates are ISO strings (YYYY-MM-DD). Day numbers count days since 1970-01-01 in UTC,
// so date math never depends on the device's time zone or daylight saving.

const pad = n => String(n).padStart(2, '0');

/** A local Date as YYYY-MM-DD (the date the person sees on their device). */
export const isoLocal = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
/** A UTC timestamp as YYYY-MM-DD. */
export const isoUTC = t => { const d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
export const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const addDays = (s, n) => isoUTC((dayNum(s) + n) * 864e5);
export const daysBetween = (from, to) => dayNum(to) - dayNum(from);
/** 0 = Sunday … 6 = Saturday. */
export const weekday = s => new Date(dayNum(s) * 864e5).getUTCDay();
export const yearOf = s => +s.slice(0, 4);
export const isFriday = s => Boolean(s) && weekday(s) === 5;
export const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;

export const TODAY = isoLocal(new Date());

/** The Friday of this weekend: the day itself on Friday, the day before on Saturday, otherwise the coming Friday. */
export function fridayOf(s) {
  const w = weekday(s);
  return w === 5 ? s : w === 6 ? addDays(s, -1) : addDays(s, 5 - w);
}

const weekdayFmt = new Intl.DateTimeFormat('he', { weekday: 'short', timeZone: 'UTC' });
/** "3.4" */
export const dayMonth = s => (+s.slice(8, 10)) + '.' + (+s.slice(5, 7));
/** "ה׳ 3.4" */
export const fmtShort = s => weekdayFmt.format(new Date(dayNum(s) * 864e5)).replace(/^יום\s*/, '') + ' ' + dayMonth(s);
/** The Fridays of the coming weekends, starting with this one. */
export const nextFridays = (s, n) => Array.from({ length: n }, (_, i) => addDays(fridayOf(s), 7 * i));
/** "יום ה׳ 3.4.25" */
export function fmt(s) {
  const [y, m, d] = s.split('-');
  return weekdayFmt.format(new Date(dayNum(s) * 864e5)) + ' ' + (+d) + '.' + (+m) + '.' + y.slice(2);
}
