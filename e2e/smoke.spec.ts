import { expect, test } from '@playwright/test';

// The smoke test: the page loads on Earth, the figure travels to the Moon from the system view,
// and the panel says "Moon".

test('loads on Earth, travels to the Moon, and the panel names it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    if (!e.message.startsWith('Could not load')) errors.push(e.message);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'solar' })).toBeVisible();
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  await expect(page.getByRole('complementary', { name: 'Earth' })).toBeVisible();

  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  // The Moon's label hides beside Earth's until it has focus: Tab to it, or focus it here.
  await page.getByRole('button', { name: 'Travel to the Moon' }).focus();
  await page.keyboard.press('Enter');
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./, { timeout: 10_000 });
  await expect(page.getByRole('complementary', { name: 'Moon' })).toBeVisible();
  await expect(page).toHaveURL(/#\/moon$/);
  expect(errors).toEqual([]);
});
