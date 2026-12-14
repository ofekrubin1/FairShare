// Two hats for one person: opening a second board, choosing at sign-in, switching, and the way back.
import { test, expect, newBoard, openHat, addKids, joinCode, tab, synced, menu } from './helpers.js';

test('a second board, the way back, switching from the profile menu, and choosing on a new visit', async ({ page }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון');
  await page.locator('[data-a=setupdone]').click();
  await menu(page);
  await expect(page.locator('.menu .mboard')).toContainText('לוח של הורים מארחים');
  await expect(page.locator('.menu [data-a=hats]')).toHaveCount(0); // one board: nothing to switch
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toHaveCount(0);

  // start a second board, change your mind, come back
  await tab(page, 'set');
  await menu(page, 'addboard');
  await expect(page.locator('#view h3')).toHaveText('לוח נוסף');
  await page.locator('#view [data-a=back]').click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('הגדרות');
  await expect(page.locator('nav [data-v=home]')).toHaveText('אצלנו');

  // now for real
  await menu(page, 'addboard');
  await openHat(page, 'kids');
  await page.locator('[data-a=setupdone]').click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');
  await menu(page);
  await expect(page.locator('.menu .mboard')).toContainText('לוח של זוג');

  // the chooser: cancel, then switch
  await page.locator('.menu [data-a=hats]').click();
  await expect(page.locator('#view h3')).toHaveText('איזה לוח לפתוח?');
  await expect(page.locator('#view [data-a=pick]')).toHaveCount(2);
  await expect(page.locator('#view [data-a=pick]', { hasText: 'הורים מארחים' })).toContainText('המשפחה שלנו');
  await page.locator('#view [data-a=back]').click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');
  await menu(page, 'hats');
  await page.locator('#view [data-a=pick]', { hasText: 'הורים מארחים' }).click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('אצלנו');

  // and back, from settings
  await tab(page, 'set');
  await menu(page, 'hats');
  await expect(page.locator('#view [data-a=pick]')).toHaveCount(2);
  await page.locator('#view [data-a=pick]', { hasText: 'לוח של זוג' }).click();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');

  // the same visit remembers the hat; a new visit asks again
  await synced(page);
  await page.reload();
  await expect(page.locator('nav [data-v=home]')).toHaveText('תכנון');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('#view h3')).toHaveText('איזה לוח לפתוח?');
  await page.locator('#view [data-a=pick]', { hasText: 'הורים מארחים' }).click();
  await expect(page.locator('nav [aria-current=page]')).toHaveText('הגדרות'); // the same tab, in the other hat
  await tab(page, 'home');
  await expect(page.locator('#view [data-a=pshab]')).toHaveCount(4); // one family, four weekends
});

test('joining someone else\'s board as a second hat; removed from it, back to your own', async ({ page, person }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון');
  await page.locator('[data-a=setupdone]').click();
  const code = await joinCode(page);

  const dana = await person('dana');
  await newBoard(dana, 'kids', 'דנה');
  await dana.locator('[data-a=setupdone]').click();
  await tab(dana, 'set');
  await menu(dana, 'addboard');
  await dana.locator('#j-code').fill(code);
  await dana.locator('#joinf button[type=submit]').click();
  await expect(dana.locator('#tmsg')).toContainText('הצטרפת');
  await expect(dana.locator('nav [data-v=home]')).toHaveText('אצלנו');
  await menu(dana);
  await expect(dana.locator('.menu [data-a=hats]')).toBeVisible();
  await dana.keyboard.press('Escape');

  await tab(page, 'set');
  await page.locator('#view [data-a=rmmem]').click();
  await expect(dana.locator('#tmsg')).toHaveText('אינך משתתף/ת יותר בלוח הזה');
  await expect(dana.locator('nav [data-v=home]')).toHaveText('תכנון'); // back on their own board
  await menu(dana);
  await expect(dana.locator('.menu [data-a=hats]')).toHaveCount(0);
});
