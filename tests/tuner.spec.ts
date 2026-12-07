// Check #7 · Tuner keyboard / touch / screen reader (spec §5.2) and
// check #8 · reduced motion (spec §5.3), tagged @reduced.
import { test, expect, type Page } from '@playwright/test';

const STATIONS = [
  { slug: 'hermes-animated-themes', name: 'Hermes Animated Themes' },
  { slug: 'codexbar-windows', name: 'CodexBar for Windows' },
  { slug: 'goal-prompt-coach', name: 'Goal Prompt Coach' },
  { slug: 'veyra', name: 'Veyra' },
  { slug: 'digital-rain-for-claude', name: 'Digital Rain for Claude' },
  { slug: 'atlas-1', name: 'Atlas 1' },
] as const;

const dial = (page: Page) => page.locator('input[type="range"][aria-label="Tune between projects"]');
const current = (page: Page) => page.locator('article.station[data-current]');
const stationButtons = (page: Page) => page.getByRole('navigation', { name: 'Featured projects' }).locator('a, button');
const statusNode = (page: Page) => page.locator('[role="status"]').filter({ hasText: /^Now showing:/ });
const prevBtn = (page: Page) => page.getByRole('button', { name: /Previous/ });
const nextBtn = (page: Page) => page.getByRole('button', { name: /Next/ });

async function expectStation(page: Page, index: number) {
  const s = STATIONS[index];
  await expect(current(page)).toHaveCount(1);
  await expect(current(page)).toHaveId(`p-${s.slug}`);
  // The dial scale may be hidden below 960 px, but if it is in the DOM it stays in sync.
  if (await dial(page).count()) await expect(dial(page)).toHaveAttribute('aria-valuetext', s.name);
  await expect(page).toHaveURL(new RegExp(`#p-${s.slug}$`));
  await expect(statusNode(page)).toHaveText(`Now showing: ${s.name}, ${index + 1} of 6`);
  const active = stationButtons(page).filter({ hasText: s.name });
  await expect(active).toHaveAttribute('aria-current', 'true');
  await expect(stationButtons(page).and(page.locator('[aria-current="true"]'))).toHaveCount(1);
}

let consoleErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  page.on('console', (m) => {
    // The browser's automatic /favicon.ico probe is not a page error.
    if (m.type() === 'error' && !/\/favicon\.ico$/.test(m.location().url)) consoleErrors.push(`${m.text()} ${m.location().url}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
});
test.afterEach(() => {
  expect(consoleErrors, 'console errors').toEqual([]);
});

test.describe('tuner (JS on)', () => {
  test('one station visible at a time, controls present', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('article.station:visible')).toHaveCount(1);
    await expect(dial(page)).toBeVisible();
    await expect(prevBtn(page)).toBeVisible();
    await expect(nextBtn(page)).toBeVisible();
    await expect(stationButtons(page)).toHaveCount(6);
  });

  test('keyboard on the dial steps by station; Home/End jump', async ({ page }) => {
    await page.goto('/');
    await dial(page).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expectStation(page, 2);
    await page.keyboard.press('End');
    await expectStation(page, 5);
    await page.keyboard.press('Home');
    await expectStation(page, 0);
    await page.keyboard.press('ArrowUp');
    await expectStation(page, 1);
    await page.keyboard.press('ArrowLeft');
    await expectStation(page, 0);
  });

  test('Previous from station 1 wraps to 6; Next from 6 wraps to 1', async ({ page }) => {
    await page.goto('/');
    await prevBtn(page).click();
    await expectStation(page, 5);
    await nextBtn(page).click();
    await expectStation(page, 0);
  });

  test('station name buttons switch stations', async ({ page }) => {
    await page.goto('/');
    await stationButtons(page).filter({ hasText: 'Veyra' }).click();
    await expectStation(page, 3);
  });

  test('a valid hash on load starts on that station', async ({ page }) => {
    await page.goto('/#p-veyra');
    await expect(current(page)).toHaveId('p-veyra');
    await expect(dial(page)).toHaveAttribute('aria-valuetext', 'Veyra');
  });

  test('focus never lands on body; focus inside the outgoing station moves to the new heading', async ({ page }) => {
    await page.goto('/');
    await nextBtn(page).click();
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY');
    // Put focus inside the current station, then switch programmatically.
    await current(page).getByRole('link', { name: 'View details' }).focus();
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      buttons.find((b) => /Next/.test(b.textContent || ''))?.click();
    });
    await expect(current(page)).toHaveId(`p-${STATIONS[2].slug}`);
    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      inCurrent: !!document.activeElement?.closest('article.station[data-current]'),
      isHeading: /^H[1-6]$/.test(document.activeElement?.tagName || ''),
    }));
    expect(focused.tag).not.toBe('BODY');
    expect(focused.inCurrent && focused.isHeading, 'focus moved to the incoming station heading').toBe(true);
  });

  test('the station container is not aria-live', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.receiver [aria-live]:has(article.station)')).toHaveCount(0);
    await expect(page.locator('article.station[aria-live]')).toHaveCount(0);
  });
});

test.describe('tuner touch @mobile', () => {
  test('tapping names and Previous/Next switches stations without dragging', async ({ page }) => {
    await page.goto('/');
    await stationButtons(page).filter({ hasText: 'Veyra' }).tap();
    await expectStation(page, 3);
    await nextBtn(page).tap();
    await expectStation(page, 4);
    await prevBtn(page).tap();
    await expectStation(page, 3);
  });
});

test.describe('tuner reduced motion @reduced', () => {
  test.use({ reducedMotion: 'reduce' });

  test('switching is instant and --noise stays 0 through a drag', async ({ page }) => {
    await page.goto('/');
    // Instant: the next station is current right after the key press (no glide).
    await dial(page).focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('article.station[data-current]').getAttribute('id')).toBe(`p-${STATIONS[1].slug}`);

    // Drag the needle across a station boundary and sample --noise on the frame.
    const box = await dial(page).boundingBox();
    expect(box, 'dial is laid out').not.toBeNull();
    const y = box!.y + box!.height / 2;
    const xAt = (pct: number) => box!.x + (box!.width * pct) / 100;
    const noise: number[] = [];
    const sample = async () => noise.push(await page.evaluate(() => {
      const el = document.querySelector('[data-signal]') || document.querySelector('.receiver');
      const v = el ? getComputedStyle(el).getPropertyValue('--noise').trim() : '';
      return v === '' ? 0 : parseFloat(v);
    }));
    await page.mouse.move(xAt(24), y);
    await page.mouse.down();
    for (let pct = 24; pct <= 60; pct += 3) {
      await page.mouse.move(xAt(pct), y);
      await sample();
    }
    await page.mouse.up();
    await sample();
    expect(noise.every((n) => n === 0), `--noise samples ${noise.join(',')}`).toBe(true);
  });
});
