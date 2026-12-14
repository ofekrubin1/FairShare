// The landing page, signing in and out, and the start screen.
import { test, expect, signIn } from './helpers.js';

test('landing page, sign in, and sign out from the start screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveClass(/out/);
  await expect(page.locator('.gbtn')).toBeVisible();

  await signIn(page, 'רותי');
  await expect(page.locator('#view h3')).toHaveText('שלום רותי!');
  await expect(page.locator('#view .hatc')).toHaveCount(2);
  await expect(page.locator('.hatc[data-v=kids]')).toContainText('זוג עם שני סבבים');
  await expect(page.locator('.hatc[data-v=parents]')).toContainText('הורים מארחים');
  await expect(page.locator('nav')).toBeHidden();
  await expect(page.locator('#fab')).toBeHidden();

  await page.locator('#view [data-a=logout]').click();
  await expect(page.locator('body')).toHaveClass(/out/);
  await expect(page.locator('.gbtn')).toBeVisible();
});

test('a wrong join code is explained, not silently ignored', async ({ page }) => {
  await signIn(page);
  await page.locator('#j-code').fill('ZZZZZZ');
  await page.locator('#joinf button[type=submit]').click();
  await expect(page.locator('#j-err')).toHaveText(/הקוד לא נכון/);
});

test('signed in stays signed in after a reload', async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(page.locator('#view .hatc')).toHaveCount(2);
});
