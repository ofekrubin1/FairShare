// Unit tests for the domain logic (src/lib): no browser, no Firebase. Run: node --test tests/logic.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, fridayOf, isFriday, weekday } from '../src/lib/dates.js';
import { buildOccurrences, holidayName, onGatheringCandle, rotationRows } from '../src/lib/holidays.js';
import { predictAlternating } from '../src/lib/rotation.js';
import { KidsBoard } from '../src/lib/board.js';
import { eventsFromBackup, normalizeEvent } from '../src/lib/events.js';

const OCC = buildOccurrences(2022, 2030);
const first = (k, n, year) => OCC.find(o => o.k === k && o.n === n && o.date.startsWith(String(year)));
const hol = (id, k, n, date, host) => ({ id, cat: 'hol', hol: k, n, date, host });
const board = (events, cfg = {}) => new KidsBoard(cfg, Object.fromEntries(events.map(e => [e.id, e])), OCC);

test('dates: Friday of the weekend', () => {
  assert.equal(fridayOf('2026-12-11'), '2026-12-11'); // Friday
  assert.equal(fridayOf('2026-12-12'), '2026-12-11'); // Saturday -> yesterday
  assert.equal(fridayOf('2026-12-14'), '2026-12-18'); // Monday -> coming Friday
  assert.ok(isFriday('2026-12-18'));
  assert.equal(weekday(addDays('2026-12-18', 1)), 6);
});

test('holidays: Hebrew calendar dates', () => {
  assert.equal(first('pes', 1, 2026).date, '2026-04-02');      // 15 Nisan 5786
  assert.equal(first('pes', 2, 2026).date, '2026-04-08');      // שביעי של פסח
  assert.equal(first('rh', 1, 2026).date, '2026-09-12');       // 1 Tishri 5787
  assert.equal(first('yk', 1, 2026).date, '2026-09-21');
  assert.equal(holidayName('pes', 1), 'פסח · ליל הסדר');
  assert.equal(holidayName('han', 5), 'חנוכה · נר חמישי');
});

test('holidays: Hanukkah moves to the gathering candle', () => {
  const han = onGatheringCandle(OCC, 5).find(o => o.k === 'han' && o.d0.startsWith('2026'));
  assert.equal(han.n, 5);
  assert.equal(han.date, addDays(han.d0, 4));
  assert.deepEqual(rotationRows(5).filter(r => r.h.k === 'han').map(r => r.n), [5]);
});

test('rotation: alternates from the last known record', () => {
  const dates = ['2024-04-23', '2025-04-13', '2026-04-02', '2027-04-22'];
  const flip = s => s === 'A' ? 'B' : 'A';
  assert.equal(predictAlternating([], dates, '2026-04-02', flip), null);
  assert.equal(predictAlternating([{ date: '2025-04-13', side: 'A' }], dates, '2026-04-02', flip).side, 'B');
  assert.equal(predictAlternating([{ date: '2024-04-23', side: 'A' }], dates, '2026-04-02', flip).side, 'A');
  assert.equal(predictAlternating([{ date: '2024-04-23', side: 'A' }], dates, '2027-04-22', flip).side, 'B');
});

test('kids board: predicts, confirms and follows the rules', () => {
  const p25 = first('pes', 1, 2025), p26 = first('pes', 1, 2026);
  const b = board([hol('e1', 'pes', 1, p25.date, 'A')]);
  assert.equal(b.predict('pes', 1, p26.date).h, 'B');
  assert.match(b.predict('pes', 1, p26.date).why, /2025/);
  assert.equal(b.status(p26).done, false);
  assert.equal(b.status(p25).done, true);
  assert.equal(b.predict('pur', 1, first('pur', 1, 2026).date), null);            // not in the rotation
  assert.equal(b.predict('shav', 1, first('shav', 1, 2026).date).h, null);       // no history yet
  const always = board([], { rules: { pes_1: 'A' } });
  assert.equal(always.predict('pes', 1, p26.date).h, 'A');
  assert.equal(always.rule('pes', 2), 'alt');                                    // the other evening keeps its own rule
  assert.equal(board([], { hanN: 3 }).rule('han', 3), 'none');                   // Hanukkah is off by default
  assert.equal(board([], { hanN: 3, rules: { han: 'alt' } }).rule('han', 3), 'alt');
});

