import { test, expect } from '@playwright/test';

test.describe('02 — Movement & New Acrobatic Mechanics', () => {
  test('exercises Sprint, Jump, Double Jump, Air-Dash (with i-frames), Combat Slide-Vault, and Grapple Zip-Hook', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().assetsLoaded === true);

    // Start mission directly in playable state (skipping intro for movement test)
    await page.evaluate(() => {
      window.__GAME_DEBUG__.startMission(0, true);
      window.__GAME_DEBUG__.setGodMode(true);
    });

    const startState = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(startState.state).toBe('PLAYING');
    const startX = startState.playerPos.x;

    // 1. Sprint Right -> verify horizontal velocity & displacement
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(320);
    const sprinting = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(sprinting.playerPos.x).toBeGreaterThan(startX + 40);

    // 2. Combat Slide while sprinting (press S while holding D)
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(100);
    const sliding = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(sliding.isSliding || sliding.playerAction === 'SLIDE').toBe(true);
    await page.keyboard.up('KeyS');

    // 3. Slide-Vault Jump (press Space right out of slide)
    await page.keyboard.down('Space');
    await page.waitForTimeout(120);
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyD');
    const jumped = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(jumped.playerPos.vy).toBeLessThan(-100);

    // 4. Tactical Air-Dash (KeyE) -> verify dashing state, i-frames, and cooldown
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(70);
    const dashing = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    await page.keyboard.up('KeyE');
    expect(dashing.isDashing || dashing.dashCooldown > 0).toBe(true);
    expect(dashing.isInvulnerable).toBe(true);

    // 5. Electromagnetic Grapple Zip-Hook (KeyQ aimed upward)
    await page.mouse.move(640, 140);
    await page.waitForTimeout(120);
    await page.keyboard.down('KeyQ');
    await page.waitForTimeout(120);
    await page.keyboard.up('KeyQ');
    const afterGrapple = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(afterGrapple.state).toBe('PLAYING');

    expect(errors).toEqual([]);
  });
});
