import { ENEMY_TIERS } from '../engine/Constants.js';

export const ENEMY_ARCHETYPES = {
  TROOPER: {
    id: 'TROOPER',
    name: 'Garrison Trooper',
    sectorMin: 1,
    width: 36,
    height: 50,
    baseHp: 42,
    baseScore: 250,
    speed: 48,
    shootCooldown: 2.1,
    damage: 10,
    bulletSpeed: 420,
    aerial: false,
    deathSheet: 'soldier',
    role: 'Patrols decks and fires disciplined burst rounds.'
  },
  DRONE: {
    id: 'DRONE',
    name: 'Seeker Drone',
    sectorMin: 1,
    width: 48,
    height: 36,
    baseHp: 34,
    baseScore: 280,
    speed: 65,
    shootCooldown: 2.3,
    damage: 13,
    bulletSpeed: 390,
    aerial: true,
    deathSheet: 'drone',
    role: 'Hovers between shafts and charges a telegraphed optic laser.'
  },
  SHIELD_ENFORCER: {
    id: 'SHIELD_ENFORCER',
    name: 'Riot Shield Enforcer',
    sectorMin: 1,
    width: 42,
    height: 54,
    baseHp: 85,
    baseScore: 500,
    speed: 30,
    shootCooldown: 2.4,
    damage: 12,
    bulletSpeed: 400,
    aerial: false,
    deathSheet: 'soldier',
    role: 'Frontal plasma shield blocks rifle/shotgun rounds. Flank via Air-Dash, Stomp, or Heavy Weapons.'
  },
  JETPACK_INTERCEPTOR: {
    id: 'JETPACK_INTERCEPTOR',
    name: 'Jetpack Interceptor',
    sectorMin: 2,
    width: 44,
    height: 54,
    baseHp: 58,
    baseScore: 420,
    speed: 125,
    shootCooldown: 2.2,
    damage: 11,
    bulletSpeed: 440,
    aerial: true,
    deathSheet: 'drone',
    role: 'High-mobility aerial flanker that swoops diagonally and fires 3-round plasma spreads.'
  },
  CRYO_SNIPER: {
    id: 'CRYO_SNIPER',
    name: 'Cryo Rail-Sniper',
    sectorMin: 2,
    width: 44,
    height: 48,
    baseHp: 52,
    baseScore: 480,
    speed: 0,
    shootCooldown: 3.1,
    damage: 22,
    bulletSpeed: 980,
    aerial: false,
    deathSheet: 'soldier',
    role: 'Locks onto Commander Vortex with a sweeping cyan-to-red laser before firing a supersonic rail slug.'
  },
  KAMIKAZE_DRONE: {
    id: 'KAMIKAZE_DRONE',
    name: 'Demolition Kamikaze',
    sectorMin: 3,
    width: 44,
    height: 44,
    baseHp: 32,
    baseScore: 380,
    speed: 230,
    shootCooldown: 99,
    damage: 28,
    bulletSpeed: 0,
    aerial: true,
    deathSheet: 'drone',
    role: 'Volatile dive-bomber orb. Shoot mid-air to chain-detonate nearby hostiles!'
  },
  MECH_GOLIATH: {
    id: 'MECH_GOLIATH',
    name: 'Plasma Mech-Goliath',
    sectorMin: 4,
    width: 58,
    height: 64,
    baseHp: 145,
    baseScore: 850,
    speed: 24,
    shootCooldown: 2.0,
    damage: 18,
    bulletSpeed: 460,
    aerial: false,
    deathSheet: 'drone',
    role: 'Armored citadel walker launching alternating dual plasma volleys. Huge bounty on kill.'
  }
};

export function rollTierForFloor(floor) {
  const sector = Math.min(5, Math.floor(floor / 50) + 1);
  const r = Math.random();
  if (sector === 1) return floor >= 28 && r < 0.25 ? 2 : 1;
  if (sector === 2) return r < 0.35 ? 1 : (r < 0.85 ? 2 : 3);
  if (sector === 3) return r < 0.20 ? 2 : (r < 0.82 ? 3 : 4);
  if (sector === 4) return r < 0.55 ? 3 : 4;
  return r < 0.30 ? 3 : 4;
}

export function pickEnemyTypeForPlatform(platform) {
  const floor = platform.floor;
  const sector = Math.min(5, Math.floor(floor / 50) + 1);
  const r = Math.random();

  if (sector === 1) {
    if (floor <= 5) return r < 0.55 ? 'TROOPER' : 'DRONE';
    if (r < 0.38) return 'TROOPER';
    if (r < 0.72) return 'DRONE';
    return 'SHIELD_ENFORCER';
  }
  if (sector === 2) {
    if (r < 0.22) return 'TROOPER';
    if (r < 0.40) return 'DRONE';
    if (r < 0.56) return 'SHIELD_ENFORCER';
    if (r < 0.78) return 'JETPACK_INTERCEPTOR';
    return 'CRYO_SNIPER';
  }
  if (sector === 3) {
    if (r < 0.14) return 'TROOPER';
    if (r < 0.28) return 'SHIELD_ENFORCER';
    if (r < 0.50) return 'JETPACK_INTERCEPTOR';
    if (r < 0.72) return 'CRYO_SNIPER';
    return 'KAMIKAZE_DRONE';
  }
  // Sector 4 & 5: full elite roster including Plasma Mech-Goliath!
  if (r < 0.14) return 'SHIELD_ENFORCER';
  if (r < 0.34) return 'JETPACK_INTERCEPTOR';
  if (r < 0.54) return 'CRYO_SNIPER';
  if (r < 0.74) return 'KAMIKAZE_DRONE';
  return 'MECH_GOLIATH';
}

export function createEnemyInstance(typeKey, tier, x, y, platform = null) {
  const bp = ENEMY_ARCHETYPES[typeKey] || ENEMY_ARCHETYPES.TROOPER;
  const t = ENEMY_TIERS[tier] || ENEMY_TIERS[1];
  const maxHp = Math.round(bp.baseHp * t.hpMult);

  return {
    type: bp.id,
    name: bp.name,
    tier: t.tier,
    tierColor: t.color,
    x,
    y,
    baseY: y,
    width: bp.width,
    height: bp.height,
    hp: maxHp,
    maxHp,
    overshield: t.hasShield ? Math.round(maxHp * 0.45) : 0,
    maxOvershield: t.hasShield ? Math.round(maxHp * 0.45) : 0,
    overshieldRegenDelay: 0,
    vx: bp.speed * (Math.random() > 0.5 ? 1 : -1),
    vy: 0,
    platform,
    shootCooldown: bp.shootCooldown * t.fireMult * (0.65 + Math.random() * 0.5),
    baseShootCooldown: bp.shootCooldown * t.fireMult,
    damage: Math.round(bp.damage * t.dmgMult),
    bulletSpeed: bp.bulletSpeed,
    scoreValue: Math.round(bp.baseScore * t.scoreMult),
    deathSheet: bp.deathSheet,
    facing: 1,
    aimAngle: 0,
    hoverTimer: Math.random() * Math.PI * 2,
    animSeed: Math.random() * 10,
    aiState: 'PATROL',
    hitFlash: 0,
    shootFlash: 0,
    shieldFlash: 0,
    isAiming: false,
    isLocking: false,
    lockTimer: 0,
    isDiving: false,
    spinAngle: 0
  };
}
