// Check #14 · Font axes kept (@fonts) and check #16 · Screenshots.
// Screenshots go to qa/screens/{page}-{WxH}-{js|nojs}.png (qa/ is gitignored).
import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';

const SHOT_PAGES = [
  { name: 'home', path: '/' },
  { name: 'projects', path: '/projects/' },
  { name: 'hat', path: '/projects/hermes-animated-themes/' },
  { name: 'codexbar', path: '/projects/codexbar-windows/' },
];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
];
const shot = (name: string) => `qa/screens/${name}.png`;

test.describe('fonts @fonts', () => {
  test('Workbench keeps its SCAN axis; families resolve; no Google Fonts requests', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url()); });
    await page.goto('/');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await document.fonts.load('64px Workbench', 'Hermes');
      for (const scan of [-53, 50]) {
        const s = document.createElement('span');
        s.textContent = 'Hermes';
        s.id = `axis-${scan < 0 ? 'neg' : 'pos'}`;
        s.style.cssText = `font-family: Workbench; font-size: 64px; line-height: 1; display: inline-block; padding: 4px; background: #fff; color: #000; font-variation-settings: "SCAN" ${scan}, "BLED" 0;`;
        document.body.prepend(s);
      }
    });
    const loaded = await page.evaluate(() => document.fonts.check('64px Workbench', 'Hermes') && [...document.fonts].some((f) => /Workbench/.test(f.family) && f.status === 'loaded'));
    expect(loaded, 'Workbench web font loaded').toBe(true);
    const a = createHash('sha256').update(await page.locator('#axis-neg').screenshot()).digest('hex');
    const b = createHash('sha256').update(await page.locator('#axis-pos').screenshot()).digest('hex');
    expect(a, 'SCAN -53 and SCAN 50 render differently').not.toBe(b);

    const families = await page.evaluate(() => {
      const ff = (sel: string) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).fontFamily : ''; };
      return { h1: ff('h1'), h2: ff('h2'), body: getComputedStyle(document.body).fontFamily };
    });
    const first = (f: string) => f.split(',')[0].trim().replace(/^["']|["']$/g, '');
    expect(first(families.h1)).toBe('Workbench');
    expect(first(families.h2)).toBe('Workbench');
    expect(first(families.body)).toBe('Funnel Sans');
    expect(external, 'requests to Google Fonts').toEqual([]);
  });
});

for (const js of [true, false]) {
  for (const vp of VIEWPORTS) {
    test.describe(`screens ${vp.width}x${vp.height} ${js ? 'js' : 'nojs'}`, () => {
      test.use({ javaScriptEnabled: js, viewport: vp });
      for (const p of SHOT_PAGES) {
        test(p.name, async ({ page }) => {
          await page.goto(p.path);
          await page.waitForLoadState('load');
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: shot(`${p.name}-${vp.width}x${vp.height}-${js ? 'js' : 'nojs'}`), fullPage: true });
        });
      }
    });
  }
}

test.describe('screens: states on /', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('tuning mid-drag', async ({ page }) => {
    await page.goto('/');
    const dial = page.locator('input[type="range"][aria-label="Tune between projects"]');
    const box = await dial.boundingBox();
    expect(box, 'dial is laid out').not.toBeNull();
    const y = box!.y + box!.height / 2;
    await page.mouse.move(box!.x + box!.width * 0.06, y);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.15, y, { steps: 6 });
    await page.screenshot({ path: shot('home-tuning-1440x900-js') });
    await page.mouse.up();
  });

  test('rain live', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try Digital Rain' }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: shot('home-rain-live-1440x900-js') });
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('reduced-motion', async ({ page }) => {
      await page.goto('/');
      await page.screenshot({ path: shot('home-reduced-1440x900-js'), fullPage: true });
    });
  });
});
