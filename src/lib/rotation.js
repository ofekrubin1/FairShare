// The rotation rule both kinds of board share: whoever had the holiday last time, the other side has it next time.
import { byDate, dayNum } from './dates.js';

/** A record within this many days of an occurrence belongs to that occurrence. */
export const SAME_OCCURRENCE_DAYS = 3;
export const sameOccurrence = (a, b) => Math.abs(dayNum(a) - dayNum(b)) <= SAME_OCCURRENCE_DAYS;

/**
 * Predict by alternation.
 * records:  past records of this holiday evening, each { date, side } with a known side.
 * occDates: the dates this holiday evening falls on, over the years.
 * flip:     side -> the other side.
 * Returns { side, from } (from = the record it is based on), or null with no earlier record.
 */
export function predictAlternating(records, occDates, date, flip) {
  const before = dayNum(date) - SAME_OCCURRENCE_DAYS;
  const prev = records.filter(r => dayNum(r.date) < before).sort(byDate).pop();
  if (!prev) return null;
  const from = dayNum(prev.date) + SAME_OCCURRENCE_DAYS, to = dayNum(date) + SAME_OCCURRENCE_DAYS;
  const steps = occDates.filter(d => dayNum(d) > from && dayNum(d) <= to).length;
  return { side: steps % 2 ? flip(prev.side) : prev.side, from: prev };
}
