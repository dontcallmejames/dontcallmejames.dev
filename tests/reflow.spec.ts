// Check #11 · Reflow + focus visibility + target size.
//  - 320x640 (@narrow) and 1280 wide with 200 % text: no horizontal scroll on any page.
//  - Tabbing through each page, the focused element is never covered by sticky/fixed UI.
//  - Previous / Next / station / Try / Stop / looks buttons are at least 44x44 CSS px.
import { test, expect, type Page } from '@playwright/test';

const PAGES = [
  '/',
  '/projects/',
  '/projects/hermes-animated-themes/',
  '/projects/codexbar-windows/',
  '/projects/goal-prompt-coach/',
  '/projects/veyra/',
  '/projects/digital-rain-for-claude/',
  '/projects/atlas-1/',
  '/this-page-does-not-exist/',
];

async function noHorizontalScroll(page: Page, label: string) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(m.sw, `${label}: scrollWidth ${m.sw} > clientWidth ${m.cw}`).toBeLessThanOrEqual(m.cw);
}

async function focusNeverCovered(page: Page, label: string) {
  const problems: string[] = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return { done: true };
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return { skip: true, desc: el.outerHTML.slice(0, 80) };
      const cx = Math.min(Math.max(box.left + box.width / 2, 0), innerWidth - 1);
      const cy = Math.min(Math.max(box.top + box.height / 2, 0), innerHeight - 1);
      const hit = document.elementFromPoint(cx, cy);
      let covered = false;
      if (hit && !el.contains(hit) && !hit.contains(el)) {
        for (let n: Element | null = hit; n; n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if ((pos === 'sticky' || pos === 'fixed') && !n.contains(el)) { covered = true; break; }
        }
      }
      return { covered, desc: el.outerHTML.slice(0, 80), key: el.outerHTML.slice(0, 200) };
    });
    if ((r as any).done) break;
    if ((r as any).covered) problems.push((r as any).desc);
  }
  expect(problems, `${label}: focused elements covered by sticky/fixed UI`).toEqual([]);
}

test.describe('reflow 320x640 @narrow', () => {
  for (const p of PAGES) {
    test(`320 ${p}`, async ({ page }) => {
      await page.goto(p);
      await noHorizontalScroll(page, `320 ${p}`);
      await focusNeverCovered(page, `320 ${p}`);
    });
  }
});

test.describe('reflow 1280 wide at 200 % text', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const p of PAGES) {
    test(`200% ${p}`, async ({ page }) => {
      await page.goto(p);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.waitForTimeout(100);
      await noHorizontalScroll(page, `200% ${p}`);
      await focusNeverCovered(page, `200% ${p}`);
    });
  }
});

async function expectTargets(page: Page) {
  const named = [
    page.getByRole('button', { name: /Previous/ }),
    page.getByRole('button', { name: /Next/ }),
    page.getByRole('navigation', { name: 'Featured projects' }).locator('a, button'),
    page.getByRole('button', { name: 'Try Digital Rain' }),
  ];
  const small: string[] = [];
  const check = async (loc: ReturnType<Page['locator']>) => {
    const n = await loc.count();
    expect(n, `target present: ${loc}`).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const el = loc.nth(i);
      if (!(await el.isVisible())) continue;
      const b = await el.boundingBox();
      if (b && (b.width < 44 || b.height < 44)) small.push(`${(await el.innerText()).trim() || (await el.getAttribute('aria-label'))}: ${b.width.toFixed(0)}x${b.height.toFixed(0)}`);
    }
  };
  for (const loc of named) await check(loc);
  // Live controls need WebGL2; in its absence the fallback hides them.
  await page.getByRole('button', { name: 'Try Digital Rain' }).click();
  const looks = page.getByRole('group', { name: 'Digital Rain looks' });
  if (await looks.isVisible().catch(() => false)) {
    await check(looks.getByRole('button'));
    await check(page.getByRole('button', { name: 'Send a ripple' }));
    await check(page.getByRole('button', { name: 'Stop' }));
  } else {
    test.info().annotations.push({ type: 'note', description: 'WebGL2 unavailable: Stop/looks target sizes not measured in this run' });
  }
  expect(small, 'targets smaller than 44x44').toEqual([]);
}

test('target sizes at 1440', async ({ page }) => {
  await page.goto('/');
  await expectTargets(page);
});

test('target sizes at 390 @mobile', async ({ page }) => {
  await page.goto('/');
  await expectTargets(page);
});
