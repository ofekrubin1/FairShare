// Sharing a board: join codes, roles (view / edit / admin), a new code, removing someone.
import { test, expect, newBoard, addKids, joinCode, join, signIn, tab, toast } from './helpers.js';

test('couple: a viewer sees but cannot change; promoted, they can; a new code; removed', async ({ page, person }) => {
  await newBoard(page, 'kids', 'מנהלת');
  await page.locator('[data-a=setupdone]').click();
  const code = await joinCode(page);

  // copy the invitation
  await page.locator('#view [data-a=copycode]').click();
  await expect(toast(page)).toHaveText('ההזמנה הועתקה');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(code);

  // a viewer
  const viewer = await person('viewer');
  await join(viewer, code, 'סבתא');
  await expect(viewer.locator('#mode')).toHaveText('צפייה בלבד');
  await expect(viewer.locator('#fab')).toBeHidden();
  await expect(viewer.locator('#view .edit-only:visible')).toHaveCount(0);
  await tab(viewer, 'set');
  await expect(viewer.locator('#fn-A')).toBeDisabled();
  await expect(viewer.locator('#view .code')).toHaveCount(0); // viewers do not hand out codes

  // the admin sees them and lets them edit
  await expect(page.locator('#view .mem')).toHaveCount(2);
  await page.locator('#view select[data-role]').selectOption('edit');
  await expect(toast(page)).toHaveText('ההרשאה עודכנה');
  await expect(viewer.locator('#mode')).toHaveText('');
  await expect(viewer.locator('#fn-A')).toBeEnabled();
  await tab(viewer, 'home');
  await expect(viewer.locator('#fab')).toBeVisible();

  // a new code: the old one stops working
  await page.locator('#view [data-a=mkcode]').click();
  await expect(toast(page)).toHaveText(/נוצר קוד חדש/);
  await expect(page.locator('#view .code')).not.toHaveText(code);
  const late = await person('late');
  await signIn(late);
  await late.locator('#j-code').fill(code);
  await late.locator('#joinf button[type=submit]').click();
  await expect(late.locator('#j-err')).toHaveText(/הקוד לא נכון/);

  // removed: back to the start screen
  await page.locator('#view [data-a=rmmem]').click();
  await expect(toast(page)).toHaveText('המשתתף הוסר');
  await expect(viewer.locator('#tmsg')).toHaveText('אינך משתתף/ת יותר בלוח הזה');
  await expect(viewer.locator('#view .hatc')).toHaveCount(2);
});

test('parents: a viewer sees who comes, but cannot mark anything', async ({ page, person }) => {
  await newBoard(page, 'parents', 'סבתא');
  await addKids(page, 'דנה ורון', 'יואב ומיכל');
  await page.locator('[data-a=setupdone]').click();
  const code = await joinCode(page);

  const viewer = await person('viewer');
  await join(viewer, code, 'דנה');
  await expect(viewer.locator('nav [aria-current=page]')).toHaveText('אצלנו');
  await expect(viewer.locator('#mode')).toHaveText('צפייה בלבד');
  await expect(viewer.locator('#view [data-a=pshab]').first()).toBeDisabled();
  await expect(viewer.locator('#hero .edit-only:visible')).toHaveCount(0);
  await expect(viewer.locator('#fab')).toBeHidden();
  await tab(viewer, 'set');
  await expect(viewer.locator('#kidf')).toBeHidden();
  await expect(viewer.locator('#view [data-a=rmkid]')).toHaveCount(0);

  // changes show up for the viewer right away
  await tab(page, 'home');
  await page.locator('#view [data-a=pshab]').first().click();
  await tab(viewer, 'home');
  await expect(viewer.locator('#view [data-a=pshab]').first()).toHaveAttribute('aria-pressed', 'true');
});
