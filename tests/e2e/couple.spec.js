// The couple's board (two rotations): setup, the history grid, the plan, the sheet, history, settings, data.
import { test, expect, newBoard, typeAndLeave, tab, toast, fillLatestYear, gridRow, openSheet, SAMPLE_IMPORT, THIS_YEAR, synced, slideDelete } from './helpers.js';

/** A couple's board named לוי / כהן, past setup. */
async function coupleBoard(page, { history = false } = {}) {
  await newBoard(page, 'kids', 'דנה');
  await typeAndLeave(page, '#fn-A', 'משפחת לוי');
  await typeAndLeave(page, '#fn-B', 'משפחת כהן');
  await page.locator('[data-a=setup][data-v="2"]').click();
  await expect(page.locator('table.fill')).toBeVisible();
  if (history) await fillLatestYear(page, 'fill'); // last time, every holiday was at לוי
  await page.locator('[data-a=setupdone]').click();
}

test('setup: names, then the history grid cycles and the rotation predicts next year', async ({ page }) => {
  await newBoard(page, 'kids', 'דנה');
  await expect(page.locator('.setup .kick')).toHaveText('שלב 1 מתוך 2');
  await expect(page.locator('nav')).toBeHidden(); // no tab leads out of the steps by mistake
  await expect(page.locator('#fn-A')).toHaveValue(''); // nothing to erase before typing
  await expect(page.locator('#fn-A')).toHaveAttribute('placeholder', 'המשפחה הראשונה');
  await typeAndLeave(page, '#fn-A', 'משפחת לוי');
  await typeAndLeave(page, '#fn-B', 'משפחת כהן');
  await page.locator('[data-a=setup][data-v="2"]').click();
  await expect(page.locator('.setup .kick')).toHaveText('שלב 2 מתוך 2');

  // one tap per choice: לוי → כהן → בבית → empty
  const row = gridRow(page, 'ראש השנה · ערב ראשון');
  const cell = row.locator('[data-a=fill]').last(), next = row.locator('td').last();
  await expect(next).toHaveText('?');
  await cell.click(); await expect(cell).toHaveText('לוי'); await expect(next).toHaveText('כהן');
  await cell.click(); await expect(cell).toHaveText('כהן'); await expect(next).toHaveText('לוי');
  await cell.click(); await expect(cell).toHaveText('בבית');
  await cell.click(); await expect(cell).toHaveText('+'); await expect(next).toHaveText('?');

  // only holidays in the rotation, and the future is not editable
  await expect(page.locator('table.fill')).not.toContainText('חנוכה');
  await expect(page.locator(`table.fill [data-a=fill][data-d^="${THIS_YEAR + 1}"]`)).toHaveCount(0);

  await page.locator('[data-a=setupdone]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('תכנון');
});

test('history: one family at a time', async ({ page }) => {
  await coupleBoard(page);
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו \d+ רישומים לדוגמה/);
  await tab(page, 'log');
  const rows = page.locator('#view .row[data-a=edit]');
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  const fam = page.locator('#view .ffam [data-a=ffam][data-v=A]'), name = await fam.innerText();
  await fam.click();
  await expect(fam).toHaveAttribute('aria-pressed', 'true');
  await expect(rows.first()).toContainText(name);
  const some = await rows.count();
  expect(some).toBeLessThan(all);
  for (let i = 0; i < some; i++) await expect(rows.nth(i)).toContainText(name);
  await page.locator('#view .ffam [data-v=all]').click();
  await expect(rows).toHaveCount(all);
});

