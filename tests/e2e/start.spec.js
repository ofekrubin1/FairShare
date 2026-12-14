// The landing page, signing in and out, and the start screen.
import { test, expect, signIn, newBoard, menu } from './helpers.js';

test('landing page, sign in, and sign out from the start screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveClass(/out/);
  await expect(page.locator('.gbtn')).toBeVisible();

  await signIn(page, 'רותי');
  await expect(page.locator('#view h3')).toHaveText('שלום רותי!');
  await expect(page.locator('#view .hatc')).toHaveCount(2);
  await expect(page.locator('.hatc[data-v=kids]')).toContainText('אנחנו זוג');
  await expect(page.locator('.hatc[data-v=parents]')).toContainText('אנחנו ההורים');
  await expect(page.locator('nav')).toBeHidden();
  await expect(page.locator('#fab')).toBeHidden();

  await page.locator('#view [data-a=logout]').click();
  await expect(page.locator('body')).toHaveClass(/out/);
  await expect(page.locator('.gbtn')).toBeVisible();
});

test('the profile menu: who is signed in, which board, and signing out', async ({ page }) => {
  await newBoard(page, 'kids', 'מיכל');
  await page.locator('[data-a=setupdone]').click();
  await menu(page);
  await expect(page.locator('.menu .mhead')).toContainText('מיכל');
  await expect(page.locator('.menu .mhead')).toContainText('@');
  await expect(page.locator('.menu .mbd.on')).toContainText('ההרשאה שלך: מנהל');
  await page.locator('.menu [data-a=logout]').click();
  await expect(page.locator('body')).toHaveClass(/out/);
  await expect(page.locator('.menu')).toHaveCount(0);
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

test('a dead sign-in (account gone, token expired) goes back to the sign-in screen instead of loading forever', async ({ page, errors }) => {
  errors.allow(/Failed to load resource: the server responded with a status of 400/); // the refused token refresh
  await signIn(page);
  await page.locator('.hatc[data-v=kids]').click();
  await expect(page.locator('.setup')).toBeVisible();
  // the account disappears (as when the test emulator restarts), and the saved token runs out
  await page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('firebaseLocalStorageDb'); r.onsuccess = () => ok(r.result); r.onerror = no; });
    const store = db.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage');
    const rows = await new Promise(ok => { const r = store.getAll(); r.onsuccess = () => ok(r.result); });
    const row = rows.find(r => r.fbase_key.startsWith('firebase:authUser'));
    await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:delete?key=demo-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: row.value.stsTokenManager.accessToken }),
    });
    row.value.stsTokenManager.expirationTime = Date.now() - 1000;
    await new Promise(ok => { const r = db.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage').put(row); r.onsuccess = ok; });
  });
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/out/, { timeout: 15000 });
  await expect(page.locator('.gbtn')).toBeVisible();
});

test('when the board cannot load, say so and offer a way out', async ({ page, errors }) => {
  errors.allow(/Failed to load resource: net::ERR_FAILED|Could not reach Cloud Firestore backend/); // blocked on purpose
  await signIn(page);
  await page.locator('.hatc[data-v=kids]').click();
  await expect(page.locator('.setup')).toBeVisible();
  await page.route(/google\.firestore\.v1\.Firestore/, route => route.abort()); // no connection to the database
  await page.reload();
  await expect(page.locator('#view')).toContainText('הטעינה לוקחת יותר מהרגיל', { timeout: 20000 });
  await expect(page.locator('#view [data-a=reload]')).toBeVisible();
  await page.unroute(/google\.firestore\.v1\.Firestore/);
  await page.locator('#view [data-a=reload]').click();
  await expect(page.locator('#view [data-a=reload]')).toHaveCount(0, { timeout: 20000 });
});
