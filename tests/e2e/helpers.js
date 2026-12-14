// Shared steps for the end-to-end tests: fresh test accounts, opening boards, the history grid.
import { test as base, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export { expect };
export const SAMPLE_IMPORT = fileURLToPath(new URL('../sample-import.json', import.meta.url));
export const THIS_YEAR = new Date().getFullYear();

const RUN = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let people = 0;
const freshEmail = () => `p${RUN}${++people}@x.test`;

/**
 * Every page in a test (and every extra person opened with `person`) fails the test on a page error
 * or a console error. errors.allow(/text/) lets an expected one through (e.g. after being removed from a board).
 */
export const test = base.extend({
  errors: async ({}, use) => {
    const log = { seen: [], allowed: [], allow(re) { this.allowed.push(re); }, watch(page, who) {
      page.on('pageerror', e => log.seen.push(who + ': ' + e.message));
      page.on('console', m => { if (m.type() === 'error') log.seen.push(who + ' (console): ' + m.text()); });
    } };
    await use(log);
    expect(log.seen.filter(e => !log.allowed.some(re => re.test(e))), 'errors on the page').toEqual([]);
  },
  page: async ({ page, errors }, use) => { errors.watch(page, 'page'); await use(page); },
  /** Another family member, in a browser of their own: const p = await person('שם'). */
  person: async ({ browser, errors }, use, testInfo) => {
    const contexts = [];
    await use(async (who = 'person') => {
      const u = testInfo.project.use;
      const ctx = await browser.newContext({ baseURL: u.baseURL, viewport: u.viewport, isMobile: u.isMobile, hasTouch: u.hasTouch, deviceScaleFactor: u.deviceScaleFactor, locale: u.locale, timezoneId: u.timezoneId, permissions: u.permissions });
      contexts.push(ctx);
      const p = await ctx.newPage();
      errors.watch(p, who);
      return p;
    });
    for (const c of contexts) await c.close();
  },
});

/** Signs in with a new test account. Lands on the start screen. */
export async function signIn(page, name = 'בודק') {
  await page.goto('/');
  await page.evaluate(([email, n]) => { localStorage.fsTestUser = JSON.stringify({ email, name: n }); }, [freshEmail(), name]);
  await page.locator('.gbtn').click();
  await expect(page.locator('#view .hatc').first()).toBeVisible();
}

/** A new account opens a new board of this kind ('kids' or 'parents'). Lands on setup step 1. */
export async function newBoard(page, kind, name) {
  await signIn(page, name);
  await openHat(page, kind);
}
export async function openHat(page, kind) {
  await page.locator(`.hatc[data-a=create][data-v=${kind}]`).click();
  await expect(page.locator('.setup')).toBeVisible();
  await expect(page.locator('#tmsg')).toHaveText('הלוח נפתח!');
}

/** Types a value into a field and leaves it (names are saved when focus leaves). */
export async function typeAndLeave(page, selector, value) {
  const input = page.locator(selector);
  await input.fill(value);
  await input.press('Tab');
  await expect(page.locator(selector)).toHaveValue(value);
}

/** Parents, setup step 1 or settings: adds child families by name. */
export async function addKids(page, ...names) {
  for (const n of names) {
    await page.locator('#kid-name').fill(n);
    await page.locator('#kidf button[type=submit]').click();
    // the new family's row (its name is the value of an input): wait for that, not a row count read too early
    await expect.poll(() => page.locator('#view .famrow input').evaluateAll((els, n) => els.some(e => e.value === n), n)).toBe(true);
  }
}

/** Waits until every change made so far has reached the (emulated) server, e.g. before a reload. */
export const synced = page => page.evaluate(() => window.fsTest.synced());

/** The profile menu (the avatar at the top). With an action: taps that item. */
export async function menu(page, action) {
  await page.locator('#me').click();
  await expect(page.locator('.menu')).toBeVisible();
  if (action) await page.locator(`.menu [data-a=${action}]`).click();
}

export const tab = (page, v) => page.locator(`nav [data-a=tab][data-v=${v}]`).click();
export const toast = page => page.locator('#tmsg');

/** The history grid: taps the latest past cell of every row `times` times. */
export async function fillLatestYear(page, action, times = 1) {
  const rows = page.locator('table.fill tbody tr');
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const cell = rows.nth(i).locator(`[data-a=${action}]`).last();
    for (let t = 0; t < times; t++) {
      const before = await cell.innerText();
      await cell.click();
      await expect(cell).not.toHaveText(before);
    }
  }
}
/** The history grid row of one holiday evening. */
export const gridRow = (page, name) => page.locator('table.fill tbody tr').filter({ has: page.locator('td:first-child', { hasText: name }) }).first();

/** Opens the add sheet. */
export async function openSheet(page) {
  await page.locator('#fab').click();
  await expect(page.locator('#frm')).toBeVisible();
}

/** The join code shown in settings. */
export async function joinCode(page) {
  await tab(page, 'set');
  const code = page.locator('#view .code');
  await expect(code).toHaveText(/^[A-Z0-9]{6}$/);
  return code.innerText();
}

/** Someone signs in and joins a board with a code. */
export async function join(page, code, name = 'מצטרף') {
  await signIn(page, name);
  await page.locator('#j-code').fill(code);
  await page.locator('#joinf button[type=submit]').click();
  await expect(page.locator('#tmsg')).toContainText('הצטרפת');
}

/** No sideways scrolling on the page itself (wide tables scroll inside their own card). */
export async function expectNoSideScroll(page) {
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sw, 'page width').toBeLessThanOrEqual(w);
}

/** Slides an event row right (as a finger would) and taps the delete button that shows. */
export async function slideDelete(page, row) {
  const box = await row.boundingBox();
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(row.locator('xpath=..')).toHaveClass(/open/);
  await row.locator('xpath=../button[contains(@class,"swdel")]').click();
}
