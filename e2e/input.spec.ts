import { expect, test, type Page } from '@playwright/test';

// Input parity (ADR 12): the key map on ?, ] and [ through the worlds by distance from the Sun,
// and the touch joystick on a phone.

async function ready(page: Page, hash: string) {
  await page.goto(`/${hash}`);
  await expect(page.getByRole('application')).toHaveAttribute('aria-label', /^On /);
}

test('? opens the key map and ? or Escape closes it', async ({ page }) => {
  await ready(page, '#/earth');
  await page.keyboard.press('Shift+Slash');
  const dialog = page.getByRole('dialog', { name: 'Keys' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Travel to the next or previous world from the Sun');
  await page.keyboard.press('Shift+Slash');
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: /^Keys/ }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('] and [ travel outward and inward from the Sun, wrapping at the ends', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page, '#/earth');
  const scene = page.getByRole('application');
  await page.keyboard.press(']');
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./);
  await page.keyboard.press(']');
  await expect(scene).toHaveAttribute('aria-label', /^On Mars\./);
  await page.keyboard.press('[');
  await page.keyboard.press('[');
  await page.keyboard.press('[');
  await expect(scene).toHaveAttribute('aria-label', /^On Venus\./);
  await page.goto('/#/pluto');
  await expect(scene).toHaveAttribute('aria-label', /^On Pluto\./);
  await page.keyboard.press(']');
  await expect(scene).toHaveAttribute('aria-label', /^On Mercury\./);
});

test('] flies through the system view without reduced motion', async ({ page }) => {
  await ready(page, '#/earth');
  const scene = page.getByRole('application');
  await page.keyboard.press(']');
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  await expect(scene).toHaveAttribute('aria-label', /^On the Moon\./, { timeout: 10_000 });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a drag on the scene shows the joystick under the thumb', async ({ page }) => {
    await ready(page, '#/moon');
    const stick = page.locator('.joystick-floating');
    await expect(stick).toHaveAttribute('data-active', 'false');
    const box = (await page.locator('canvas').boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height * 0.8;
    const touch = { pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true };
    const canvas = page.locator('canvas');
    await canvas.dispatchEvent('pointerdown', { ...touch, clientX: x, clientY: y });
    await canvas.dispatchEvent('pointermove', { ...touch, clientX: x, clientY: y - 40 });
    await expect(stick).toHaveAttribute('data-active', 'true');
    await canvas.dispatchEvent('pointerup', { ...touch, clientX: x, clientY: y - 40 });
    await expect(stick).toHaveAttribute('data-active', 'false');
  });
});
