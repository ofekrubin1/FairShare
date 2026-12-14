// One board per person (the owner's call: the board you are on is enough). The profile menu shows it,
// with no second board to add or switch to.
import { test, expect, newBoard, addKids, menu } from './helpers.js';

test('one board per person: the menu shows it, with nothing to add or switch', async ({ page }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון');
  await page.locator('[data-a=setupdone]').click();
  await menu(page);
  await expect(page.locator('.menu .mhead svg')).toBeVisible(); // a drawn avatar, not a letter
  await expect(page.locator('.menu .mboard')).toContainText('לוח של הורים מארחים');
  await expect(page.locator('.menu .mi')).toHaveCount(1); // signing out only
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toHaveCount(0);
});
