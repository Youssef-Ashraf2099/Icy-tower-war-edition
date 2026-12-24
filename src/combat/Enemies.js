import { sounds } from '../audio/SoundEffects.js';
import { sprites } from '../assets/SpriteManager.js';
import { BossController } from './Bosses.js';
import {
  ENEMY_ARCHETYPES,
  createEnemyInstance,
  pickEnemyTypeForPlatform,
  rollTierForFloor
} from './EnemyTypes.js';

export class EnemyManager {
  constructor() {
    this.enemies = [];
    this.enemyBullets = [];
    this.dyingEffects = [];
    this.bossController = new BossController();
    this.totalKills = 0;
  }

  get boss() {
    return this.bossController.boss;
  }

  set boss(val) {
    this.bossController.boss = val;
  }

  reset() {
    this.enemies = [];
    this.enemyBullets = [];
    this.dyingEffects = [];
    this.bossController.reset();
    this.totalKills = 0;
  }

  spawnForPlatform(platform) {
    if (platform.floor < 2 || platform.type === 'CHECKPOINT' || platform.type === 'HAZARD') return;

    const spawnChance = Math.min(0.76, 0.56 + platform.floor * 0.0012);
    if (Math.random() > spawnChance) return;

    const typeKey = pickEnemyTypeForPlatform(platform);
    const tier = rollTierForFloor(platform.floor);
    const bp = ENEMY_ARCHETYPES[typeKey];
    const screenW = window.innerWidth || 1024;

    let x = platform.x + platform.width / 2 - bp.width / 2;
    let y = platform.y - bp.height;

    if (bp.aerial) {
      x = Math.max(64, Math.min(screenW - 110, platform.x + (Math.random() * 180 - 90)));
      y = platform.y - 105 - Math.random() * 45;
    }

    const enemy = createEnemyInstance(typeKey, tier, x, y, bp.aerial ? null : platform);
    this.enemies.push(enemy);
  }

  spawnEnemyDirect(typeKey, tier = 1, x = 400, y = 400, platform = null) {
    const enemy = createEnemyInstance(typeKey, tier, x, y, platform);
    this.enemies.push(enemy);
    return enemy;
  }

  spawnCheckpointBoss(floor, cameraY, screenW = window.innerWidth || 1024) {
    return this.bossController.spawnBossForFloor(floor, cameraY, screenW);
  }

  checkBossSpawn() {
    return;
  }

  addDeathEffect(enemy) {
    this.dyingEffects.push({
      x: enemy.x,
      y: enemy.y,
      width: enemy.width,
      height: enemy.height,
      facing: enemy.facing || 1,
      sheet: enemy.deathSheet || 'drone',
      life: 0.48,
      maxLife: 0.48
    });
  }

  damageEnemy(enemy, amount) {
    enemy.hitFlash = 0.14;
    enemy.overshieldRegenDelay = 3.2;
    let remaining = amount;
    if (enemy.overshield > 0) {
      const absorbed = Math.min(enemy.overshield, remaining);
      enemy.overshield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      enemy.hp -= remaining;
    }
    return enemy.hp <= 0;
  }

