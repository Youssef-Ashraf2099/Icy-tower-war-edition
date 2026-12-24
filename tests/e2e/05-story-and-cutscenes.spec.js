import { test, expect } from '@playwright/test';

test.describe('05 — Immersive Story, Cutscene Controls & Live Radio Comms', () => {
  test('invokes Campaign Intro cutscene, advances beats via Space, skips via Escape, and fires non-blocking Radio Comms', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().assetsLoaded === true);

    // Clear intro flag so clicking PLAY launches the Campaign Intro cutscene!
    await page.evaluate(() => {
      localStorage.removeItem('wartower_intro_seen');
      window.game.cutscenes.introSeen = false;
    });

    await page.click('#btn-start');
    await expect(page.locator('#cutscene-overlay')).toHaveClass(/active/);

    const beat0 = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(beat0.state).toBe('CUTSCENE');
    expect(beat0.activeCutscene).toBe('INTRO');
    expect(beat0.cutsceneBeat).toBe(0);

    // Press Space twice: first completes typewriter, second advances to beat 1
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    const beat1 = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(beat1.cutsceneBeat).toBe(1);

    // Press Escape to skip cleanly into PLAYING state
    await page.keyboard.press('Escape');
    await expect(page.locator('#cutscene-overlay')).toHaveClass(/hidden/);
    const playing = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(playing.state).toBe('PLAYING');

    // Trigger Boss Arrival Cutscene (live canvas mode with dramatic splash title card!)
    await page.evaluate(() => {
      window.__GAME_DEBUG__.setGodMode(true);
      window.__GAME_DEBUG__.spawnBoss(1, true);
    });
    await expect(page.locator('#cutscene-boss-splash')).not.toHaveClass(/hidden/);
    await expect(page.locator('#splash-boss-name')).toHaveText('VALKYRIE-9');
    await page.click('#btn-cutscene-skip');
    await expect(page.locator('#cutscene-overlay')).toHaveClass(/hidden/);

    // Verify non-blocking Live Radio Comms Toast fires at milestone floor
    await page.evaluate(() => {
      window.__GAME_DEBUG__.triggerRadioComm(5);
      window.__GAME_DEBUG__.stepFrames(5);
    });
    await expect(page.locator('#radio-comms-toast')).toHaveClass(/active/);
    await expect(page.locator('#radio-speaker-name')).toContainText('VANCE');

    expect(errors).toEqual([]);
  });
});
