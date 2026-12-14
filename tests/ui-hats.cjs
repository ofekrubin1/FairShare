// UI test for the two hats: a parents' board from scratch (setup steps, history grid, Friday dinner,
// a birthday), then a couple's board for the same person, and switching between them.
// Needs: `npm run emu` + `npm run test-server` (port 5160). Run: node tests/ui-hats.cjs [screenshots folder]
const { chromium } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:5160';
const RUN = Date.now().toString(36);
const SHOTS = (process.argv[2] || require('os').tmpdir()) + '/';
const assert = (ok, what) => { if (!ok) throw new Error('FAILED: ' + what); console.log('ok  ', what); };

(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  const text = sel => p.$eval(sel, e => e.innerText);
  const shot = name => p.screenshot({ path: SHOTS + 'hats-' + name + '.png', fullPage: true });
  const wait = ms => p.waitForTimeout(ms);

  await p.goto(URL);
  await p.evaluate(e => localStorage.fsTestUser = JSON.stringify({ email: e, name: 'סבתא' }), 'grandma.' + RUN + '@x.test');
  await p.click('.gbtn');
  await p.waitForSelector('.hatc[data-a=create][data-v=parents]');
  await shot('1-hats');
  assert((await p.$$('.hatc')).length === 2, 'start screen offers two hats');

  // a parents' board: step 1, who is in the family
  await p.click('.hatc[data-v=parents]');
  await p.waitForSelector('.setup #fn-hosts');
  await p.fill('#fn-hosts', 'סבא וסבתא לוי'); await p.press('#fn-hosts', 'Tab');
  for (const n of ['דנה ורון', 'יואב ומיכל']) { await p.fill('#kid-name', n); await p.click('#kidf button[type=submit]'); await wait(400); }
  await wait(500); await shot('2-setup-family');
  assert((await p.$$('.setup .famrow')).length === 3, 'hosts and two child families');

  // step 2: the history grid. Dana came for the Seder last year, Yoav was at the in-laws.
  await p.click('[data-a=setup][data-v="2"]');
  await p.waitForSelector('table.fill');
  const Y = new Date().getFullYear();
  const lastSeder = `table.fill tr:has(td:text-is("פסח · ליל הסדר")) [data-a=pfill][data-d^="${Y}"]`;
  await p.click(lastSeder); await wait(400);                                 // דנה: אצלנו
  await p.click('[data-a=fillkid] >> nth=1'); await wait(300);
  await p.click(lastSeder); await wait(300); await p.click(lastSeder); await wait(400); // יואב: אצלם
  await shot('3-setup-grid');
  const nextSeder = await p.$eval(`table.fill tr:has(td:text-is("פסח · ליל הסדר")) td:last-child`, e => e.innerText);
  assert(nextSeder.includes('אצלנו'), 'next year Yoav is expected with us (' + nextSeder + ')');
  await p.click('[data-a=setupdone]');
  await p.waitForSelector('#hero .hero');
  await wait(500); await shot('4-parents-home');
  assert((await text('nav')).includes('אצלנו'), 'parents nav says אצלנו');

  // the history table and the next Seder in the plan
  await p.click('[data-a=table]'); await wait(500); await shot('5-parents-table');
  assert((await p.$$('table .kdots i')).length > 0, 'history table shows who came');

  // Friday dinner: one tap
  await p.click('[data-a=tab][data-v=home]'); await wait(300);
  await p.click('[data-a=pshab] >> nth=0'); await wait(500);
  assert(await p.$eval('[data-a=pshab] >> nth=0', e => e.getAttribute('aria-pressed')) === 'true', 'Friday dinner saved');

  // a birthday at our place
  await p.click('#fab'); await p.waitForSelector('#frm');
  assert(!(await p.$('[data-a=fc][data-v=wed]')), 'no weddings on a parents board');
  await p.click('[data-a=fc][data-v=bday]');
  await p.fill('#f-title', 'יום הולדת 5 לנועם');
  await p.fill('#f-date', `${Y + 1}-01-20`);
  await p.click('[data-a=fg] >> nth=0');
  await shot('6-parents-form');
  await p.click('#frm button[type=submit]'); await wait(600);
  assert((await text('#view')).includes('יום הולדת 5 לנועם'), 'birthday shows on the home screen');

  // settings: rules for parents, and a second hat
  await p.click('[data-a=tab][data-v=set]'); await wait(400); await shot('7-parents-settings');
  assert((await text('#view')).includes('כולם אצלנו'), 'parents rotation options');
  await p.click('[data-a=addboard]'); await p.waitForSelector('.hatc[data-v=kids]');
  await p.click('.hatc[data-v=kids]');
  await p.waitForSelector('.setup #fn-A');
  await p.fill('#fn-A', 'משפחת לוי'); await p.press('#fn-A', 'Tab');
  await p.fill('#fn-B', 'משפחת כהן'); await p.press('#fn-B', 'Tab');
  await p.click('[data-a=setup][data-v="2"]'); await p.waitForSelector('table.fill');
  const kidsSeder = `table.fill tr:has(td:text-is("פסח · ליל הסדר")) [data-a=fill][data-d^="${Y}"]`;
  await p.click(kidsSeder); await wait(400);                                // אצל לוי
  await shot('8-kids-grid');
  const kidsNext = await p.$eval(`table.fill tr:has(td:text-is("פסח · ליל הסדר")) td:last-child`, e => e.innerText);
  assert(kidsNext.includes('כהן'), 'the couple is expected at the other family next year (' + kidsNext + ')');
  await p.click('[data-a=setupdone]'); await p.waitForSelector('#hero .hero'); await wait(400);
  await shot('9-kids-home');

  // switching hats
  assert(await p.isVisible('#hat'), 'hat button shows with two boards');
  await p.click('#hat'); await p.waitForSelector('[data-a=pick]'); await wait(800);
  await shot('10-choose');
  assert((await p.$$('[data-a=pick]')).length === 2, 'both boards to choose from');
  await p.click('[data-a=pick]:has-text("הורים מארחים")'); await p.waitForSelector('#hero .hero'); await wait(500);
  assert((await text('nav')).includes('אצלנו'), 'back on the parents board');

  // a fresh visit asks which hat
  await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.waitForSelector('[data-a=pick]', { timeout: 10000 });
  assert(true, 'a new visit asks which hat');

  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await b.close();
  if (errs.length) process.exit(1);
})().catch(e => { console.error(e.message || e); process.exit(1); });
