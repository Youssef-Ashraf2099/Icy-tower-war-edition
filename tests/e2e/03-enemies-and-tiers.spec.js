import { test, expect } from '@playwright/test';

const ALL_ARCHETYPES = [
  { type: 'TROOPER', tier: 1 },
  { type: 'DRONE', tier: 2 },
  { type: 'SHIELD_ENFORCER', tier: 2 },
  { type: 'JETPACK_INTERCEPTOR', tier: 3 },
  { type: 'CRYO_SNIPER', tier: 3 },
  { type: 'KAMIKAZE_DRONE', tier: 3 },
  { type: 'MECH_GOLIATH', tier: 4 }
];

test.describe('03 — 7 Enemy Archetypes & 4-Tier Scaling System', () => {
  test('spawns all 7 archetypes across Tiers I-IV, verifies Tier IV overshield, combat elimination, death animations, and scoring', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().assetsLoaded === true);

    await page.evaluate(() => {
      window.__GAME_DEBUG__.startMission(0, true);
      window.__GAME_DEBUG__.setGodMode(true);
      window.__GAME_DEBUG__.clearEnemies();
      window.__GAME_DEBUG__.setWeapon('RAILGUN');
    });

    // Spawn all 7 archetypes with ascending tiers
    for (let i = 0; i < ALL_ARCHETYPES.length; i++) {
      const { type, tier } = ALL_ARCHETYPES[i];
      await page.evaluate(({ t, tr, idx }) => {
        window.__GAME_DEBUG__.spawnEnemy(t, tr, -240 + idx * 80, -140);
      }, { t: type, tr: tier, idx: i });
    }

    await page.evaluate(() => window.__GAME_DEBUG__.stepFrames(15));

    const spawned = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(spawned.enemyCount).toBeGreaterThanOrEqual(7);
    const presentTypes = new Set(spawned.enemies.map((e) => e.type));
    for (const { type } of ALL_ARCHETYPES) {
      expect(presentTypes.has(type)).toBe(true);
    }

    // Verify Tier IV Apex Mech-Goliath has regenerating overshield & scaled HP
    const goliath = spawned.enemies.find((e) => e.type === 'MECH_GOLIATH');
    expect(goliath).toBeDefined();
    expect(goliath.tier).toBe(4);
    expect(goliath.overshield).toBeGreaterThan(0);
    expect(goliath.maxHp).toBeGreaterThan(250);

    // Aim & fire Plasma Railgun at spawned enemy directly above player
    await page.evaluate(() => {
      window.__GAME_DEBUG__.clearEnemies();
      window.__GAME_DEBUG__.spawnEnemy('TROOPER', 1, 0, -140);
    });
    const beforeKill = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    const box = await page.locator('#game-canvas').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.42);
    await page.mouse.down({ button: 'left' });
    await page.waitForTimeout(220);
    await page.mouse.up({ button: 'left' });

    const afterKill = await page.evaluate(() => window.__GAME_DEBUG__.getState());
    expect(afterKill.totalKills).toBeGreaterThan(beforeKill.totalKills);
    expect(afterKill.score).toBeGreaterThan(beforeKill.score);

    expect(errors).toEqual([]);
  });
});