  update(dt, player, particleSystem, cameraY, screenW = window.innerWidth || 1024) {
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;

    // 1. Update Active Multi-Phase Boss
    this.bossController.update(dt, player, particleSystem, cameraY, screenW, this);

    // 2. Update Dying Corpse / Explosion Animations
    for (let i = this.dyingEffects.length - 1; i >= 0; i--) {
      this.dyingEffects[i].life -= dt;
      if (this.dyingEffects[i].life <= 0) {
        this.dyingEffects.splice(i, 1);
      }
    }

    // 3. Update All 7 Enemy Archetypes
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.y > cameraY + 1450) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.shootFlash > 0) e.shootFlash = Math.max(0, e.shootFlash - dt);
      if (e.shieldFlash > 0) e.shieldFlash = Math.max(0, e.shieldFlash - dt);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      // Tier IV Apex regenerating overshield
      if (e.maxOvershield > 0) {
        if (e.overshieldRegenDelay > 0) {
          e.overshieldRegenDelay -= dt;
        } else if (e.overshield < e.maxOvershield) {
          e.overshield = Math.min(e.maxOvershield, e.overshield + 14 * dt);
        }
      }

      const ecx = e.x + e.width / 2;
      const ecy = e.y + e.height / 2;
      const dx = px - ecx;
      const dy = py - ecy;
      const dist = Math.hypot(dx, dy);
      e.aimAngle = Math.atan2(dy, dx);
      e.playerDist = dist;

      // Ground Patrol AI (TROOPER, SHIELD_ENFORCER, MECH_GOLIATH)
      if (e.type === 'TROOPER' || e.type === 'SHIELD_ENFORCER' || e.type === 'MECH_GOLIATH') {
        if (e.platform) {
          if (e.x <= e.platform.x + 6) {
            e.x = e.platform.x + 6;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.width >= e.platform.x + e.platform.width - 6) {
            e.x = e.platform.x + e.platform.width - 6 - e.width;
            e.vx = -Math.abs(e.vx);
          }
          e.x += e.vx * dt;
        }

        const inRange = dist < 520 && Math.abs(dy) < 300;
        if (inRange) {
          e.facing = dx >= 0 ? 1 : -1;
          e.isAiming = true;
          e.aiState = 'ATTACK';
        } else {
          e.isAiming = false;
          e.aiState = 'PATROL';
          e.facing = e.vx >= 0 ? 1 : -1;
        }

        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && inRange) {
          e.shootCooldown = e.baseShootCooldown * (0.85 + Math.random() * 0.35);
          e.shootFlash = 0.24;
          sounds.playShoot(e.type === 'MECH_GOLIATH' ? 'RPG' : 'RIFLE');

          const muzzleX = ecx + Math.cos(e.aimAngle) * 22;
          const muzzleY = ecy - 4 + Math.sin(e.aimAngle) * 22;

          if (e.type === 'MECH_GOLIATH') {
            // Dual heavy plasma cannon volley (3-way at T4)
            const offsets = e.tier >= 4 ? [-0.14, 0, 0.14] : [-0.08, 0.08];
            for (const off of offsets) {
              const a = e.aimAngle + off;
              this.enemyBullets.push({
                x: muzzleX,
                y: muzzleY - 8,
                vx: Math.cos(a) * e.bulletSpeed,
                vy: Math.sin(a) * e.bulletSpeed,
                radius: 6,
                damage: e.damage,
                color: '#ff6600'
              });
            }
          } else {
            // Trooper / Shield Enforcer: Tier II+ fires 2-round spread, Tier III+ fires 3-round burst
            const shots = e.type === 'TROOPER' && e.tier >= 3 ? [-0.07, 0, 0.07] : (e.tier >= 2 ? [-0.05, 0.05] : [0]);
            for (const off of shots) {
              const a = e.aimAngle + off;
              this.enemyBullets.push({
                x: muzzleX,
                y: muzzleY,
                vx: Math.cos(a) * e.bulletSpeed,
                vy: Math.sin(a) * e.bulletSpeed,
                radius: 4.2,
                damage: e.damage,
                color: '#ff3344'
              });
            }
          }
          particleSystem.addSparks(muzzleX, muzzleY, 7, '#ff4455');
          particleSystem.addShellCasing(ecx, ecy, e.aimAngle);
        }
      } else if (e.type === 'DRONE') {
        e.hoverTimer += dt * 3;
        e.y = e.baseY + Math.sin(e.hoverTimer) * 20;

        const driftVx = Math.max(-120, Math.min(120, (px - ecx) * 0.45));
        e.x = Math.max(54, Math.min(screenW - 54 - e.width, e.x + driftVx * dt));
        e.vx = driftVx;
        e.facing = dx >= 0 ? 1 : -1;
        e.bankAngle = Math.max(-0.25, Math.min(0.25, driftVx * 0.003));
        if (e.recoilAngle) e.recoilAngle += (0 - e.recoilAngle) * 8 * dt;

        e.shootCooldown -= dt;
        e.aiState = (e.shootCooldown < 0.7 && dist < 540) ? 'TELEGRAPH' : 'PATROL';
        if (e.shootCooldown <= 0 && dist < 540 && Math.abs(dy) < 380) {
          e.shootCooldown = e.baseShootCooldown * (0.85 + Math.random() * 0.35);
          e.shootFlash = 0.26;
          e.recoilAngle = -e.facing * 0.18;
          sounds.playShoot('RIFLE');

          const count = e.tier >= 3 ? [-0.08, 0.08] : [0];
          for (const off of count) {
            const a = e.aimAngle + off;
            this.enemyBullets.push({
              x: ecx + Math.cos(a) * 18,
              y: ecy + 6 + Math.sin(a) * 18,
              vx: Math.cos(a) * e.bulletSpeed,
              vy: Math.sin(a) * e.bulletSpeed,
              radius: 4.8,
              damage: e.damage,
              color: '#ff2a4b'
            });
          }
          particleSystem.addSparks(ecx, ecy + 6, 6, '#00f0ff');
        }
      } else if (e.type === 'JETPACK_INTERCEPTOR') {
        // Swooping diagonal aerial hunter
        e.hoverTimer += dt * 2.4;
        const targetX = px + Math.sin(e.hoverTimer) * 190;
        const targetY = Math.min(e.baseY + 40, py - 110 + Math.cos(e.hoverTimer * 1.3) * 55);
        const ax = Math.max(-180, Math.min(180, (targetX - ecx) * 1.4));
        const ay = Math.max(-140, Math.min(140, (targetY - ecy) * 1.3));
        e.vx += (ax - e.vx) * 3.5 * dt;
        e.vy += (ay - e.vy) * 3.5 * dt;
        e.x = Math.max(54, Math.min(screenW - 54 - e.width, e.x + e.vx * dt));
        e.y += e.vy * dt;
        e.facing = dx >= 0 ? 1 : -1;

        if (Math.random() < 0.35) {
          particleSystem.addSparks(ecx - e.facing * 12, ecy + 14, 1, '#00f0ff');
        }

        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && dist < 560) {
          e.shootCooldown = e.baseShootCooldown * (0.85 + Math.random() * 0.3);
          e.shootFlash = 0.22;
          sounds.playShoot('SHOTGUN');
          for (const off of [-0.18, 0, 0.18]) {
            const a = e.aimAngle + off;
            this.enemyBullets.push({
              x: ecx + Math.cos(a) * 18,
              y: ecy + Math.sin(a) * 18,
              vx: Math.cos(a) * e.bulletSpeed,
              vy: Math.sin(a) * e.bulletSpeed,
              radius: 4.2,
              damage: e.damage,
              color: '#38bdf8'
            });
          }
        }
      } else if (e.type === 'CRYO_SNIPER') {
        // Stationary deck sniper with visible sweeping lock-on laser
        e.facing = dx >= 0 ? 1 : -1;
        const inRange = dist < 700 && Math.abs(dy) < 420;
        if (inRange) {
          if (!e.isLocking) {
            e.shootCooldown -= dt;
            if (e.shootCooldown <= 0) {
              e.isLocking = true;
              e.lockTimer = 1.15;
              e.aiState = 'TELEGRAPH';
            }
          } else {
            e.lockTimer -= dt;
            if (e.lockTimer <= 0) {
              e.isLocking = false;
              e.shootCooldown = e.baseShootCooldown;
              e.shootFlash = 0.25;
              e.aiState = 'ATTACK';
              sounds.playShoot('RAILGUN');
              this.enemyBullets.push({
                x: ecx + Math.cos(e.aimAngle) * 24,
                y: ecy - 4 + Math.sin(e.aimAngle) * 24,
                vx: Math.cos(e.aimAngle) * e.bulletSpeed,
                vy: Math.sin(e.aimAngle) * e.bulletSpeed,
                radius: 5.5,
                damage: e.damage,
                color: '#00f0ff',
                isSniper: true
              });
              particleSystem.addSparks(ecx + Math.cos(e.aimAngle) * 24, ecy - 4, 10, '#00f0ff');
            }
          }
        } else {
          e.isLocking = false;
        }
      } else if (e.type === 'KAMIKAZE_DRONE') {
        // Spins and dives aggressively once player enters 440px radius
        e.spinAngle += dt * (e.isDiving ? 9 : 2.5);
        if (!e.isDiving) {
          e.hoverTimer += dt * 3;
          e.y = e.baseY + Math.sin(e.hoverTimer) * 14;
          if (dist < 440 && Math.abs(dy) < 320) {
            e.isDiving = true;
            e.aiState = 'DIVE';
            sounds.playBossTelegraph();
            particleSystem.addFloatingText(ecx, e.y - 16, '⚠ DIVE!', '#ff6600', 14);
          }
        } else {
          const diveSpeed = 240 + (e.tier * 22);
          e.vx = (dx / (dist || 1)) * diveSpeed;
          e.vy = (dy / (dist || 1)) * diveSpeed;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.facing = dx >= 0 ? 1 : -1;

          // Contact detonation against player
          if (dist < 38) {
            sounds.playExplosion(true);
            particleSystem.addExplosion(ecx, ecy, true);
            player.takeDamage(e.damage, particleSystem);
            this.addDeathEffect(e);
            this.enemies.splice(i, 1);
            continue;
          }
        }
      }
    }

    // 4. Update Enemy Bullets (including shootable Homing Boss Missiles!)
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (b.homing) {
        const toAngle = Math.atan2(py - b.y, px - b.x);
        const speed = Math.hypot(b.vx, b.vy) || 260;
        const curAngle = Math.atan2(b.vy, b.vx);
        let diff = toAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextAngle = curAngle + Math.max(-1.6 * dt, Math.min(1.6 * dt, diff));
        b.vx = Math.cos(nextAngle) * speed;
        b.vy = Math.sin(nextAngle) * speed;
        b.life = (b.life || 4.5) - dt;
        if (b.life <= 0) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
      }
      if (b.gravity) {
        b.vy += b.gravity * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y > cameraY + 1100 || b.y < cameraY - 220 || b.x < -40 || b.x > screenW + 40) {
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  // Trigger Kamikaze chain blast when shot mid-air!
  triggerKamikazeChainBlast(centerX, centerY, particleSystem) {
    const radius = 145;
    sounds.playExplosion(true);
    particleSystem.addExplosion(centerX, centerY, true);
    particleSystem.addFloatingText(centerX, centerY - 24, 'CHAIN BLAST!', '#ffaa00', 20);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const other = this.enemies[i];
      const d = Math.hypot(other.x + other.width / 2 - centerX, other.y + other.height / 2 - centerY);
      if (d < radius) {
        this.damageEnemy(other, 65);
        particleSystem.addSparks(other.x + other.width / 2, other.y + other.height / 2, 10, '#ff6600');
      }
    }
  }

  render(ctx, cameraY) {
    ctx.save();

    // 1. Render Active Boss + Telegraphs + Shield Nodes + Beams
    this.bossController.render(ctx, cameraY);

    // 2. Render Dying Corpse / Explosion Effects
    for (const fx of this.dyingEffects) {
      sprites.drawDyingEffect(ctx, fx, fx.y - cameraY);
    }

    // 3. Render Enemies
    for (const e of this.enemies) {
      const screenY = e.y - cameraY;
      if (screenY < -140 || screenY > window.innerHeight + 140) continue;

      if (e.type === 'DRONE') {
        sprites.drawDrone(ctx, e, screenY);
      } else if (e.type === 'TROOPER' || e.type === 'SHIELD_ENFORCER') {
        sprites.drawSoldier(ctx, e, screenY);
      } else {
        sprites.drawExpandedEnemy(ctx, e, screenY);
      }

      // Mini Health & Overshield Bar
      if (e.hp < e.maxHp || e.overshield > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(e.x, screenY - 10, e.width, 5);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(e.x, screenY - 10, e.width * Math.max(0, e.hp / e.maxHp), 5);
        if (e.overshield > 0) {
          ctx.fillStyle = '#ff2a85';
          ctx.fillRect(e.x, screenY - 14, e.width * Math.max(0, e.overshield / e.maxOvershield), 3);
        }
      }
    }

    // 4. Render Enemy Projectiles
    for (const b of this.enemyBullets) {
      const screenY = b.y - cameraY;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = b.homing ? 16 : 10;

      if (b.isSniper) {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(b.x, screenY);
        ctx.lineTo(b.x - b.vx * 0.04, screenY - b.vy * 0.04);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(b.x, screenY, b.radius, 0, Math.PI * 2);
      ctx.fill();

      if (b.homing) {
        // Highlight shootable homing missile ring
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, screenY, b.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
