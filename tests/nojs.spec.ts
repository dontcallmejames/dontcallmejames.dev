// Check #6 · No-JS critical path (spec §5.2 no-JS baseline, A12).
import { test, expect } from '@playwright/test';

const STATIONS = [
  { slug: 'hermes-animated-themes', name: 'Hermes Animated Themes', link: 'https://github.com/dontcallmejames/hermes-animated-themes', preview: 'image' },
  { slug: 'codexbar-windows', name: 'CodexBar for Windows', link: 'https://github.com/dontcallmejames/CodexBar-Windows/releases', preview: 'image' },
  { slug: 'goal-prompt-coach', name: 'Goal Prompt Coach', link: 'https://github.com/dontcallmejames/claude-goal-prompt-coach', preview: 'transcript' },
  { slug: 'veyra', name: 'Veyra', link: 'https://marketplace.visualstudio.com/items?itemName=dontcallmejames.veyra-vscode', preview: 'image' },
  { slug: 'digital-rain-for-claude', name: 'Digital Rain for Claude', link: 'https://github.com/dontcallmejames/claude-digital-rain', preview: 'image' },
  { slug: 'atlas-1', name: 'Atlas 1', link: 'https://github.com/dontcallmejames/atlas-1', preview: 'image' },
] as const;

test.use({ javaScriptEnabled: false });

test.describe('no-JS home', () => {
  test('h1, six stations with preview, caption and public link', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(/dontcallmejames/);

    const stations = page.locator('article.station');
    await expect(stations).toHaveCount(6);
    for (const [i, s] of STATIONS.entries()) {
      const station = page.locator(`article.station#p-${s.slug}`);
      await expect(station, `station ${i + 1} (${s.slug})`).toBeVisible();
      await expect(station.getByRole('heading', { level: 2, name: s.name })).toBeVisible();
      if (s.preview === 'image') {
        // The transcript station (Goal Prompt Coach) has a <figure> instead of an <img> (spec §5.5).
        const img = station.locator('img').first();
        await expect(img).toBeVisible();
        expect((await img.getAttribute('alt'))?.trim().length ?? 0, `${s.slug} img alt`).toBeGreaterThan(0);
      }
      const caption = station.locator('figcaption').first();
      await expect(caption).toBeVisible();
      expect((await caption.innerText()).trim().length, `${s.slug} caption`).toBeGreaterThan(0);
      await expect(station.locator(`a[href="${s.link}"]`), `${s.slug} public link`).toBeVisible();
      await expect(station.getByRole('link', { name: 'View details' })).toHaveAttribute('href', new RegExp(`/projects/${s.slug}/$`));
    }
  });

  test('station nav links jump to each station', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Featured projects' });
    await expect(nav).toBeVisible();
    for (const s of STATIONS) {
      const link = nav.locator(`a[href$="#p-${s.slug}"]`);
      await expect(link, `nav link to ${s.slug}`).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`#p-${s.slug}$`));
      await expect(page.locator(`#p-${s.slug}`)).toBeInViewport();
    }
  });

  test('no visible controls inside the receiver', async ({ page }) => {
    await page.goto('/');
    const receiver = page.locator('.receiver');
    await expect(receiver).toHaveCount(1);
    await expect(receiver.locator('button:visible')).toHaveCount(0);
    await expect(receiver.locator('input[type="range"]:visible')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try Digital Rain' })).toBeHidden();
  });

  test('critical path: home -> detail -> source link -> back -> all projects', async ({ page }) => {
    await page.goto('/');
    await page.locator('#p-hermes-animated-themes').getByRole('link', { name: 'View details' }).click();
    await expect(page).toHaveURL(/\/projects\/hermes-animated-themes\/$/);
    await expect(page.locator('h1')).toHaveText('Hermes Animated Themes');
    await expect(page.getByRole('link', { name: 'View source' }).first()).toHaveAttribute('href', 'https://github.com/dontcallmejames/hermes-animated-themes');
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('link', { name: 'All projects' }).first().click();
    await expect(page).toHaveURL(/\/projects\/$/);
    await expect(page.locator('main ol > li')).toHaveCount(12);
  });

  test('404 page', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'All projects' }).first()).toBeVisible();
  });
});
