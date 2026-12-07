// Check #9 · Digital Rain gating + lifecycle (spec §5.4) and the reduced-motion
// part of check #8 (tagged @reduced).
//
// WebGL2 may be unavailable in headless Edge. The live-path tests skip with a
// note when it is; re-run them headed: `npx playwright test tests/rain.spec.ts --headed`.
import { test, expect, type Page } from '@playwright/test';

// Counts getContext calls (and their context types) and requestAnimationFrame
// calls before any page script runs.
const instrument = () => {
  const w = window as any;
  w.__gc = 0; w.__gcTypes = []; w.__raf = 0;
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    w.__gc++; w.__gcTypes.push(type);
    return (orig as any).call(this, type, ...rest);
  } as any;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb: FrameRequestCallback) => { w.__raf++; return raf(cb); };
};
const noWebgl2 = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    if (type === 'webgl2') return null;
    return (orig as any).call(this, type, ...rest);
  } as any;
};

const tryBtn = (page: Page) => page.getByRole('button', { name: 'Try Digital Rain' });
const hat = (page: Page) => page.locator('#p-hermes-animated-themes');
const RAIN_CHUNK = /rain-exhibit/;

async function webgl2Available(page: Page) {
  // Probe in a throwaway page so the instrumented page's counters stay clean.
  const probe = await page.context().newPage();
  await probe.goto('about:blank');
  const ok = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await probe.close();
  return ok;
}

let pageErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
});
test.afterEach(() => {
  expect(pageErrors, 'uncaught page errors').toEqual([]);
});

test.describe('Digital Rain exhibit', () => {
  test('nothing GPU-related runs before "Try Digital Rain"', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.addInitScript(instrument);
    await page.goto('/');
    await page.waitForTimeout(1000);
    await expect(tryBtn(page)).toBeVisible();
    await expect(hat(page).locator('img').first()).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__gc)).toBe(0);
    expect(requests.filter((u) => RAIN_CHUNK.test(u) || /\.frag/.test(u))).toEqual([]);
  });

  test('Try -> live canvas, looks, Stop restores the poster', async ({ page }) => {
    test.skip(!(await webgl2Available(page)), 'WebGL2 unavailable in this browser mode; re-run headed');
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.addInitScript(instrument);
    await page.goto('/');
    await tryBtn(page).click();
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.locator('canvas')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.evaluate(() => (window as any).__gcTypes)).toContain('webgl2');
    expect(requests.some((u) => RAIN_CHUNK.test(u)), 'rain chunk loaded lazily after the click').toBe(true);

    const looks = page.getByRole('group', { name: 'Digital Rain looks' });
    await expect(looks).toBeVisible();
    const green = looks.getByRole('button', { name: 'Green rain' });
    const white = looks.getByRole('button', { name: 'White room' });
    const paper = looks.getByRole('button', { name: 'Paper' });
    await expect(green).toHaveAttribute('aria-pressed', 'true');
    await white.click();
    await expect(white).toHaveAttribute('aria-pressed', 'true');
    await expect(green).toHaveAttribute('aria-pressed', 'false');
    await paper.click();
    await expect(paper).toHaveAttribute('aria-pressed', 'true');
    await expect(white).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Send a ripple' }).click();

    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(hat(page).locator('img').first()).toBeVisible();
    await expect(tryBtn(page)).toBeFocused();
  });

  test('leaving station 1 stops rendering', async ({ page }) => {
    test.skip(!(await webgl2Available(page)), 'WebGL2 unavailable in this browser mode; re-run headed');
    await page.addInitScript(instrument);
    await page.goto('/');
    await tryBtn(page).click();
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Next/ }).click();
    await page.waitForTimeout(300); // let any in-flight frame finish
    const a = await page.evaluate(() => (window as any).__raf);
    await page.waitForTimeout(1000);
    const b = await page.evaluate(() => (window as any).__raf);
    expect(b - a, 'rAF calls after leaving station 1').toBeLessThanOrEqual(1);
  });

  test('no WebGL2: fallback caption, poster stays, no error', async ({ page }) => {
    await page.addInitScript(noWebgl2);
    await page.goto('/');
    await tryBtn(page).click();
    await expect(hat(page).getByText("The live demo needs WebGL 2, which isn't available here. This is a render from the repo.")).toBeVisible();
    await expect(hat(page).locator('[role="status"]').filter({ hasText: 'WebGL 2' })).toHaveCount(1);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(hat(page).locator('img').first()).toBeVisible();
  });
});

test.describe('Digital Rain reduced motion @reduced', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Try renders a single frame', async ({ page }) => {
    test.skip(!(await webgl2Available(page)), 'WebGL2 unavailable in this browser mode; re-run headed');
    await page.addInitScript(instrument);
    await page.goto('/');
    const before = await page.evaluate(() => (window as any).__raf);
    await tryBtn(page).click();
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() => (window as any).__raf);
    expect(after - before, 'rAF calls in 2 s after Try').toBeLessThanOrEqual(2);
    await expect(hat(page).getByText('Reduced motion is on, so this is a single live frame. Move over it to reveal glyphs.')).toBeVisible();
  });
});
