import { expect, test, type Page } from '@playwright/test';

// Writes the social card (`public/social-card.jpg`, 1280 × 640) and the README's screenshots
// (`docs/images/`). Not a check: run it with `npm run shots` after a visible change and commit
// the images it writes. `scripts/image-budget.test.ts` holds them to their sizes.

const PUBLIC = new URL('../../public/', import.meta.url).pathname;
const IMAGES = new URL('../../docs/images/', import.meta.url).pathname;
const JPEG = { type: 'jpeg', quality: 80 } as const;

/** Hides what a picture doesn't need: the buttons, and the panel unless it is the subject. */
const HIDE_BUTTONS = '.view-hud button, .explorer-open, .keys-open, .panel-open';
const HIDE_PANEL = '.panel';

/** Opens a world with the first-visit hint away, maps loaded and the frame rate settled. */
async function open(page: Page, hash: string, hide: string[]) {
  await page.addInitScript(() => sessionStorage.setItem('solar:walked', '1'));
  await page.goto(`/${hash}`);
  await expect(page.locator('canvas[data-ready]')).toBeAttached();
  if (hide.length) {
    await page.addStyleTag({ content: `${hide.join(', ')} { display: none !important; }` });
  }
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2500);
}

const pressM = (page: Page) => page.keyboard.press('KeyM');

test('social card', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await open(page, '#/saturn', [HIDE_BUTTONS, HIDE_PANEL]);
  await page.screenshot({ path: `${PUBLIC}social-card.jpg`, ...JPEG, quality: 82 });
});

test.describe('README', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('Earth with its panel', async ({ page }) => {
    await open(page, '#/earth', []);
    await page.screenshot({ path: `${IMAGES}earth.jpg`, ...JPEG });
  });

  test('a jump on the Moon', async ({ page }) => {
    await open(page, '#/moon', [HIDE_BUTTONS, HIDE_PANEL]);
    await page.keyboard.press('Space');
    await expect(page.getByRole('status')).toHaveText(/On the Moon you jump/);
    // Near the top of the jump: the Moon's hop lasts about 3.7 s.
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${IMAGES}moon-jump.jpg`, ...JPEG });
  });

  test('the system view', async ({ page }) => {
    await open(page, '#/earth', [HIDE_BUTTONS]);
    await pressM(page);
    await expect(page.getByRole('application')).toHaveAttribute(
      'aria-label',
      /^The solar system today/,
    );
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${IMAGES}system.jpg`, ...JPEG });
  });

  test('the explorer as a table', async ({ page }) => {
    await open(page, '#/earth', [HIDE_BUTTONS, HIDE_PANEL]);
    await page.keyboard.press('/');
    const explorer = page.getByRole('dialog');
    await explorer.getByRole('button', { name: 'Table' }).click();
    await expect(explorer.getByRole('table')).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${IMAGES}explorer.jpg`, ...JPEG });
  });

  test('Saturn under its rings', async ({ page }) => {
    await open(page, '#/saturn', [HIDE_BUTTONS]);
    await page.screenshot({ path: `${IMAGES}saturn.jpg`, ...JPEG });
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('Mars with its panel', async ({ page }) => {
    await open(page, '#/mars', []);
    await page.screenshot({ path: `${IMAGES}phone-mars.jpg`, ...JPEG, quality: 75 });
  });
});
