import { expect, test } from '@playwright/test';

// The system view opens with M or the button, says it is not to scale, draws without errors
// (the Sun's map may be missing) and returns to the same world.
test('M opens the system view and back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    if (!e.message.startsWith('Could not load')) errors.push(e.message);
  });
  await page.goto('/#/mars');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute(
    'aria-label',
    /^The solar system today, not to scale; you are on Mars\./,
  );
  await expect(page.getByText(/Not to scale: distances compressed, worlds enlarged/)).toBeVisible();
  await page.waitForTimeout(800);
  await page.keyboard.press('Escape');
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  expect(errors).toEqual([]);
});

test('the button switches views', async ({ page }) => {
  await page.goto('/#/moon');
  await page.getByRole('button', { name: /Solar system/ }).click();
  await expect(page.getByRole('button', { name: /Back to the Moon/ })).toBeVisible();
  await page.getByRole('button', { name: /Back to the Moon/ }).click();
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On the Moon\./);
});
