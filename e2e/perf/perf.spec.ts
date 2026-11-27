/// <reference lib="dom" />
// This spec runs timing code inside the page, so it needs the DOM types the other e2e files avoid.
import { expect, test, type Page } from '@playwright/test';

// `npm run perf`: load and frame-time numbers for the production build (docs/performance.md).
// Not part of `npm run test:e2e`; run it before and after work that could cost load or frame time.

/** Time to first move (docs/standards.md) on the "fast connection" profile. */
const FIRST_MOVE_BUDGET_MS = 2000;
/** Frame work, GPU included: it must leave most of a 60 Hz frame (16.7 ms) free. */
const FRAME_WORK_BUDGET_MS = 8;
const DRAW_CALL_BUDGET = 50;
/** Cold-cache loads per run; the report gives each and the median first move. */
const RUNS = 3;
/** Fast connection: 20 Mbps down, 5 Mbps up, 40 ms round trip. Held to the budget. */
const FAST = { latency: 40, downloadThroughput: (20e6 / 8) | 0, uploadThroughput: (5e6 / 8) | 0 };
/** Slow connection, Lighthouse's mobile profile. Reported only, as the baseline for load work. */
const SLOW = {
  latency: 150,
  downloadThroughput: (1.6e6 / 8) | 0,
  uploadThroughput: (750e3 / 8) | 0,
};

interface LoadNumbers {
  firstPaint: number;
  sceneChunkStart: number;
  sceneChunkEnd: number;
  firstMove: number;
  surfaceMap: number;
}

// Wraps requestAnimationFrame so each frame's work, GPU included (`gl.finish`), can be timed on
// demand, and counts draw calls per timed frame.
const INIT = () => {
  const w = window as unknown as Record<string, unknown>;
  w.perfFrames = null;
  w.perfCalls = null;
  let hooked: WebGL2RenderingContext | null = null;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const frames = w.perfFrames as number[] | null;
      if (!frames) return cb(t);
      const gl = document.querySelector('canvas')?.getContext('webgl2') ?? null;
      if (gl && gl !== hooked) {
        hooked = gl;
        for (const name of [
          'drawElements',
          'drawArrays',
          'drawElementsInstanced',
          'drawArraysInstanced',
        ] as const) {
          const original = gl[name].bind(gl) as (...a: unknown[]) => void;
          (gl as unknown as Record<string, unknown>)[name] = (...a: unknown[]) => {
            (w.perfCallCount as number) += 1;
            original(...a);
          };
        }
      }
      w.perfCallCount = 0;
      const start = performance.now();
      cb(t);
      gl?.finish();
      frames.push(performance.now() - start);
      (w.perfCalls as number[]).push(w.perfCallCount as number);
    });
};

