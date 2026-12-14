// What one logged event looks like, and helpers to create and clean events.

export const CATEGORIES = [
  { k: 'hol', n: 'חג' }, { k: 'shab', n: 'שבת' }, { k: 'wed', n: 'חתונה' }, { k: 'bday', n: 'יום הולדת' }, { k: 'fam', n: 'אירוע אחר' },
];
/* 'oth' was a separate category in older versions; it is now part of 'fam' (אירוע אחר). */
export const CATEGORY_NAME = { ...Object.fromEntries(CATEGORIES.map(c => [c.k, c.n])), oth: 'אירוע אחר' };
export const WEDDING_STATUS = [['invited', 'הוזמנו'], ['yes', 'אישרנו הגעה'], ['no', 'לא מגיעים']];
/** Fields an event may carry (used when importing). */
export const EVENT_KEYS = ['cat', 'hol', 'n', 'date', 'host', 'place', 'venue', 'title', 'gift', 'status', 'note', 'ts'];

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** A new event with every field present. */
export const newEvent = fields => ({ id: newId(), ts: Date.now(), n: 1, place: '', title: '', gift: '', note: '', status: '', ...fields });

/* Older versions stored שביעי של פסח and שמחת תורה as holidays of their own. */
const LEGACY_HOLIDAY = { pes7: ['pes', 2], st: ['suk', 2] };
export function normalizeEvent(e) {
  if (!e) return e;
  if (e.cat === 'hol' && LEGACY_HOLIDAY[e.hol]) return { ...e, hol: LEGACY_HOLIDAY[e.hol][0], n: LEGACY_HOLIDAY[e.hol][1] };
  if (e.cat === 'oth') return { ...e, cat: 'fam' };
  return e;
}

/** Events from a backup file: only well-formed ones, only known fields, safe ids. */
export function eventsFromBackup(list) {
  return (Array.isArray(list) ? list : [])
    .filter(e => e && typeof e.id === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.date || '') && CATEGORY_NAME[e.cat])
    .map(e => {
      const o = { id: e.id.replace(/[^\w-]/g, '_') };
      for (const k of EVENT_KEYS) if (e[k] !== undefined) o[k] = e[k];
      return normalizeEvent(o);
    });
}
