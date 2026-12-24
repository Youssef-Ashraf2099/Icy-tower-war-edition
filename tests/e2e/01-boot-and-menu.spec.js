import { test, expect } from '@playwright/test';

async function attachErrorListeners(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().includes('127.0.0.1')) {
      errors.push(`HTTP ${res.status()}: ${res.url()}`);
    }
  });
  return errors;
}

test.describe('01 — Boot, Main Menu, Settings & Story Dossier', () => {
  test('loads cleanly with zero console/network errors, renders canvas, and opens Story Dossier & Settings', async ({ page }) => {
    const errors = await attachErrorListeners(page);
    await page.goto('/');

    // Wait for assets & sprite atlases to finish loading
    await page.waitForFunction(() => window.__GAME_DEBUG__ && window.__GAME_DEBUG__.getState().assetsLoaded === true, { timeout: 15_000 });

    const initial = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(initial.state).toBe('MENU');
    expect(initial.assetsLoaded).toBe(true);

    // Verify canvas is mounted and non-zero size
    const box = await page.locator('#game-canvas').boundingBox();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThan(800);
    expect(box.height).toBeGreaterThan(500);

    // Open Story Dossier modal and inspect all 3 tabs
    await page.click('#btn-dossier');
    await expect(page.locator('#dossier-modal')).toHaveClass(/active/);
    await expect(page.locator('#dtab-acts .dossier-card')).toHaveCount(5);

    await page.click('[data-dtab="dtab-enemies"]');
    await expect(page.locator('#dtab-enemies .dossier-card')).toHaveCount(7);

    await page.click('[data-dtab="dtab-bosses"]');
    await expect(page.locator('#dtab-bosses .dossier-card')).toHaveCount(5);

    await page.click('#btn-close-dossier');
    await expect(page.locator('#dossier-modal')).not.toHaveClass(/active/);

    // Open Settings & verify new acrobatic keybinds are documented
    await page.click('#btn-tutorial');
    await expect(page.locator('#tutorial-modal')).toHaveClass(/active/);
    await page.click('[data-tab="tab-controls"]');
    await expect(page.locator('#tab-controls')).toContainText('Air-Dash');
    await expect(page.locator('#tab-controls')).toContainText('Zip-Hook');
    await page.click('#btn-close-tutorial');

    expect(errors).toEqual([]);
  });
});
