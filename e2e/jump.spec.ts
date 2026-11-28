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

test('the note shows once per arrival, not again after the system view', async ({ page }) => {
  await page.goto('/#/moon');
  const scene = page.getByRole('application');
  const status = page.getByRole('status');
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./);
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await expect(status).toHaveText(/On the Moon you jump/);
  await page.evaluate("document.querySelector('.notice').textContent = ''");
  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./);
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1000);
  await expect(status).not.toHaveText(/On the Moon you jump/);
});
