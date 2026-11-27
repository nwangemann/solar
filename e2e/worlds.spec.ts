import { expect, test } from '@playwright/test';

// Every world opens from its link, names itself to assistive technology and draws without
// errors (a missing surface map is allowed: the world stays plain-coloured).
const WORLDS = [
  ['mercury', 'On Mercury'],
  ['venus', 'On Venus'],
  ['earth', 'On Earth'],
  ['moon', 'On the Moon'],
  ['mars', 'On Mars'],
  ['jupiter', 'On Jupiter'],
  ['saturn', 'On Saturn'],
  ['uranus', 'On Uranus'],
  ['neptune', 'On Neptune'],
  ['pluto', 'On Pluto'],
] as const;

for (const [id, name] of WORLDS) {
  test(`#/${id} opens ${name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => {
      if (!e.message.startsWith('Could not load')) errors.push(e.message);
    });
    await page.goto(`/#/${id}`);
    await expect(page.getByRole('application')).toHaveAttribute(
      'aria-label',
      new RegExp(`^${name}\\.`),
    );
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });
}

test('the first jump on Earth compares it with the Moon', async ({ page }) => {
  await page.goto('/#/earth');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(500);
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText(
    /On Earth you jump 0\.16× as high as on the Moon/,
  );
});

test('following a link to another world changes the world', async ({ page }) => {
  await page.goto('/#/moon');
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On the Moon\./);
  await page.evaluate("location.hash = '#/mars'");
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On Mars\./);
});
