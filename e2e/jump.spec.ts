import { expect, test } from '@playwright/test';

test('the first jump on the Moon says how it compares with Earth', async ({ page }) => {
  await page.goto('/#/moon');
  await expect(page.locator('canvas')).toBeVisible();
  // Give the lazy scene a moment to start its frame loop before the key press.
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText(
    /On the Moon you jump 6\.1× as high as on Earth.*1\.6 m\/s².*\(NASA\)/,
  );
});
