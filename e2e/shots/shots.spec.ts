import { expect, test, type Page } from '@playwright/test';

// Writes the social card (`public/social-card.jpg`, 1280 × 640). Not a check: run it with
// `npm run shots` after a visible change and commit the images it writes.

const PUBLIC = new URL('../../public/', import.meta.url).pathname;

/** Opens a world with the hint away and only the title and credits over the scene. */
async function open(page: Page, hash: string) {
  await page.addInitScript(() => sessionStorage.setItem('solar:walked', '1'));
  await page.goto(`/${hash}`);
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  await page.addStyleTag({
    content:
      '.view-hud, .explorer-open, .keys-open, .panel, .panel-open { display: none !important; }',
  });
  // Maps load behind plain spheres: give them, and the quality governor, time to settle.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2500);
}

test('social card', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await open(page, '#/saturn');
  await page.screenshot({ path: `${PUBLIC}social-card.jpg`, type: 'jpeg', quality: 82 });
});