test('the plan: confirm the next holiday in one tap, and undo', async ({ page }) => {
  await coupleBoard(page, { history: true });
  const hero = page.locator('#hero .hero').first();
  await expect(hero.locator('.kick')).toHaveText('החג הבא');
  await expect(hero.locator('.host')).toHaveText(/אצל משפחת כהן/); // the other family's turn
  await expect(hero.locator('.why')).toContainText('הייתם אצל משפחת לוי'); // last time

  await hero.locator('[data-a=confirm]').click();
  await expect(hero.locator('.saved')).toHaveText('נשמר ביומן');
  await expect(toast(page)).toHaveText('נשמר ביומן');
  await page.locator('#tact').click(); // undo
  await expect(hero.locator('[data-a=confirm]')).toBeVisible();

  // a different choice
  await hero.locator('[data-a=occ]').click();
  await page.locator('#frm [data-a=fho][data-v=home]').click();
  await page.locator('#frm button[type=submit]').click();
  await expect(hero.locator('.host')).toHaveText('בבית');

  // the next holidays as compact cards to swipe, a dot each; the card in view stands out
  const cards = page.locator('#hero .heros > .hero');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toHaveClass(/on/);
  await expect(cards.first().locator('.strip')).toHaveCount(0); // compact: the past years are in the table
  const dot = page.locator('#hero [data-a=hgo]').nth(2);
  await dot.click();
  await expect(dot).toHaveClass(/on/);
  await expect(cards.nth(2)).toHaveClass(/on/);
  await expect(cards.first()).not.toHaveClass(/on/);
  await expect(cards.nth(1).locator('.kick')).toHaveText('אחר כך');
  await expect(cards.nth(2).locator('.kick')).toHaveText('ואז');
  await page.locator('#hero [data-a=table]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('מה היה');
  await expect(page.locator('#view table .tag').first()).toBeVisible();
});

test('four weekends, one tap each (again to clear), and this year\'s balance', async ({ page }) => {
  await coupleBoard(page);
  await page.locator('#view [data-a=demo]').click(); // the plan shows once there is something logged
  await expect(toast(page)).toHaveText(/נטענו \d+ רישומים לדוגמה/);
  const weekends = page.locator('#view .wk');
  await expect(weekends).toHaveCount(4);
  await expect(weekends.first()).toContainText('השבוע');
  const a = weekends.first().locator('[data-a=shab][data-h=A]'), b = weekends.first().locator('[data-a=shab][data-h=B]');
  await a.click();
  await expect(a).toHaveAttribute('aria-pressed', 'true');
  await expect(toast(page)).toHaveText(/נשמר: שבת אצל/);
  await b.click();
  await expect(b).toHaveAttribute('aria-pressed', 'true');
  await expect(a).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#view .legend')).toContainText('שבתות ב־' + THIS_YEAR);
  await b.click(); // again: cleared
  await expect(b).toHaveAttribute('aria-pressed', 'false');
  await expect(toast(page)).toHaveText(/בוטל: שבת אצל/);
  const later = weekends.nth(3).locator('[data-a=shab][data-h=home]'); // a month ahead
  await later.click();
  await expect(later).toHaveAttribute('aria-pressed', 'true');

  // the coming holidays are the cards at the top now, not a list
  await expect(page.locator('#hero .heros > .hero')).toHaveCount(3);
  await expect(page.locator('#view .row[data-a=occ]')).toHaveCount(0);
});

test('the sheet: weddings, Shabbat, holidays — checks, edit, delete and undo', async ({ page }) => {
  await coupleBoard(page);
  const sheet = page.locator('#frm'), save = sheet.locator('button[type=submit]'), err = sheet.locator('.err');

  // a wedding: name and side are required
  await openSheet(page);
  await expect(sheet.locator('h2')).toHaveText('אירוע חדש');
  await sheet.locator('[data-a=fc][data-v=wed]').click();
  await save.click();
  await expect(err).toHaveText('כתבו שם לאירוע');
  await sheet.locator('#f-title').fill('נועה ואיתי');
  await sheet.locator('#f-date').fill(`${THIS_YEAR + 1}-03-10`);
  await save.click();
  await expect(err).toHaveText('בחרו מאיזה צד');
  await sheet.locator('[data-a=fho][data-v=A]').click();
  await sheet.locator('[data-a=fst][data-v=yes]').click();
  await sheet.locator('#f-gift').fill('600');
  await save.click();
  await expect(toast(page)).toHaveText('נשמר: חתונה לנועה ואיתי');
  // the plan lists it under upcoming events, saying what kind it is
  await expect(page.locator('#view .sh h3', { hasText: 'אירועים קרובים' })).toBeVisible();
  await expect(page.locator('#view .row', { hasText: 'חתונה לנועה ואיתי' })).toBeVisible();
  await expect(page.locator('#view .pill.yes')).toHaveText('מגיעים');

  // Shabbat must be a Friday
  await openSheet(page);
  await sheet.locator('[data-a=fc][data-v=shab]').click();
  await sheet.locator('#f-date').fill('2026-01-01'); // a Thursday
  await sheet.locator('#f-date').dispatchEvent('change');
  await expect(err).toHaveText(/זה לא יום שישי/);
  await sheet.locator('#f-date').fill('2026-01-02');
  await sheet.locator('#f-date').dispatchEvent('change');
  await expect(err).toHaveCount(0);
  await sheet.locator('[data-a=fho][data-v=home]').click();
  await save.click();
  await expect(toast(page)).toHaveText(/נשמר/);

  // a holiday evening, somewhere else
  await openSheet(page);
  await sheet.locator('[data-a=fh][data-v=pes]').click();
  await sheet.locator('[data-a=fn][data-v="2"]').click();
  await expect(sheet).toContainText('שביעי של פסח');
  await sheet.locator('[data-a=fho][data-v=oth]').click();
  await sheet.locator('#f-place').fill('חברים בצפון');
  await save.click();
  await expect(toast(page)).toHaveText(/נשמר/);

  // edit and delete from the history
  await tab(page, 'log');
  await page.locator('#view .row', { hasText: 'נועה ואיתי' }).click();
  await expect(sheet.locator('h2')).toHaveText('עריכה');
  await sheet.locator('#f-title').fill('נועה ואיתי כהן');
  await save.click();
  await expect(toast(page)).toHaveText('העדכון נשמר');
  const row = page.locator('#view .row', { hasText: 'נועה ואיתי כהן' });
  await row.click();
  await expect(sheet.locator('[data-a=del]')).toHaveCount(0); // deleting is by sliding the row
  await sheet.locator('[data-a=close]').first().click();
  await expect(page.locator('#view .swhint')).toHaveText('למחיקה מחליקים אירוע ימינה');
  await slideDelete(page, row);
  await expect(toast(page)).toHaveText('נמחק: חתונה לנועה ואיתי כהן');
  await expect(row).toHaveCount(0);
  await page.locator('#tact').click();
  await expect(row).toHaveCount(1);
  await expect(page.locator('#view .row', { hasText: 'חברים בצפון' })).toHaveCount(1);

  // closing the sheet: ✕, Escape, and a tap outside
  await openSheet(page);
  await sheet.locator('[data-a=close]').click();
  await expect(sheet).toHaveCount(0);
  await openSheet(page);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await openSheet(page);
  await page.locator('.ov').click({ position: { x: 10, y: 10 } });
  await expect(sheet).toHaveCount(0);
});

test('history: filters, older Shabbatot, wedding archive and the table', async ({ page }) => {
  await coupleBoard(page);
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו/);
  // upcoming events on the plan: weddings, birthdays and other events, each saying what it is
  const upcoming = page.locator('#view section', { hasText: 'אירועים קרובים' }).locator('.row');
  await expect(upcoming).toHaveCount(3); // the sample's future ones
  await expect(upcoming.first()).toContainText('חתונה ל');
  await tab(page, 'log');
  await page.locator('#view [data-a=fcat][data-v=wed]').click();
  await expect(page.locator('#view [data-a=fcat][aria-selected=true]')).toHaveText('חתונה');

  await page.locator('#view [data-a=fwed][data-v=arc]').click();
  await expect(page.locator('#view .note')).toContainText('סה״כ מתנות בארכיון');

  await page.locator('#view [data-a=fcat][data-v=hol]').click();
  await page.locator('#fhol').selectOption('pes');
  const rows = page.locator('#view .row');
  await expect(rows.first()).toBeVisible();
  for (const t of await rows.allInnerTexts()) expect(t).toContain('פסח');

  await page.locator('#view [data-a=fcat][data-v=shab]').click();
  const before = await rows.count();
  await page.locator('#view [data-a=shmore]').click();
  await expect.poll(() => rows.count()).toBeGreaterThan(before);

  await page.locator('#view [data-a=fcat][data-v=all]').click();
  await expect(rows.first()).toBeVisible();

  await page.locator('#view [data-a=lview][data-v=table]').click();
  await expect(page.locator('#view table tbody tr').first()).toBeVisible();
  await expect(page.locator('#view table .tag').first()).toBeVisible();
  await expect(page.locator('#view table .tag.p').first()).toBeVisible(); // next year's guesses
});

