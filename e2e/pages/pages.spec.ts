import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS } from '../../src/core/worlds.ts';

// The build as GitHub Pages serves it, under `/solar/` (ADR 15): every request stays under the
// base and succeeds, every world's maps load, deep links open, and the system view's maps load.

/** Records every request that failed or left the `/solar/` base. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.origin !== 'http://localhost:4178') return;
    if (!url.pathname.startsWith('/solar/')) problems.push(`outside the base: ${url.pathname}`);
    else if (r.status() >= 400) problems.push(`${r.status()} ${url.pathname}`);
  });
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
  return problems;
}

test('every world opens from its link with its maps', async ({ page }) => {
  const problems = watch(page);
  const maps = new Set<string>();
  page.on('response', (r) => {
    if (r.url().includes('/textures/') && r.ok()) maps.add(new URL(r.url()).pathname);
  });
  await page.goto('/solar/#/earth');
  const scene = page.getByRole('application');
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  for (const id of WORLD_IDS) {
    await page.evaluate((h) => (location.hash = h), `#/${id}`);
    await expect(scene).toHaveAttribute('aria-label', /^On /);
    await page.waitForLoadState('networkidle');
  }
  expect(problems).toEqual([]);
  expect(maps).toContain('/solar/textures/earth.webp');
  expect(maps).toContain('/solar/textures/saturn-rings.webp');
});

test('a deep link and the system view load under the base', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/solar/#/499');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  await expect(page).toHaveURL(/\/solar\/#\/mars$/);
  await expect(page.getByRole('complementary', { name: 'Mars' })).toBeVisible();
  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  await page.waitForLoadState('networkidle');
  expect(problems).toEqual([]);
});

test('the page and its icon come from the base', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/solar/');
  await expect(page).toHaveTitle(/solar/);
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(icon).toMatch(/^\/solar\//);
  expect((await page.request.get(icon!)).ok()).toBe(true);
  expect(problems).toEqual([]);
});
