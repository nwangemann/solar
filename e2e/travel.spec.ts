import { expect, test, type Page } from '@playwright/test';

/** Opens the system view once the lazy scene is listening for keys. */
async function openSystem(page: Page) {
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On /);
  await page.keyboard.press('KeyM');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
}

// Travel (ADR 9): Earth by default, deep links in three spellings, picking a world in the
// system view flies there and lands, the address follows, and reduced motion snaps.

test('starts on Earth and writes its link', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Earth\./);
  await expect(page).toHaveURL(/#\/earth$/);
});

for (const [link, name] of [
  ['#/499', 'Mars'],
  ['#/Mars', 'Mars'],
  ['#/301', 'the Moon'],
] as const) {
  test(`${link} opens ${name} and becomes the canonical link`, async ({ page }) => {
    await page.goto(`/${link}`);
    await expect(page.getByRole('application')).toHaveAttribute(
      'aria-label',
      new RegExp(`^On ${name}\\.`),
    );
    await expect(page).toHaveURL(new RegExp(`#/${name.replace('the ', '').toLowerCase()}$`));
  });
}

test('an unknown link starts on Earth', async ({ page }) => {
  await page.goto('/#/vulcan');
  await expect(page).toHaveURL(/#\/earth$/);
});

test('picking a world by keyboard flies there, lands, and Back returns', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    if (!e.message.startsWith('Could not load')) errors.push(e.message);
  });
  await page.goto('/#/earth');
  const scene = page.getByRole('application');
  await openSystem(page);
  const jupiter = page.getByRole('button', { name: 'Travel to Jupiter' });
  await jupiter.focus();
  await page.keyboard.press('Enter');
  // The flight takes a few seconds; then the figure is on Jupiter and the address follows.
  await expect(scene).toHaveAttribute('aria-label', /^On Jupiter\./, { timeout: 10_000 });
  await expect(page).toHaveURL(/#\/jupiter$/);
  await expect(page.getByRole('status')).toHaveText('You landed on Jupiter.');
  // The first jump compares with the world it came from.
  await page.waitForTimeout(1500);
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText(/On Jupiter you jump .* as high as on Earth/);
  await page.goBack();
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  expect(errors).toEqual([]);
});

test('the Sun says why there is no landing', async ({ page }) => {
  await page.goto('/#/earth');
  await openSystem(page);
  await page.getByRole('button', { name: /The Sun/ }).click();
  await expect(page.getByRole('status')).toHaveText(/No landing on the Sun.*°C \(NASA\)/);
});

test('Escape mid-flight calls the trip off', async ({ page }) => {
  await page.goto('/#/earth');
  await openSystem(page);
  await page.getByRole('button', { name: 'Travel to Neptune' }).click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Earth\./);
  await page.waitForTimeout(3500);
  await expect(page).toHaveURL(/#\/earth$/);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('travel is instant', async ({ page }) => {
    await page.goto('/#/mars');
    await openSystem(page);
    await page.getByRole('button', { name: 'Travel to Jupiter' }).click();
    await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Jupiter\./, {
      timeout: 500,
    });
  });
});

test('Back in the system view shows that world, even mid-flight', async ({ page }) => {
  await page.goto('/#/earth');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  await page.evaluate("location.hash = '#/mars'");
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  // Back from the system view, with no trip: the view closes on Earth.
  await openSystem(page);
  await page.goBack();
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  await expect(page).toHaveURL(/#\/earth$/);
  // Forward mid-flight: the trip is called off and does not land later over the visitor's step.
  await openSystem(page);
  await page.getByRole('button', { name: 'Travel to Neptune' }).click();
  await page.waitForTimeout(300);
  await page.goForward();
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  await page.waitForTimeout(3500);
  await expect(page).toHaveURL(/#\/mars$/);
});
