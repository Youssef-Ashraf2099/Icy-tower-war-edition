// Uniform Sprite Sheet Atlas Registry & Frame Lookup
// Pairs with scripts/clean_spritesheets.py outputs in /assets/atlases/*.json

export class SpriteAtlas {
  constructor() {
    this.atlases = {};
    this.loaded = false;
  }

  async loadAll() {
    const manifest = {
      drone: '/assets/atlases/drone_enemy.json',
      soldier: '/assets/atlases/soldier_grunt.json',
      bossGunship: '/assets/atlases/boss_gunship.json',
      heroWallAcro: '/assets/atlases/hero_wall_acro.json'
    };

    const entries = Object.entries(manifest);
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (res.ok) {
            this.atlases[key] = await res.json();
          }
        } catch (err) {
          console.warn(`[SpriteAtlas] Could not load ${key} atlas:`, err);
        }
      })
    );
    this.loaded = true;
  }

  getFrame(sheetKey, clipName, frameIndex = 0) {
    const atlas = this.atlases[sheetKey];
    if (!atlas || !atlas.clips || !atlas.clips[clipName]) return null;
    const clip = atlas.clips[clipName];
    const rowFrames = atlas.rows[clip.row];
    if (!rowFrames || rowFrames.length === 0) return null;
    const idx = Math.abs(Math.floor(frameIndex)) % rowFrames.length;
    return rowFrames[idx];
  }

  getClipLength(sheetKey, clipName) {
    const atlas = this.atlases[sheetKey];
    if (!atlas || !atlas.clips || !atlas.clips[clipName]) return 1;
    const clip = atlas.clips[clipName];
    const rowFrames = atlas.rows[clip.row];
    return rowFrames ? rowFrames.length : 1;
  }
}

export const spriteAtlas = new SpriteAtlas();
