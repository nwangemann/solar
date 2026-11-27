import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { contrastFailures } from './contrast.ts';

// Accessibility: axe's WCAG 2.2 AA rules (and best practice) on every view, text over the scene
// held to AA contrast as well, a keyboard-only tour, and the screen-reader status line.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Opens a world and waits until the figure can walk and the panel has opened. */
async function ready(page: Page, path = '/#/earth') {
  await page.goto(path);
  await expect(page.locator('canvas[data-ready]')).toBeAttached({ timeout: 15_000 });
  await expect(page.getByRole('complementary')).toBeVisible();
  await page.waitForTimeout(1_000);
}

/** axe finds nothing, and text over the scene (which axe cannot judge) meets AA too. */
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
  expect(await contrastFailures(page)).toEqual([]);
}

test('a world with its panel open passes, on both tabs', async ({ page }) => {
  await ready(page);
  await audit(page);
  await page.getByRole('tab', { name: 'Properties' }).click();
  await audit(page);
});

test('a giant, a bright sky and a dark one pass', async ({ page }) => {
  for (const world of ['jupiter', 'mars', 'pluto']) {
    await ready(page, `/#/${world}`);
    await audit(page);
  }
});

test('the system view passes, with a label focused', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('application')).toHaveAttribute(
    'aria-label',
    /^The solar system today/,
  );
  await page.getByRole('button', { name: 'Travel to Mars' }).focus();
  await page.waitForTimeout(500);
  await audit(page);
});

test('the explorer, its table and the key map pass', async ({ page }) => {
  await ready(page);
  await page.keyboard.press('/');
  const explorer = page.getByRole('dialog', { name: 'Explore the worlds' });
  await expect(explorer).toBeVisible();
  await audit(page);
  await explorer.getByRole('button', { name: 'Table' }).click();
  await expect(explorer.getByRole('table')).toBeVisible();
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(explorer).toBeHidden();

  await page.getByRole('button', { name: /^Keys/ }).click();
  await expect(page.getByRole('dialog', { name: 'Keys' })).toBeVisible();
  await audit(page);
});

test('a phone-sized page passes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await audit(page);
});

/** What has focus, in words: its accessible name or text, and whether a focus ring shows. */
function focused(page: Page) {
  return page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body) return { name: 'body', ring: true };
    const s = getComputedStyle(a);
    const ring =
      (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
    const name =
      a.id === 'scene' ? 'scene' : (a.getAttribute('aria-label') ?? a.textContent ?? '').trim();
    return { name, ring };
  });
}

/** Presses Tab until focus reaches `name`, at most `max` times; returns the stops passed. */
async function tabTo(page: Page, name: string | RegExp, max = 20) {
  const passed: string[] = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const f = await focused(page);
    passed.push(f.name);
    if (typeof name === 'string' ? f.name === name : name.test(f.name)) return passed;
  }
  throw new Error(`Tab never reached ${String(name)}: ${passed.join(' → ')}`);
}

test('the keyboard tour: every stop in order shows its focus', async ({ page }) => {
  await ready(page, '/#/mars');
  const stops: { name: string; ring: boolean }[] = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    stops.push(await focused(page));
  }
  expect(stops.map((s) => s.name)).toEqual([
    'scene',
    expect.stringMatching(/^Solar system/),
    'Close the panel about Mars',
    'Overview',
    expect.stringMatching(/^Diameter/),
    'NASA NSSDCA Planetary Fact Sheet',
    expect.stringMatching(/^Find a world/),
    expect.stringMatching(/^Keys/),
    'Solar System Scope',
    'CC BY 4.0',
  ]);
  expect(stops.filter((s) => !s.ring).map((s) => s.name)).toEqual([]);
});

test('the keyboard tour: travel, the panel, the explorer and the key map without a mouse', async ({
  page,
}) => {
  await ready(page);
  const scene = page.getByRole('application');

  // To the system view by its button, then Tab to a world's label and travel.
  await tabTo(page, /^Solar system/);
  await page.keyboard.press('Enter');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  await tabTo(page, 'Travel to Mars');
  await page.keyboard.press('Enter');
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./, { timeout: 10_000 });
  const panel = page.getByRole('complementary', { name: 'Mars' });
  await expect(panel).toBeVisible();

  // Escape inside the panel closes it and puts focus on the scene; I reopens it.
  await tabTo(page, 'Close the panel about Mars');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(scene).toBeFocused();
  await page.keyboard.press('KeyI');
  await expect(panel).toBeVisible();

  // The explorer: / opens it on the search box, Escape closes it and focus comes back.
  await page.keyboard.press('/');
  const explorer = page.getByRole('dialog', { name: 'Explore the worlds' });
  await expect(explorer.getByRole('combobox', { name: 'Search by name or kind' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(explorer).toBeHidden();

  // The key map: ? opens it, Escape closes it.
  await page.keyboard.press('?');
  const keys = page.getByRole('dialog', { name: 'Keys' });
  await expect(keys).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(keys).toBeHidden();
});

test('the status line says where on the world the figure is, with north from the spin axis', async ({
  page,
}) => {
  await ready(page, '/#/mars');
  const line = page.locator('#whereabouts');
  // Mars's spawn is 5° south of the equator; the figure faces north, toward the camera.
  await expect(line).toHaveText('On Mars, near the equator, facing north');
  await expect(line).toHaveAttribute('aria-live', 'polite');
  // The camera looks south, so the screen's left is east: walking left turns the figure east,
  // and the line follows once it settles.
  await page.getByRole('application').focus();
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1_200);
  await page.keyboard.up('ArrowLeft');
  await expect(line).toHaveText(
    /^On Mars, near the equator, facing (east|north-east|south-east)$/,
    {
      timeout: 3_000,
    },
  );
  // The system view says where you are itself; the line empties, and fills again on return.
  await page.keyboard.press('KeyM');
  await expect(line).toHaveText('');
  await page.keyboard.press('KeyM');
  await expect(line).toHaveText(/^On Mars, near the equator, facing /);
});
