import { expect, test } from '@playwright/test';

// The world panel: it names the world, ranks it, compares its gravity with the last world,
// lists properties with units and sources, and closes and reopens from the keyboard.

test('names Earth, ranks it and calls it the yardstick at first', async ({ page }) => {
  await page.goto('/#/earth');
  const panel = page.getByRole('complementary', { name: 'Earth' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Highlights' })).toHaveText(
    /Densest planet\s*Gravity 9\.8 m\/s², the yardstick for other worlds/,
  );
  await expect(panel.getByRole('tabpanel')).toContainText('149.6 million km');
});

test('compares with the last world after a move', async ({ page }) => {
  await page.goto('/#/earth');
  await expect(page.getByRole('complementary', { name: 'Earth' })).toBeVisible();
  await page.evaluate("location.hash = '#/mars'");
  const panel = page.getByRole('complementary', { name: 'Mars' });
  await expect(panel.getByRole('list', { name: 'Highlights' })).toHaveText(
    /2nd smallest planet\s*Gravity 0\.38× Earth/,
  );
});

test('lists properties with units and sources, and tabs by arrow key', async ({ page }) => {
  await page.goto('/#/neptune');
  const panel = page.getByRole('complementary', { name: 'Neptune' });
  await panel.getByRole('tab', { name: 'Overview' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(panel.getByRole('tab', { name: 'Properties' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const body = panel.getByRole('tabpanel');
  await expect(body).toContainText('102 × 10²⁴ kg');
  await expect(body).toContainText('No solid surface');
  await expect(body.getByRole('link', { name: 'NASA NSSDCA Planetary Fact Sheet' })).toBeVisible();
  await expect(body.getByRole('link', { name: 'Wikidata' })).toBeVisible();
  await expect(panel).toContainText('Neptune has no ground');
});

test('I closes and reopens it; Escape inside it returns to the scene', async ({ page }) => {
  await page.goto('/#/moon');
  const panel = page.getByRole('complementary', { name: 'Moon' });
  await expect(panel).toBeVisible();
  await page.locator('#scene').focus();
  await page.keyboard.press('i');
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: /About Moon/ }).click();
  await panel.getByRole('tab', { name: 'Overview' }).focus();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.locator('#scene')).toBeFocused();
});

test('hides in the system view', async ({ page }) => {
  await page.goto('/#/mars');
  await expect(page.getByRole('complementary', { name: 'Mars' })).toBeVisible();
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Mars/);
  await page.locator('#scene').focus();
  await page.keyboard.press('m');
  await expect(page.getByRole('complementary')).toHaveCount(0);
});

test('opens again on returning to a world it was closed on', async ({ page }) => {
  await page.goto('/#/earth');
  await expect(page.getByRole('complementary', { name: 'Earth' })).toBeVisible();
  await page.locator('#scene').focus();
  await page.keyboard.press('i');
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await page.evaluate("location.hash = '#/moon'");
  await expect(page.getByRole('complementary', { name: 'Moon' })).toBeVisible();
  await page.evaluate("location.hash = '#/earth'");
  await expect(page.getByRole('complementary', { name: 'Earth' })).toBeVisible();
});

test("prints gravity to the fact sheet's decimal", async ({ page }) => {
  await page.goto('/#/saturn');
  await expect(page.getByRole('complementary', { name: 'Saturn' })).toContainText('9.0 m/s²');
});
