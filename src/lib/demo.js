// Sample data for trying the app ("טעינת נתוני דוגמה").
import { addDays, fridayOf } from './dates.js';
import { HOLIDAY } from './holidays.js';
import { COLORS, otherFamily } from './board.js';

/** A couple's board with a few years of holidays, recent Shabbatot, weddings and events. Returns { cfg, events }. */
export function kidsDemo(occ, today) {
  const events = [];
  let i = 0;
  const add = e => events.push({ id: 'demo' + (i++), ts: Date.now(), n: 1, place: '', title: '', gift: '', note: '', status: '', ...e });

  const start = { rh: 'A', yk: 'B', suk: 'B', pes: 'B', shav: 'A' }, second = { rh: 'B', pes: 'A' };
  for (const k in start) {
    let h = start[k], h2 = second[k];
    for (const o of occ.filter(o => o.k === k && o.n === 1 && o.date >= '2022-09-01' && o.date <= today)) {
      add({ cat: 'hol', hol: k, date: o.date, host: h });
      if (h2) { add({ cat: 'hol', hol: k, n: 2, date: addDays(o.date, HOLIDAY[k].parts[1].o), host: h2 }); h2 = otherFamily(h2); }
      h = otherFamily(h);
    }
  }
  for (const o of occ.filter(o => o.k === 'han' && o.d0 >= '2024-01-01' && o.d0 <= today)) {
    add({ cat: 'hol', hol: 'han', n: 1, date: o.d0, host: 'home' });
    add({ cat: 'hol', hol: 'han', n: 5, date: addDays(o.d0, 4), host: 'B' });
  }
  const pattern = ['A', 'B', 'home', 'A', 'B', 'A', 'home', 'B', 'A', 'B', 'home', 'A', 'B', 'A', 'home', 'B'];
  let f = fridayOf(today); if (f > today) f = addDays(f, -7);
  pattern.forEach((h, j) => add({ cat: 'shab', date: addDays(f, -7 * j), host: h }));

  [['נועה ואיתי', '2025-06-12', 'A', '', 600], ['שירה ודניאל', '2025-10-23', 'oth', 'חברים מהעבודה', 500], ['מאיה ועומר', '2026-08-27', 'B', '', 800]]
    .forEach(([title, date, host, place, gift]) => add({ cat: 'wed', title, date, host, place, gift }));
  [['יעל ורועי', '2027-01-14', 'A', '', 'yes'], ['תמר ואלון', '2027-03-04', 'oth', 'חברים מהצבא', 'invited'], ['הדס ויונתן', '2027-05-20', 'B', '', 'invited']]
    .forEach(([title, date, host, place, status]) => add({ cat: 'wed', title, date, host, place, status }));
  add({ cat: 'fam', title: 'ברית לאחיין', date: '2026-02-18', host: 'A' });
  add({ cat: 'fam', title: 'בר מצווה לבן הדוד', date: '2026-11-05', host: 'B' });
  add({ cat: 'bday', title: 'יום הולדת 60 לאבא', date: '2026-07-09', host: 'A' });

  return { cfg: { fam: { A: { n: 'משפחת כהן', c: COLORS[0] }, B: { n: 'משפחת לוי', c: COLORS[1] } }, demo: true }, events };
}
