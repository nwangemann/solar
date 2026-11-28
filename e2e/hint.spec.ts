import { expect, test } from '@playwright/test';

// The first-visit hint: keyboard words on a desktop, touch words on a phone; it fades on the
// first step and stays away for the rest of the visit, reloads included.

test('shows how to walk, fades on the first step and stays away', async ({ page }) => {
  await page.goto('/#/earth');
  const hint = page.locator('.walk-hint');
  await expect(hint).toBeVisible();
  await expect(hint.locator('.walk-hint-keys')).toContainText('to walk');
  await expect(hint.locator('.walk-hint-touch')).toBeHidden();
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  await page.keyboard.down('ArrowUp');
  await expect(hint).toHaveAttribute('data-gone', '');
  await page.keyboard.up('ArrowUp');
  await expect(hint).toBeHidden();
  await page.reload();
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  await expect(hint).toHaveCount(0);
});

test('a first jump also counts', async ({ page }) => {
  await page.goto('/#/moon');
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  await page.keyboard.press('Space');
  await expect(page.locator('.walk-hint')).toBeHidden();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('speaks of taps and drags', async ({ page }) => {
    await page.goto('/#/earth');
    const hint = page.locator('.walk-hint');
    await expect(hint.locator('.walk-hint-touch')).toBeVisible();
    await expect(hint.locator('.walk-hint-keys')).toBeHidden();
  });
});