async function loadNumbers(page: Page): Promise<LoadNumbers> {
  await page.locator('canvas[data-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  // The surface map arrives after the first move; wait for it so its time is in the report.
  await page.waitForFunction(
    () =>
      performance.getEntriesByType('resource').some((e) => e.name.endsWith('/textures/earth.webp')),
    null,
    { timeout: 30_000 },
  );
  return page.evaluate(() => {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const scene = entries.find((e) => /\/Scene-[^/]+\.js$/.test(e.name));
    const map = entries.find((e) => e.name.endsWith('/textures/earth.webp'));
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    const move = performance.getEntriesByName('solar:first-move')[0];
    return {
      firstPaint: Math.round(paint?.startTime ?? 0),
      sceneChunkStart: Math.round(scene?.startTime ?? 0),
      sceneChunkEnd: Math.round(scene?.responseEnd ?? 0),
      firstMove: Math.round(move?.startTime ?? 0),
      surfaceMap: Math.round(map?.responseEnd ?? 0),
    };
  });
}

const quantile = (sorted: number[], q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

async function measureLoad(page: Page, network: typeof FAST, label: string) {
  // A fresh browser also starts its GPU process on the first WebGL page, which a visitor's
  // running browser has already done. Pay that on a blank page first.
  await page.goto('about:blank');
  await page.evaluate(() => document.createElement('canvas').getContext('webgl2')?.finish());
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.setCacheDisabled', { cacheDisabled: true });
  await client.send('Network.emulateNetworkConditions', { offline: false, ...network });
  const runs: LoadNumbers[] = [];
  for (let i = 0; i < RUNS; i++) {
    await page.goto('/');
    runs.push(await loadNumbers(page));
  }
  const median = quantile(
    runs.map((r) => r.firstMove).toSorted((a, b) => a - b),
    0.5,
  );
  console.log(`${label} ${JSON.stringify({ medianFirstMove: median, runs })}`);
  return median;
}

/** Starts timing frames, runs `act`, and returns the frame-work and draw-call numbers. */
async function timeFrames(page: Page, label: string, act: () => Promise<void>) {
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    w.perfFrames = [];
    w.perfCalls = [];
  });
  await act();
  const { frames, calls } = await page.evaluate(() => {
    const w = window as unknown as { perfFrames: number[]; perfCalls: number[] };
    const out = { frames: w.perfFrames, calls: w.perfCalls };
    (window as unknown as Record<string, unknown>).perfFrames = null;
    return out;
  });
  const sorted = frames.toSorted((a, b) => a - b);
  const result = {
    frames: sorted.length,
    medianMs: +quantile(sorted, 0.5).toFixed(2),
    p95Ms: +quantile(sorted, 0.95).toFixed(2),
    maxMs: +(sorted.at(-1) ?? 0).toFixed(2),
    drawCalls: Math.max(...calls),
  };
  console.log(`${label} ${JSON.stringify(result)}`);
  expect(result.frames).toBeGreaterThan(60);
  expect(result.p95Ms).toBeLessThan(FRAME_WORK_BUDGET_MS);
  expect(result.drawCalls).toBeLessThan(DRAW_CALL_BUDGET);
  return result;
}

async function walk(page: Page) {
  for (const [key, ms] of [
    ['ArrowUp', 2500],
    ['ArrowRight', 1500],
    ['Space', 100],
    ['ArrowUp', 2000],
  ] as const) {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  }
}

/** Opens a world with its maps loaded, pixel ratio pinned, scene focused. */
async function openWorld(page: Page, hash: string) {
  await page.addInitScript(INIT);
  await page.goto(`/?quality=off${hash}`);
  await page.locator('canvas[data-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  await page.locator('#scene').focus();
  await page.waitForTimeout(500);
}

test('load: time to first move', async ({ page }) => {
  expect(await measureLoad(page, FAST, 'perf:load')).toBeLessThan(FIRST_MOVE_BUDGET_MS);
});

test('load: time to first move on a slow connection', async ({ page }) => {
  test.setTimeout(240_000);
  expect(await measureLoad(page, SLOW, 'perf:load-slow')).toBeGreaterThan(0);
});

for (const [label, hash] of [
  ['perf:earth', '#/earth'],
  ['perf:moon', '#/moon'],
  ['perf:saturn', '#/saturn'],
] as const) {
  test(`frame work walking (${hash})`, async ({ page }) => {
    await openWorld(page, hash);
    await timeFrames(page, label, () => walk(page));
  });
}

test('the quality governor keeps full resolution where frames are fast', async ({ page }) => {
  await page.goto('/?perf#/earth');
  await page.locator('canvas[data-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  await page.locator('#scene').focus();
  // Past the warm-up, several one-second windows of walking.
  await walk(page);
  const dpr = Number(await page.locator('output.perf').getAttribute('data-dpr'));
  const device = await page.evaluate(() => Math.min(2, window.devicePixelRatio));
  console.log(`perf:governor ${JSON.stringify({ dpr, device })}`);
  expect(dpr).toBe(device);
});

test('frame work in the system view and a trip', async ({ page }) => {
  await openWorld(page, '#/earth');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#scene')).toHaveAttribute('aria-roledescription', 'solar system');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  await timeFrames(page, 'perf:system', async () => {
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(2000);
    await page.keyboard.up('ArrowLeft');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Minus');
    await page.waitForTimeout(1000);
  });
  await timeFrames(page, 'perf:trip', async () => {
    await page.getByRole('button', { name: 'Travel to Saturn' }).click();
    await expect(page.locator('#scene')).toHaveAttribute('aria-roledescription', 'world', {
      timeout: 10_000,
    });
  });
});