test('kids board: settings are completed with defaults', () => {
  const b = new KidsBoard({ fam: { A: { n: 'משפחת כהן' } } });
  assert.equal(b.fam('A').n, 'משפחת כהן');
  assert.ok(b.fam('A').c);
  assert.equal(b.short('A'), 'כהן');
  assert.equal(b.fam('B').n, 'משפחה ב׳');
});

test('events: old shapes and backups', () => {
  assert.deepEqual(normalizeEvent({ cat: 'hol', hol: 'pes7' }), { cat: 'hol', hol: 'pes', n: 2 });
  assert.equal(normalizeEvent({ cat: 'oth' }).cat, 'fam');
  const list = eventsFromBackup([{ id: 'a/b', cat: 'shab', date: '2026-01-02', host: 'A', junk: 1 }, { id: 'x', cat: 'nope', date: '2026-01-02' }, { id: 'y', cat: 'shab', date: 'bad' }]);
  assert.deepEqual(list, [{ id: 'a_b', cat: 'shab', date: '2026-01-02', host: 'A' }]);
});

/* ---------- the hosting parents' board ---------- */
import { ParentsBoard } from '../src/lib/parents-board.js';
import { boardFor, kindOf } from '../src/lib/boards.js';

const KIDS = [{ id: 'g1', n: 'דנה ורון' }, { id: 'g2', n: 'יואב ומיכל' }];
const parents = (events, cfg = {}) => new ParentsBoard({ kids: KIDS, ...cfg }, Object.fromEntries(events.map(e => [e.id, e])), OCC);
const visit = (id, k, n, date, guests, away = []) => ({ id, cat: 'hol', hol: k, n, date, guests, away });

test('parents board: each child family alternates on its own', () => {
  const p25 = first('pes', 1, 2025), p26 = first('pes', 1, 2026), p27 = first('pes', 1, 2027);
  const b = parents([visit('e1', 'pes', 1, p25.date, ['g1'], ['g2'])]);
  assert.equal(b.guest('g1', 'pes', 1, p26.date).side, 'out');
  assert.equal(b.guest('g2', 'pes', 1, p26.date).side, 'in');
  assert.equal(b.guest('g2', 'pes', 1, p27.date).side, 'out');
  assert.match(b.guest('g1', 'pes', 1, p26.date).why, /2025 היו אצלנו/);
  const s = b.status(p26);
  assert.deepEqual(s.coming.map(x => x.kid.id), ['g2']);
  assert.deepEqual(s.away.map(x => x.kid.id), ['g1']);
  assert.equal(s.done, false);
  assert.equal(b.summary(p26).text, 'אצלנו: יואב ומיכל');
  assert.equal(b.status(p25).done, true);
});

test('parents board: rules, logged records and unknowns', () => {
  const p26 = first('pes', 1, 2026), shav = first('shav', 1, 2026);
  assert.equal(parents([], { rules: { pes_1: 'all' } }).guest('g1', 'pes', 1, p26.date).side, 'in');
  assert.equal(parents([]).guest('g1', 'pur', 1, first('pur', 1, 2026).date).none, true);
  assert.equal(parents([]).guest('g1', 'shav', 1, shav.date).side, null);              // no history yet
  const logged = parents([visit('e1', 'shav', 1, shav.date, [], ['g1'])]);
  assert.deepEqual(logged.guest('g1', 'shav', 1, shav.date), { side: 'out', done: true });
  assert.equal(logged.guest('g2', 'shav', 1, shav.date).side, null);                    // not in that record
  assert.equal(logged.describe(logged.events.e1).who, 'אף אחד מהילדים');
});

test('parents board: settings, Friday dinners and board kinds', () => {
  const b = parents([{ id: 's1', cat: 'shab', date: '2026-12-04', guests: ['g1', 'g2'] }, { id: 's2', cat: 'shab', date: '2026-12-11', guests: ['g1'] }]);
  assert.deepEqual(b.fridayCounts(2026, '2026-12-31'), { g1: 2, g2: 1 });
  assert.equal(b.kids[0].c !== undefined, true);
  assert.ok(!b.kids.map(k => k.c).includes(b.nextColor()));
  assert.ok(!b.categories.some(c => c.k === 'wed'));
  assert.equal(kindOf({}), 'kids');
  assert.equal(kindOf({ kind: 'parents' }), 'parents');
  assert.ok(boardFor('parents', {}) instanceof ParentsBoard);
  assert.ok(boardFor(undefined, {}) instanceof KidsBoard);
});