test('settings: names, colours, rotation rules and the Hanukkah candle stay after a reload', async ({ page }) => {
  await coupleBoard(page);
  await tab(page, 'set');
  await typeAndLeave(page, '#fn-A', 'משפחת לוינסון');

  await page.locator('#view [data-a=colopen][data-v=B]').click();
  const pick = page.locator('#view .swpop [data-a=col]').nth(5);
  const color = await pick.getAttribute('data-v');
  await pick.click();
  await expect(page.locator('#view .swpop')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--B').trim())).toBe(color);

  await expect(page.locator('#view [data-hann]')).toHaveCount(0);
  await page.locator('#view select[data-rule=han]').selectOption('alt');
  await page.locator('#view select[data-hann]').selectOption('3');
  await page.locator('#view select[data-rule=rh_1]').selectOption('A');

  await synced(page);
  await page.reload();
  await expect(page.locator('#fn-A')).toHaveValue('משפחת לוינסון');
  await expect(page.locator('#view select[data-rule=han]')).toHaveValue('alt');
  await expect(page.locator('#view select[data-hann]')).toHaveValue('3');
  await expect(page.locator('#view select[data-rule=rh_1]')).toHaveValue('A');
  await expect(page.locator('#view select[data-rule=rh_1] option[value=A]')).toHaveText('תמיד אצל לוינסון');
  await expect(page.locator('nav [aria-current=page]')).toHaveText('הגדרות'); // the tab is remembered
});

test('data: sample data, wipe everything, and import from the old version', async ({ page }) => {
  await coupleBoard(page);
  await tab(page, 'set');
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו \d+ רישומים לדוגמה/);
  await tab(page, 'home');
  await expect(page.locator('#view .demo')).toBeVisible();

  await tab(page, 'set');
  await page.locator('#view [data-a=wipe]').click();
  await expect(page.locator('.sheet h2')).toHaveText('למחוק הכל?');
  await page.locator('.sheet [data-a=close]').click();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await page.locator('#view [data-a=wipe]').click();
  await page.locator('.sheet [data-a=wipeok]').click();
  await expect(toast(page)).toHaveText('כל הנתונים נמחקו');
  await tab(page, 'home');
  await expect(page.locator('#view .tip [data-a=demo]')).toBeVisible(); // nothing logged: the reminder offers sample data too

  await tab(page, 'set');
  await page.locator('#imp').setInputFiles(SAMPLE_IMPORT);
  await expect(toast(page)).toHaveText('יובאו 55 רישומים');
  await tab(page, 'log');
  await expect(page.locator('#view .row').first()).toBeVisible();
});

