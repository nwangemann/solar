import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

// On a phone (375×812, touch): the title, the view switch, the system view's date line and the
// world panel never overlap; buttons show no keyboard chips; the system view frames Saturn's
// orbit; and both views pass axe.

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

type Box = { x: number; y: number; width: number; height: number };

async function box(l: Locator): Promise<Box> {
  const b = await l.boundingBox();
  if (!b) throw new Error(`no box for ${String(l)}`);
  return b;
}

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function expectApart(page: Page, selectors: string[]) {
  const boxes = await Promise.all(selectors.map((s) => box(page.locator(s))));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlap(boxes[i]!, boxes[j]!), `${selectors[i]} overlaps ${selectors[j]}`).toBe(false);
    }
  }
}

async function expectAxeClean(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test('the header, the panel and the system view line stay apart, without key chips', async ({
  page,
}) => {
  await page.goto('/#/saturn');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Saturn\./);
  await expect(page.getByRole('complementary', { name: 'Saturn' })).toBeVisible();
  await expectApart(page, ['.hud', '.view-hud button', '.panel']);
  await expectApart(page, ['.explorer-open', '.credits', '.walk-hint']);
  await expect(page.locator('.view-hud kbd')).toBeHidden();
  await expect(page.locator('.explorer-open kbd')).toBeHidden();
  await expectAxeClean(page);

  await page.getByRole('button', { name: 'Solar system' }).click();
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  await expectApart(page, ['.hud', '.view-hud button', '.view-hud p']);
  await expectAxeClean(page);
});

test("the system view opens with Saturn's orbit in frame", async ({ page }) => {
  await page.goto('/#/earth');
  const scene = page.getByRole('application');
  await expect(scene).toHaveAttribute('aria-label', /^On Earth\./);
  await page.getByRole('button', { name: 'Solar system' }).click();
  await expect(scene).toHaveAttribute('aria-label', /^The solar system today/);
  // Let the camera settle, then every body out to Saturn has its label on screen.
  await page.waitForTimeout(1500);
  for (const name of ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
    const label = page.locator('.system-labels li').filter({ hasText: new RegExp(`^${name}$`) });
    const b = await box(label);
    expect(b.x, `${name} left`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `${name} right`).toBeLessThanOrEqual(375);
    expect(b.y, `${name} top`).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, `${name} bottom`).toBeLessThanOrEqual(812);
  }
});
