import { expect, test } from '@playwright/test';

// The performance pass (ADR 13): the first-move mark the perf script reads, and reduced motion
// followed live, without a reload. Timings themselves are measured by `npm run perf`.

test('the canvas says when the figure can move, and the page marks the time', async ({ page }) => {
  await page.goto('/#/earth');
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  const mark = await page.evaluate(
    () => performance.getEntriesByName('solar:first-move')[0]?.startTime ?? -1,
  );
  expect(mark).toBeGreaterThan(0);
});

test('turning reduced motion on after load makes the next trip instant', async ({ page }) => {
  await page.goto('/#/earth');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press(']');
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./);
  await expect(scene).toHaveAttribute('aria-roledescription', 'world');
});

test('?perf shows draw calls and frame times', async ({ page }) => {
  await page.goto('/?perf#/moon');
  const overlay = page.locator('output.perf');
  await expect(overlay).toContainText('draw calls');
  expect(Number(await overlay.getAttribute('data-calls'))).toBeGreaterThan(0);
});
