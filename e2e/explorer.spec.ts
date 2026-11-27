import { expect, test, type Page } from '@playwright/test';

// The explorer (ADR 11): `/` or ⌘K opens it, search narrows it, Enter travels, the table
// lists every body with units and sorts by heading, and its keys never reach the scene.

/** Opens the explorer with `/` once the lazy chunks are listening. */
async function openExplorer(page: Page) {
  await expect(page.getByRole('button', { name: /Find a world/ })).toBeVisible();
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog', { name: 'Explore the worlds' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('/ opens it with the search focused; Escape closes it and stays on the world', async ({
  page,
}) => {
  await page.goto('/#/earth');
  const dialog = await openExplorer(page);
  await expect(dialog.getByRole('combobox', { name: 'Search by name or kind' })).toBeFocused();
  await expect(dialog.getByRole('listbox', { name: 'Bodies' }).getByRole('option')).toHaveCount(11);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Earth\./);
});

test('search, then Enter, travels to the chosen world', async ({ page }) => {
  await page.goto('/#/earth');
  const dialog = await openExplorer(page);
  await page.keyboard.type('mar');
  await expect(dialog.getByRole('listbox', { name: 'Bodies' }).getByRole('option')).toHaveText([
    /Mars/,
  ]);
  await expect(dialog.getByRole('status')).toHaveText('1 of 11 bodies');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Mars\./, {
    timeout: 10_000,
  });
  await expect(page).toHaveURL(/#\/mars$/);
});

test('keys typed in it do not move the views', async ({ page }) => {
  await page.goto('/#/earth');
  const dialog = await openExplorer(page);
  await page.keyboard.type('m');
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Earth\./);
  await expect(dialog.getByRole('combobox', { name: 'Search by name or kind' })).toHaveValue('m');
});

test('filters and sorts, and the table lists every body with units', async ({ page }) => {
  await page.goto('/#/earth');
  const dialog = await openExplorer(page);
  await dialog.getByLabel('Sort by').selectOption('gravity');
  await dialog.getByLabel('Compared with Earth').selectOption('more');
  await expect(dialog.getByRole('listbox', { name: 'Bodies' }).getByRole('option')).toHaveText([
    /Neptune/,
    /Jupiter/,
    /Sun/,
  ]);
  await dialog.getByLabel('Compared with Earth').selectOption('any');
  await dialog.getByRole('button', { name: 'Table' }).click();
  const table = dialog.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(12);
  await expect(
    table.getByRole('columnheader', { name: /Surface gravity \(m\/s²\)/ }),
  ).toHaveAttribute('aria-sort', 'ascending');
  await table.getByRole('button', { name: /Diameter/ }).click();
  await table.getByRole('button', { name: /Diameter/ }).click();
  await expect(table.getByRole('rowheader').first()).toHaveText('Sun');
  await expect(table).toContainText('142,984');
  await expect(
    dialog.getByRole('link', { name: 'NASA NSSDCA Planetary Fact Sheet' }),
  ).toBeVisible();
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('choosing from the table lands at once', async ({ page }) => {
    await page.goto('/#/earth');
    const dialog = await openExplorer(page);
    await dialog.getByRole('button', { name: 'Table' }).click();
    await dialog.getByRole('button', { name: 'Travel to Pluto' }).click();
    await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Pluto\./);
    await expect(page.getByRole('application')).toBeFocused();
  });
});
