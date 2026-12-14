// Several boards for one person: adding one, the way back, and switching. Switching is only in the profile menu.
import { test, expect, newBoard, openHat, addKids, joinCode, tab, synced, menu } from './helpers.js';

const pick = (page, text) => page.locator('.menu [data-a=pick]', { hasText: text });

test('a second board, the way back, and switching from the profile menu only', async ({ page }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון');
  await page.locator('[data-a=setupdone]').click();
  await menu(page);
  await expect(page.locator('.menu .mhead svg')).toBeVisible(); // a drawn avatar, not a letter
  await expect(page.locator('.menu .mlab')).toHaveText('הלוח שלך');
  await expect(page.locator('.menu .mbd.on')).toContainText('ההרשאה שלך: מנהל');
  await expect(page.locator('.menu [data-a=pick]')).toHaveCount(0); // one board: nothing to switch to
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toHaveCount(0);

  // start a second board, change your mind, come back
  await tab(page, 'set');
  await menu(page, 'addboard');
  await expect(page.locator('#view h3')).toHaveText('לוח נוסף');
  await expect(page.locator('#view .hatc b')).toHaveText(['לוח לזוג', 'לוח להורים']);
  await page.locator('#view [data-a=back]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('הגדרות');
  await expect(page.locator('nav [data-v=home]')).toHaveText('אצלנו');

  // now for real
  await menu(page, 'addboard');
  await openHat(page, 'kids');
  await page.locator('[data-a=setupdone]').click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');

  // the menu lists both; a tap on the other one switches
  await menu(page);
  await expect(page.locator('.menu .mlab')).toHaveText('הלוחות שלך');
  await expect(page.locator('.menu .mbd')).toHaveCount(2);
  await expect(pick(page, 'המשפחה שלנו')).toBeVisible();
  await pick(page, 'המשפחה שלנו').click();
  await expect(page.locator('.menu')).toHaveCount(0);
  await expect(page.locator('nav [data-v=home]')).toHaveText('אצלנו');

  // and back, from settings: the same tab in the other board
  await tab(page, 'set');
  await menu(page);
  await page.locator('.menu [data-a=pick]').click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');
  await expect(page.locator('nav [aria-current=page]')).toHaveText('הגדרות');

  // a new visit opens the board used last, with no chooser
  await synced(page);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');
  await expect(page.locator('#view h3', { hasText: 'איזה לוח לפתוח?' })).toHaveCount(0);
});

test('joining someone else\'s board as a second board; removed from it, back to your own', async ({ page, person }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון');
  await page.locator('[data-a=setupdone]').click();
  const code = await joinCode(page);

  const dana = await person('dana');
  await newBoard(dana, 'kids', 'דנה');
  await dana.locator('[data-a=setupdone]').click();
  await menu(dana, 'addboard');
  await dana.locator('#j-code').fill(code);
  await dana.locator('#joinf button[type=submit]').click();
  await expect(dana.locator('#tmsg')).toContainText('הצטרפת');
  await expect(dana.locator('nav [data-v=home]')).toHaveText('אצלנו');
  await menu(dana);
  await expect(dana.locator('.menu .mbd.on')).toContainText('צפייה');
  await expect(dana.locator('.menu [data-a=pick]')).toHaveCount(1);
  await dana.keyboard.press('Escape');

  await tab(page, 'set');
  await page.locator('#view [data-a=rmmem]').click();
  await expect(dana.locator('#tmsg')).toHaveText('אינך משתתף/ת יותר בלוח הזה');
  await expect(dana.locator('nav [data-v=home]')).toHaveText('תכנון'); // back on their own board
  await menu(dana);
  await expect(dana.locator('.menu [data-a=pick]')).toHaveCount(0);
});