test('history can wait: skip it, a reminder on the plan opens it, and ✕ hides the reminder for good', async ({ page }) => {
  await newBoard(page, 'kids', 'דנה');
  await page.locator('[data-a=setup][data-v="2"]').click();
  await expect(page.locator('table.fill')).toBeVisible();
  await page.locator('[data-a=setupskip]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('תכנון');
  const tip = page.locator('#view .tip');
  await expect(tip).toContainText('איפה הייתם בחגים האחרונים?');
  await expect(page.locator('#view .wk')).toHaveCount(4); // the plan is there anyway
  await tip.locator('[data-a=setup]').click();
  await expect(page.locator('table.fill')).toBeVisible();
  await expect(page.locator('[data-a=setupskip]')).toHaveCount(0); // later, from the reminder: just סיום
  await page.locator('[data-a=setupdone]').click();
  await expect(tip).toBeVisible();
  await tip.locator('[data-a=nofill]').click();
  await expect(tip).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#view .wk')).toHaveCount(4);
  await expect(page.locator('#view .tip')).toHaveCount(0);
});

test('Independence Day is in the rotation by default', async ({ page }) => {
  await coupleBoard(page);
  await tab(page, 'set');
  await expect(page.locator('#view select[data-rule=atz]')).not.toHaveValue('none');
});

test('sample data on the test server: in settings even with data, asking before it replaces it', async ({ page }) => {
  await coupleBoard(page, { history: true });
  await tab(page, 'set');
  await page.locator('#view [data-a=demo]').click();
  await expect(page.locator('.sheet h2')).toHaveText('לטעון נתוני דוגמה?');
  await page.locator('.sheet [data-a=demook]').click();
  await expect(toast(page)).toHaveText(/נטענו \d+ רישומים לדוגמה/);
  await expect(page.locator('#view [data-a=demo]')).toBeVisible(); // still there for another go
});

test('a birthday asks whom it is for, and the plan says "יום הולדת ל…"', async ({ page }) => {
  await coupleBoard(page);
  await page.locator('#fab').click();
  const sheet = page.locator('#frm');
  await sheet.locator('[data-a=fc][data-v=bday]').click();
  await expect(sheet.locator('label[for=f-title]')).toHaveText('למי חוגגים?');
  await sheet.locator('#f-title').fill('סבתא רחל');
  await sheet.locator('#f-date').fill(`${THIS_YEAR + 1}-02-10`);
  await sheet.locator('[data-a=fho][data-v=A]').click();
  await sheet.locator('button[type=submit]').click();
  await expect(toast(page)).toHaveText('נשמר: יום הולדת לסבתא רחל');
  await expect(page.locator('#view section', { hasText: 'אירועים קרובים' }).locator('.row')).toContainText('יום הולדת לסבתא רחל');
});

test('upcoming events: slide one right to delete it (with undo); a tap still opens it', async ({ page }) => {
  await coupleBoard(page);
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו/);
  const rows = page.locator('#view .swr');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).not.toContainText('צד '); // "משפחת כהן", not "צד משפחת כהן"
  const name = (await rows.first().locator('.t b').innerText()).trim();

  // a plain tap opens the event
  await rows.first().locator('.row').click();
  await expect(page.locator('#frm')).toBeVisible();
  await page.locator('#frm [data-a=close]').first().click();

  // slide right: the delete button shows; it deletes, and undo brings it back
  const box = await rows.first().locator('.row').boundingBox();
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 170, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(rows.first()).toHaveClass(/open/);
  await expect(page.locator('#frm')).toHaveCount(0); // the slide is not a tap
  await rows.first().locator('.swdel').click();
  await expect(toast(page)).toHaveText('נמחק: ' + name);
  await expect(page.locator('#view .swr', { hasText: name })).toHaveCount(0);
  await page.locator('#tact').click();
  await expect(page.locator('#view .swr', { hasText: name })).toHaveCount(1);
});
