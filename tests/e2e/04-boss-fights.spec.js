import { test, expect } from '@playwright/test';

const BOSS_SECTORS = [
  { sector: 1, id: 'VALKYRIE_9', maxPhases: 2, expectedVictory: 'BOSS_VICTORY_1' },
  { sector: 2, id: 'TITAN_CORE', maxPhases: 2, expectedVictory: 'BOSS_VICTORY_2' },
  { sector: 3, id: 'STRATOS_X', maxPhases: 2, expectedVictory: 'BOSS_VICTORY_3' },
  { sector: 4, id: 'EXOSPHERE_1', maxPhases: 2, expectedVictory: 'BOSS_VICTORY_4' },
  { sector: 5, id: 'AETHELRED_PRIME', maxPhases: 3, expectedVictory: 'CAMPAIGN_FINALE' }
];

test.describe('04 — 5 Multi-Phase Sector Boss Fights', () => {
  test('spawns all 5 unique bosses, verifies Phase transitions, shield nodes, HUD display, and victory cutscenes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().assetsLoaded === true);

    await page.evaluate(() => {
      window.__GAME_DEBUG__.startMission(0, true);
      window.__GAME_DEBUG__.setGodMode(true);
    });

    for (const cfg of BOSS_SECTORS) {
      await page.evaluate((s) => {
        window.__GAME_DEBUG__.spawnBoss(s, false);
        window.__GAME_DEBUG__.stepFrames(120); // Let boss enter attack telegraph/method
      }, cfg.sector);

      const active = await page.evaluate(() => window.__GAME_DEBUG__.getState());
      expect(active.boss).not.toBeNull();
      expect(active.boss.id).toBe(cfg.id);
      expect(active.boss.phase).toBe(1);

      // Verify Boss HUD is visible with Boss Name
      await expect(page.locator('#boss-hud')).not.toHaveClass(/hidden/);
      await expect(page.locator('#boss-name')).toContainText(cfg.id.replace('_', '-').split('-')[0]);

      // Sectors 4 & 5 start with orbiting Shield Nodes
      if (cfg.sector >= 4) {
        expect(active.boss.shieldNodes).toBeGreaterThan(0);
      }

      // Trigger Phase 2 transition (>50% damage)
      const halfDmg = Math.ceil(active.boss.maxHp * 0.55);
      await page.evaluate((d) => {
        window.__GAME_DEBUG__.damageBoss(d);
        window.__GAME_DEBUG__.stepFrames(10);
      }, halfDmg);

      const phase2 = await page.evaluate(() => window.__GAME_DEBUG__.getState());
      expect(phase2.boss.phase).toBeGreaterThanOrEqual(2);

      // Finish boss -> verify Victory Cutscene invokes cleanly!
      await page.evaluate(() => {
        window.__GAME_DEBUG__.damageBoss(5000);
      });

      const afterKill = await page.evaluate(() => window.__GAME_DEBUG__.getState());
      expect(afterKill.boss).toBeNull();
      expect(afterKill.state).toBe('CUTSCENE');
      expect(afterKill.activeCutscene).toBe(cfg.expectedVictory);

      // Skip cutscene cleanly via Escape to return to PLAYING
      await page.keyboard.press('Escape');
      const resumed = await page.evaluate(() => window.__GAME_DEBUG__.getState());
      expect(resumed.state).toBe('PLAYING');
    }

    expect(errors).toEqual([]);
  });
});
