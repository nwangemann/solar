import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { contrastFailures } from './contrast.ts';

// A browser without WebGL: the scene cannot start, and the page must still work as text.
test('without WebGL the page explains, and the panel and explorer still work', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.startsWith('webgl')) return null;
      return (original as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto('/#/mars');

  await expect(page.getByRole('alert')).toContainText("couldn't start 3D graphics");
  await expect(page.getByRole('complementary', { name: 'Mars' })).toBeVisible();
  await expect(page.locator('#whereabouts')).toHaveText('On Mars');
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await contrastFailures(page)).toEqual([]);

  // The explorer lands on its choice at once: there is no system view to fly through.
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog', { name: 'Explore the worlds' });
  const search = dialog.getByRole('combobox', { name: 'Search by name or kind' });
  await expect(search).toBeFocused();
  await search.fill('sat');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('complementary', { name: 'Saturn' })).toBeVisible();
  await expect(page).toHaveURL(/#\/saturn$/);
  await expect(page.locator('#whereabouts')).toHaveText('On Saturn');

  // An edited link still moves the panel, and Back returns.
  await page.evaluate("location.hash = '#/pluto'");
  await expect(page.getByRole('complementary', { name: 'Pluto' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('complementary', { name: 'Saturn' })).toBeVisible();
});
