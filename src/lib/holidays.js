// The Jewish holidays the app tracks, and their dates from the browser's Hebrew calendar.
import { addDays, byDate, fmt, isoUTC } from './dates.js';

/* ev:false = the gathering is at the end of the day itself (break fast); otherwise the evening before.
   parts: evenings of one holiday that each have their own rotation (o = days after the first one, fn = full name).
   nights: Hanukkah, where any of 8 candles can be logged and only the family's gathering candle rotates.
   r: the default rotation rule. */
export const HOLIDAYS = [
  { k: 'rh', n: 'ראש השנה', m: 'Tishri', d: 1, r: 'alt', parts: [{ l: 'ערב ראשון', o: 0 }, { l: 'ערב שני', o: 1 }] },
  { k: 'yk', n: 'יום כיפור', sub: 'שבירת הצום', m: 'Tishri', d: 10, r: 'alt', ev: false },
  { k: 'suk', n: 'סוכות', m: 'Tishri', d: 15, r: 'alt', parts: [{ l: 'ערב סוכות', fn: 'סוכות', o: 0 }, { l: 'שמחת תורה', fn: 'שמחת תורה', o: 7, r: 'none' }] },
  { k: 'han', n: 'חנוכה', m: 'Kislev', d: 25, r: 'none', nights: 8 },
  { k: 'pur', n: 'פורים', m: ['Adar', 'Adar II'], d: 14, r: 'none' },
  { k: 'pes', n: 'פסח', m: 'Nisan', d: 15, r: 'alt', parts: [{ l: 'ליל הסדר', fn: 'פסח · ליל הסדר', o: 0 }, { l: 'שביעי של פסח', fn: 'שביעי של פסח', o: 6 }] },
  { k: 'atz', n: 'יום העצמאות', m: 'Iyar', d: 5, r: 'none' },
  { k: 'shav', n: 'שבועות', m: 'Sivan', d: 6, r: 'alt' },
];
export const HOLIDAY = Object.fromEntries(HOLIDAYS.map(h => [h.k, h]));
export const ORDINALS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];

export const partOf = (k, n) => HOLIDAY[k]?.parts?.[(n || 1) - 1];
export const nightLabel = (k, n) => partOf(k, n)?.l || (k === 'han' ? 'נר ' + ORDINALS[(n || 1) - 1] : '');
export const hasEvenings = k => Boolean(HOLIDAY[k]?.parts || HOLIDAY[k]?.nights);
export const eveningCount = k => HOLIDAY[k]?.parts?.length || HOLIDAY[k]?.nights || 1;
/** Days from the holiday's first day to evening n (Hanukkah: candle n). */
export const eveningOffset = (k, n) => partOf(k, n) ? partOf(k, n).o : (n || 1) - 1;

export function holidayName(k, n) {
  const p = partOf(k, n);
  if (p) return p.fn || HOLIDAY[k].n + ' · ' + p.l;
  return (HOLIDAY[k]?.n || 'חג') + (k === 'han' ? ' · ' + nightLabel(k, n) : '');
}

/** One row per evening that has its own rotation. Hanukkah has one: the family's gathering candle. */
export const rotationRows = hanN => HOLIDAYS.flatMap(h => h.nights
  ? [{ h, n: hanN }]
  : Array.from({ length: h.parts?.length || 1 }, (_, i) => ({ h, n: i + 1 })));

/** The evening the family gathers, for a holiday whose day is `date`. */
export const gatheringDate = (k, date) => HOLIDAY[k]?.ev === false ? date : addDays(date, -1);
export const whenText = (k, date) => fmt(gatheringDate(k, date)) + ' בערב';

/** Every holiday evening from Jan 1 of fromYear up to (not including) toYear: [{k, n, date, d0}], by date.
    d0 is the holiday's first day; date is this evening's day. */
export function buildOccurrences(fromYear, toYear) {
  const out = [];
  let hebrew;
  try { hebrew = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' }); }
  catch { return out; }
  for (let t = Date.UTC(fromYear, 0, 1); t < Date.UTC(toYear, 0, 1); t += 864e5) {
    const p = hebrew.formatToParts(new Date(t));
    const m = p.find(x => x.type === 'month').value, d = +p.find(x => x.type === 'day').value;
    for (const h of HOLIDAYS) {
      if (h.d !== d || !(Array.isArray(h.m) ? h.m.includes(m) : h.m === m)) continue;
      let first = t;
      if (h.k === 'atz') { // Independence Day moves off Friday, Saturday and Monday
        const w = new Date(t).getUTCDay();
        if (w === 5) first -= 864e5; else if (w === 6) first -= 2 * 864e5; else if (w === 1) first += 864e5;
      }
      (h.parts || [{ o: 0 }]).forEach((pt, i) => out.push({ k: h.k, n: i + 1, date: isoUTC(first + pt.o * 864e5), d0: isoUTC(first) }));
    }
  }
  return out.sort(byDate);
}

/** Hanukkah occurrences moved to the candle the family gathers on. */
export const onGatheringCandle = (occ, hanN) =>
  occ.map(o => o.k === 'han' ? { ...o, n: hanN, date: addDays(o.d0, hanN - 1) } : o).sort(byDate);
