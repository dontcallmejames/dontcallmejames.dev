// Check #10 · Accessibility (axe): every page × JS on/off × 1440/390, plus the
// home page with the Digital Rain demo live. Target: 0 violations.
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'projects', path: '/projects/' },
  { name: 'hermes-animated-themes', path: '/projects/hermes-animated-themes/' },
  { name: 'codexbar-windows', path: '/projects/codexbar-windows/' },
  { name: 'goal-prompt-coach', path: '/projects/goal-prompt-coach/' },
  { name: 'veyra', path: '/projects/veyra/' },
  { name: 'digital-rain-for-claude', path: '/projects/digital-rain-for-claude/' },
  { name: 'atlas-1', path: '/projects/atlas-1/' },
  { name: '404', path: '/this-page-does-not-exist/' },
];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

async function scan(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) e.g. ${v.nodes[0]?.target.join(' ')}`);
  expect(summary, 'axe violations').toEqual([]);
}

// axe has to inject a script, which a javaScriptEnabled:false page refuses. For
// the "JS off" pass the browser keeps scripting on for axe only: every <script>
// is stripped from the HTML and every script request is aborted, so the page
// itself renders exactly its no-JS state (no `.js` class, no tuner, no island).
async function disablePageScripts(page: Page) {
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (req.resourceType() === 'script') return route.abort();
    if (req.resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    const body = (await res.text()).replace(/<script\b[\s\S]*?<\/script>/gi, '');
    return route.fulfill({ response: res, body });
  });
}

for (const js of [true, false]) {
  for (const vp of VIEWPORTS) {
    test.describe(`axe · JS ${js ? 'on' : 'off'} · ${vp.width}x${vp.height}`, () => {
      test.use({ viewport: vp });
      for (const p of PAGES) {
        test(p.name, async ({ page }) => {
          if (!js) await disablePageScripts(page);
          await page.goto(p.path);
          await page.waitForLoadState('load');
          await scan(page);
        });
      }
    });
  }
}

test.describe('axe · home with Digital Rain live', () => {
  for (const vp of VIEWPORTS) {
    test.describe(`${vp.width}x${vp.height}`, () => {
      test.use({ viewport: vp });
      test('rain live', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Try Digital Rain' }).click();
        // Live canvas, or the WebGL fallback caption when WebGL2 is unavailable.
        await expect(page.locator('canvas').or(page.getByText('The live demo needs WebGL 2'))).toBeVisible();
        await scan(page);
      });
    });
  }
});
