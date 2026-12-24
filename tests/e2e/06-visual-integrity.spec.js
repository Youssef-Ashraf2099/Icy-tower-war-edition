import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SHOT_DIR = path.resolve('test-results/visual-verification');

test.describe('06 — Visual Verification & Canvas Rendering Integrity', () => {
  test('captures non-blank screenshots of Main Menu, Intro Cutscene, Expanded Enemies, and Boss Encounters', async ({ page }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/');
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().assetsLoaded === true);

    // 1. Main Menu screenshot
    await page.screenshot({ path: path.join(SHOT_DIR, '01-main-menu.png') });

    // 2. Campaign Intro Cutscene screenshot
    await page.evaluate(() => window.__GAME_DEBUG__.triggerCutscene('INTRO'));
    await page.keyboard.press('Space'); // Instant full typewriter text
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SHOT_DIR, '02-intro-cutscene.png') });
    await page.keyboard.press('Escape');

    // 3. Gameplay + Expanded Enemies + Radio Comms + Clean Sprites screenshot
    await page.evaluate(() => {
      window.__GAME_DEBUG__.startMission(0, true);
      window.__GAME_DEBUG__.setGodMode(true);
      window.__GAME_DEBUG__.clearEnemies();
      window.__GAME_DEBUG__.spawnEnemy('TROOPER', 1, -220, -90);
      window.__GAME_DEBUG__.spawnEnemy('SHIELD_ENFORCER', 2, -120, -90);
      window.__GAME_DEBUG__.spawnEnemy('DRONE', 2, 0, -190);
      window.__GAME_DEBUG__.spawnEnemy('JETPACK_INTERCEPTOR', 3, 130, -180);
      window.__GAME_DEBUG__.spawnEnemy('CRYO_SNIPER', 3, 210, -90);
      window.__GAME_DEBUG__.spawnEnemy('MECH_GOLIATH', 4, -290, -210);
      window.__GAME_DEBUG__.triggerRadioComm(5);
      window.__GAME_DEBUG__.stepFrames(15);
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOT_DIR, '03-gameplay-enemies-tiers.png') });

    // 4. Multi-Phase Boss Fight screenshot (TITAN-CORE FL-100 + Sweeping Beam + Boss HUD)
    await page.evaluate(() => {
      window.__GAME_DEBUG__.clearEnemies();
      window.__GAME_DEBUG__.spawnBoss(2, false);
      window.__GAME_DEBUG__.stepFrames(110);
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SHOT_DIR, '04-boss-titan-core.png') });

    // Verify canvas actually painted non-black pixels
    const hasNonBlackPixels = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const ctx = c.getContext('2d');
      const data = ctx.getImageData(0, 0, Math.min(c.width, 400), Math.min(c.height, 400)).data;
      let bright = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i] + data[i + 1] + data[i + 2] > 60) bright++;
      }
      return bright > 200;
    });
    expect(hasNonBlackPixels).toBe(true);

    expect(errors).toEqual([]);
  });
});
