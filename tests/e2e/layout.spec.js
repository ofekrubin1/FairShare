// Every screen of both hats, full of sample data: nothing spills sideways, and the main parts are there.
import { test, expect, newBoard, tab, toast, expectNoSideScroll } from './helpers.js';

for (const kind of ['kids', 'parents']) {
  test(`${kind === 'kids' ? 'couple' : 'parents'}: every screen fits`, async ({ page }) => {
    await newBoard(page, kind);
    await expectNoSideScroll(page);
    await page.locator('[data-a=setup][data-v="2"]').click();
    await expectNoSideScroll(page);
    await page.locator('[data-a=setupdone]').click();
    await tab(page, 'set');
    await page.locator('#view [data-a=demo]').click();
    await expect(toast(page)).toHaveText(/נטענו/);
    await expectNoSideScroll(page);

    await tab(page, 'home');
    await expect(page.locator('#hero .hero h2').first()).toBeVisible();
    await expectNoSideScroll(page);
    await tab(page, 'log');
    await expect(page.locator('#view .row').first()).toBeVisible();
    await expectNoSideScroll(page);
    await page.locator('#view [data-a=lview][data-v=table]').click();
    await expect(page.locator('#view table')).toBeVisible();
    await expectNoSideScroll(page);
    await page.locator('#view [data-a=setup][data-v="2"]').click();
    await expect(page.locator('table.fill')).toBeVisible();
    await expectNoSideScroll(page);
    // the grid is the one table that should not need sideways scrolling at all
    const [sw, cw] = await page.locator('.setup .card.scroll').evaluate(e => [e.scrollWidth, e.clientWidth]);
    expect(sw, 'history grid width').toBeLessThanOrEqual(cw + 1);
    await page.locator('[data-a=setupdone]').click();

    await page.locator('#fab').click();
    await expect(page.locator('#frm')).toBeVisible();
    await expectNoSideScroll(page);
  });
}

test('a long press on the + moves it; it stays there, and a tap still adds', async ({ page }) => {
  await newBoard(page, 'kids', 'נועה');
  await page.locator('[data-a=setupdone]').click();
  const fab = page.locator('#fab');
  const a = await fab.boundingBox();
  await page.mouse.move(a.x + 30, a.y + 30);
  await page.mouse.down();
  await expect(fab).toHaveClass(/lifted/);
  await page.mouse.move(a.x + 130, a.y + 30 - 200, { steps: 8 });
  await page.mouse.up();
  await expect(fab).not.toHaveClass(/lifted/);
  await expect(page.locator('.sheet')).toHaveCount(0); // the move is not a tap
  await page.waitForTimeout(300); // it settles back to its size
  const b = await fab.boundingBox();
  expect(Math.abs(b.x - a.x - 100)).toBeLessThan(4);
  expect(Math.abs(b.y - a.y + 200)).toBeLessThan(4);
  await page.reload();
  await expect(fab).toBeVisible();
  const c = await fab.boundingBox();
  expect(Math.abs(c.y - b.y)).toBeLessThan(4);
  await fab.click();
  await expect(page.locator('.sheet')).toBeVisible();
});

test('the add / edit sheet fits one screen for every kind, and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 }); // an iPhone with Safari's bars
  await newBoard(page, 'kids', 'נועה');
  await page.locator('[data-a=setupdone]').click();
  await tab(page, 'set');
  await page.locator('#view [data-a=demo]').click();
  await expect(toast(page)).toHaveText(/נטענו/);
  await tab(page, 'home');
  const fits = () => page.locator('.sheet').evaluate(s => ({ tall: s.scrollHeight - s.clientHeight, wide: s.scrollWidth - s.clientWidth, page: document.documentElement.scrollWidth - innerWidth }));
  for (const kind of ['hol', 'shab', 'wed', 'bday', 'fam']) {
    await page.locator('#fab').click();
    await page.locator(`#frm [data-a=fc][data-v=${kind}]`).click();
    expect(await fits(), kind).toEqual({ tall: 0, wide: 0, page: 0 });
    await page.locator('#frm [data-a=close]').click();
  }
  await page.locator('#view .swr .row').first().click(); // editing a wedding: the longest
  await expect(page.locator('#frm h2')).toHaveText('עריכה');
  expect(await fits(), 'edit').toEqual({ tall: 0, wide: 0, page: 0 });
});
