// The hosting parents' board: family, history grid per child family, the next holiday, Friday dinners,
// birthdays and events, history, settings and sample data.
import { test, expect, newBoard, typeAndLeave, addKids, tab, toast, fillLatestYear, gridRow, openSheet, THIS_YEAR, synced, slideDelete } from './helpers.js';

/** A parents' board for סבא וסבתא לוי with two child families, past setup. */
async function parentsBoard(page, { history = false } = {}) {
  await newBoard(page, 'parents', 'סבתא');
  await typeAndLeave(page, '#fn-hosts', 'סבא וסבתא לוי');
  await addKids(page, 'דנה ורון', 'יואב ומיכל');
  await page.locator('[data-a=setup][data-v="2"]').click();
  await expect(page.locator('table.fill')).toBeVisible();
  if (history) {
    await fillLatestYear(page, 'pfill');                   // דנה ורון: last time with us
    await page.locator('[data-a=fillkid]').nth(1).click();
    await fillLatestYear(page, 'pfill', 2);                // יואב ומיכל: last time at the in-laws
  }
  await page.locator('[data-a=setupdone]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('אצלנו');
}

test('setup: who is in the family, removing one, and the grid per child family', async ({ page }) => {
  await newBoard(page, 'parents', 'סבתא');
  await expect(page.locator('.setup .stitle')).toHaveText('מי במשפחה?');
  await typeAndLeave(page, '#fn-hosts', 'סבא וסבתא לוי');
  await addKids(page, 'דנה ורון', 'יואב ומיכל', 'נועה ואלעד');

  await page.locator('#view [data-a=rmkid]').nth(2).click();
  await expect(page.locator('.sheet h2')).toHaveText('להסיר את נועה ואלעד?');
  await page.locator('.sheet [data-a=rmkidok]').click();
  await expect(page.locator('#view .famrow')).toHaveCount(3); // us + two families

  await page.locator('[data-a=setup][data-v="2"]').click();
  const kids = page.locator('[data-a=fillkid]');
  await expect(kids).toHaveCount(2);
  await expect(kids.first()).toHaveAttribute('aria-pressed', 'true');

  // one tap per choice: with us → at the in-laws → empty
  const row = gridRow(page, 'פסח · ליל הסדר');
  const cell = row.locator('[data-a=pfill]').last(), next = row.locator('td').last();
  await cell.click(); await expect(cell).toHaveText('אצלנו'); await expect(next).toHaveText('אצלם');
  await cell.click(); await expect(cell).toHaveText('אצלם'); await expect(next).toHaveText('אצלנו');
  await cell.click(); await expect(cell).toHaveText('+'); await expect(next).toHaveText('?');

  // each family has its own row of marks
  await cell.click();
  await kids.nth(1).click();
  await expect(kids.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(cell).toHaveText('+');
  await kids.first().click();
  await expect(cell).toHaveText('אצלנו');
});

test('the next holiday: who is expected, confirm the list, undo, and edit', async ({ page }) => {
  await parentsBoard(page, { history: true });
  const hero = page.locator('#hero .hero').first();
  await expect(hero.locator('.host')).toHaveText('1 מתוך 2 משפחות אצלנו');
  await expect(hero.locator('.ktag.plan')).toHaveText('יואב ומיכל');
  await expect(hero.locator('.ktag.out')).toHaveText('דנה ורון');

  await hero.locator('[data-a=pconfirm]').click();
  await expect(hero.locator('.saved')).toHaveText('נשמר ביומן');
  await expect(hero.locator('.ktag.in')).toHaveText('יואב ומיכל');
  await page.locator('#tact').click(); // undo
  await expect(hero.locator('[data-a=pconfirm]')).toBeVisible();

  // everyone comes this time
  await hero.locator('[data-a=occ]').last().click();
  const sheet = page.locator('#frm');
  await expect(sheet).toContainText('מי מגיע אלינו?');
  await expect(sheet.locator('[data-a=fg]').nth(1)).toHaveAttribute('aria-pressed', 'true'); // the rotation's guess
  await sheet.locator('[data-a=fg]').first().click();
  await sheet.locator('button[type=submit]').click();
  await expect(hero.locator('.host')).toHaveText('כל הילדים אצלנו');
  await expect(hero.locator('.saved')).toBeVisible();

  // the history table shows who came
  await page.locator('#hero [data-a=table]').click();
  await expect(page.locator('#view table .kdots i').first()).toBeVisible();
  await expect(page.locator('#view .legend')).toContainText('דנה ורון');
});

test('Friday dinners for four weekends: one tap per family', async ({ page }) => {
  await parentsBoard(page);
  await expect(page.locator('#view .wk')).toHaveCount(4);
  await expect(page.locator('#view [data-a=pshab]')).toHaveCount(8);
  const chips = page.locator('#view .wk').first().locator('[data-a=pshab]');
  await expect(chips).toHaveCount(2);
  await expect(chips.first()).toHaveText('דנה'); // short names, one line
  await chips.first().click();
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(toast(page)).toHaveText('דנה ורון מגיעים בשישי');
  await chips.nth(1).click();
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await chips.first().click();
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(toast(page)).toHaveText('דנה ורון לא מגיעים בשישי');

  const later = page.locator('#view .wk').nth(3).locator('[data-a=pshab]').first();
  await later.click();
  await expect(later).toHaveAttribute('aria-pressed', 'true');
  await tab(page, 'log');
  await page.locator('#view [data-a=fcat][data-v=shab]').click();
  await expect(page.locator('#view .row')).toHaveCount(2);
  await expect(page.locator('#view .row').last()).toContainText('יואב ומיכל');
});

test('birthdays, events and holidays in the sheet (no weddings here)', async ({ page }) => {
  await parentsBoard(page);
  await openSheet(page);
  const sheet = page.locator('#frm'), save = sheet.locator('button[type=submit]');
  await expect(sheet.locator('[data-a=fc]')).toHaveText(['חג', 'שבת', 'יום הולדת', 'אירוע אחר']);

  await sheet.locator('[data-a=fc][data-v=bday]').click();
  await save.click();
  await expect(sheet.locator('label[for=f-title]')).toHaveText('למי חוגגים?');
  await expect(sheet.locator('.err')).toHaveText('כתבו למי חוגגים');
  await sheet.locator('#f-title').fill('נועם, בן 5');
  await sheet.locator('#f-date').fill(`${THIS_YEAR + 1}-01-20`);
  await expect(sheet.locator('[data-a=fho][data-v=home]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-a=fho][data-v=oth]').click();
  await sheet.locator('#f-place').fill('אצל דנה ורון');
  await sheet.locator('[data-a=fg]').first().click();
  await save.click();
  await expect(toast(page)).toHaveText('נשמר: יום הולדת לנועם, בן 5');
  await expect(page.locator('#view')).toContainText('יום הולדת לנועם, בן 5');

  // a holiday: whoever is not marked was at the in-laws
  await openSheet(page);
  await sheet.locator('[data-a=fh][data-v=shav]').click();
  await expect(sheet).toContainText('מי שלא מסומן: אצל המחותנים');
  await sheet.locator('[data-a=fg]').nth(1).click();
  await save.click();
  await expect(toast(page)).toHaveText('נשמר: שבועות');

  await page.locator('#view [data-a=events]').click();
  const row = page.locator('#view .row', { hasText: 'שבועות' });
  await expect(row).toContainText('יואב ומיכל');
  await row.click();
  await expect(sheet.locator('h2')).toHaveText('עריכה');
  await sheet.locator('[data-a=close]').first().click();
  await slideDelete(page, row);
  await expect(toast(page)).toHaveText('נמחק: שבועות');
  await expect(row).toHaveCount(0);
  await expect(page.locator('#view [data-a=fcat][data-v=wed]')).toHaveCount(0);
});

test('settings: family names, colours and rules (everyone / not in the rotation)', async ({ page }) => {
  await parentsBoard(page);
  await tab(page, 'set');
  const kidName = page.locator('#view .famrow input').nth(1);
  const id = (await kidName.getAttribute('id')).slice(3);
  await typeAndLeave(page, '#fn-' + id, 'דנה ורון כהן');
  await page.locator(`#view [data-a=colopen][data-v=${id}]`).click();
  await page.locator('#view .swpop [data-a=col]').nth(4).click();
  await expect(page.locator('#view .swpop')).toHaveCount(0);

  // everyone, every holiday
  const rules = page.locator('#view select[data-rule]');
  const n = await rules.count();
  for (let i = 0; i < n; i++) await rules.nth(i).selectOption('all');
  await tab(page, 'home');
  await expect(page.locator('#hero .hero').first().locator('.host')).toHaveText('כל הילדים אצלנו');
  await expect(page.locator('#hero')).toContainText('דנה ורון כהן');

  // nothing in the rotation
  await tab(page, 'set');
  for (let i = 0; i < n; i++) await rules.nth(i).selectOption('none');
  await tab(page, 'home');
  await expect(page.locator('#hero')).toContainText('אין חגים בסבב בשנה הקרובה');

  await synced(page);
  await page.reload();
  await tab(page, 'set');
  await expect(page.locator('#fn-' + id)).toHaveValue('דנה ורון כהן');
  await expect(rules.first()).toHaveValue('none');
});

test('sample data, the share message, and wiping it all', async ({ page }) => {
  await newBoard(page, 'parents', 'סבתא');
  await page.locator('[data-a=setupdone]').click();
  await expect(page.locator('#hero')).toContainText('מי הילדים?');
  await tab(page, 'set');
  await expect(page.locator('#imp')).toHaveCount(0); // importing the old version is for couples only
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו \d+ רישומים לדוגמה/);
  await expect(page.locator('#fn-hosts')).toHaveValue('סבא וסבתא כהן');
  await expect(page.locator('#view .famrow')).toHaveCount(4);
  const wa = await page.locator('#view a.wa').getAttribute('href');
  expect(decodeURIComponent(wa)).toContain('של סבא וסבתא כהן');

  await tab(page, 'home');
  await expect(page.locator('#view .demo')).toBeVisible();
  await expect(page.locator('#view')).toContainText('ימי הולדת ואירועים');
  await expect(page.locator('#view .legend')).toContainText('ארוחות שישי');

  await tab(page, 'set');
  await page.locator('#view [data-a=wipe]').click();
  await page.locator('.sheet [data-a=wipeok]').click();
  await expect(toast(page)).toHaveText('כל הנתונים נמחקו');
  await expect(page.locator('#view')).toContainText('עוד אין משפחות');
  await expect(page.locator('#fn-hosts')).toHaveValue(''); // a name the app filled in: the field starts empty
  await expect(page.locator('#fn-hosts')).toHaveAttribute('placeholder', 'השם שלנו');
});
