import { assets } from './AssetLoader.js';
import { spriteAtlas } from './SpriteAtlas.js';
import { ENEMY_TIERS } from '../engine/Constants.js';

export class SpriteManager {
  constructor() {
    this.ready = false;
  }

  init() {
    this.heroImg = assets.getImage('hero');
    this.heroModularImg = assets.getImage('heroModular');
    this.heroWallAcroImg = assets.getImage('heroWallAcro');
    this.heroAcrobaticsImg = assets.getImage('heroAcrobatics');
    this.weaponsHdImg = assets.getImage('weaponsHd');
    this.combatUiImg = assets.getImage('combatUi');
    this.platformsImg = assets.getImage('platforms');
    this.droneImg = assets.getImage('drone');
    this.soldierImg = assets.getImage('soldier');
    this.weaponsImg = assets.getImage('weapons');
    this.crateGreenImg = assets.getImage('crateGreen');
    this.crateGoldImg = assets.getImage('crateGold');
    this.crateRedImg = assets.getImage('crateRed');
    this.uiBadgesImg = assets.getImage('uiBadges');
    this.bossImg = assets.getImage('bossGunship');
    this.bossesExpandedImg = assets.getImage('bossesExpanded');
    this.enemiesExpandedImg = assets.getImage('enemiesExpanded');
    this.bgImg = assets.getImage('background');
    this.wallColumnImg = assets.getImage('wallColumn');
    this.pickupShotgunImg = assets.getImage('pickupShotgun');
    this.pickupRpgImg = assets.getImage('pickupRpg');
    this.pickupRailgunImg = assets.getImage('pickupRailgun');
    this.pickupRifleImg = assets.getImage('pickupRifle');
    this.crateAmmoImg = assets.getImage('crateAmmo');
    this.ready = true;
  }

  // Draw 3-piece modular platform using cleaned transparent high-res tileset
  drawPlatform(ctx, type, x, y, width, height, isHazardDestroyed = false) {
    if (!this.platformsImg) {
      ctx.fillStyle = type === 'ICE' ? '#38bdf8' : type === 'BOUNCE' ? '#10b981' : type === 'HAZARD' ? '#ef4444' : '#475569';
      ctx.fillRect(x, y, width, height);
      return;
    }

    let sy = 60;
    let sh = 140;
    if (type === 'ICE') { sy = 264; sh = 135; }
    else if (type === 'CRUMBLING') { sy = 466; sh = 108; }
    else if (type === 'BOUNCE') { sy = 656; sh = 128; }
    else if (type === 'HAZARD') { sy = 864; sh = 115; }

    const capW = 24;
    const centerW = Math.max(10, width - capW * 2);

    ctx.save();
    if (isHazardDestroyed) {
      ctx.filter = 'grayscale(100%) brightness(80%)';
      ctx.globalAlpha = 0.85;
    }

    // Left cap
    ctx.drawImage(this.platformsImg, 36, sy, 168, sh, x, y - 4, capW, height + 8);
    // Center tiled stretch
    ctx.drawImage(this.platformsImg, 246, sy, 512, sh, x + capW, y - 4, centerW, height + 8);
    // Right cap
    ctx.drawImage(this.platformsImg, 796, sy, 168, sh, x + width - capW, y - 4, capW, height + 8);

    ctx.restore();
  }

  // Draw specific equipped weapon model with aim angle, recoil kick, and muzzle flash
  drawEquippedWeapon(ctx, weaponType, isFacingLeft, isShooting = false, recoil = 0) {
    if (!this.weaponsHdImg) return;

    let sx = 189, sy = 38, sw = 635, sh = 218;
    let targetW = 38, targetH = 14;
    let barrelTipX = 22, barrelTipY = 0;

    switch (weaponType) {
      case 'SHOTGUN':
        sx = 261; sy = 256; sw = 574; sh = 256;
        targetW = 36; targetH = 16;
        barrelTipX = 20; barrelTipY = -1;
        break;
      case 'RPG':
        sx = 105; sy = 512; sw = 813; sh = 256;
        targetW = 46; targetH = 15;
        barrelTipX = 26; barrelTipY = -2;
        break;
      case 'RAILGUN':
        sx = 136; sy = 768; sw = 753; sh = 225;
        targetW = 44; targetH = 14;
        barrelTipX = 24; barrelTipY = 0;
        break;
      case 'RIFLE':
      default:
        sx = 189; sy = 38; sw = 635; sh = 218;
        targetW = 38; targetH = 14;
        barrelTipX = 22; barrelTipY = 0;
        break;
    }

    ctx.save();
    ctx.translate(-recoil * 6, 0);

    ctx.drawImage(
      this.weaponsHdImg,
      sx, sy, sw, sh,
      -8, -targetH / 2,
      targetW, targetH
    );

    if (isShooting) {
      const flashColor = weaponType === 'RAILGUN' ? '#00f0ff' : weaponType === 'RPG' ? '#ffaa00' : '#ffff44';
      ctx.fillStyle = flashColor;
      ctx.shadowColor = flashColor;
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.ellipse(barrelTipX, barrelTipY, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(barrelTipX - 2, barrelTipY);
      ctx.lineTo(barrelTipX + 10, barrelTipY);
      ctx.stroke();

      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  // Draw Hero Commando with Full Acrobatics (Air-Dash, Combat Slide, Corkscrew, Grapple, Wall-Slide/Kick, Flip, Stomp)
  drawHero(ctx, info) {
    const {
      action = 'IDLE',
      isFacingLeft = false,
      flipProgress = 0,
      aimAngle = 0,
      weaponType = 'RIFLE',
      isShooting = false,
      recoil = 0,
      wallKickFacing = 1,
      runAnimTimer = 0,
      dashDirX = 1,
      dashDirY = 0,
      isInvulnerable = false,
      corkscrewProgress = 0
    } = info;

    if (!this.heroModularImg && !this.heroImg) {
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(-18, -27, 36, 54);
      return;
    }

    // Subtle holographic cyan shimmer during Air-Dash invulnerability frames
    if (isInvulnerable) {
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 22;
    }

    // 1. Tactical Air-Dash / Supersonic Blink Roll (cleaned hero_wall_acro row 2 frames 0-1)
    if (action === 'AIR_DASH' && this.heroWallAcroImg) {
      const f = spriteAtlas.getFrame('heroWallAcro', 'dashSlide', Math.floor(Date.now() / 55) % 2)
        || { x: 0, y: 480, w: 320, h: 240 };
      const facingSign = dashDirX < -0.1 ? -1 : (dashDirX > 0.1 ? 1 : (isFacingLeft ? -1 : 1));
      const tilt = Math.atan2(dashDirY, Math.abs(dashDirX) || 1) * 0.45;
      ctx.save();
      ctx.scale(facingSign, 1);
      ctx.rotate(tilt);

      // Sonic cyan ring aura
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 34, 22, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.drawImage(this.heroWallAcroImg, f.x, f.y, f.w, f.h, -38, -28, 76, 56);
      ctx.restore();
      return;
    }

    // 2. Combat Boost Slide (cleaned hero_wall_acro row 2 frame 2)
    if (action === 'SLIDE' && this.heroWallAcroImg) {
      const f = spriteAtlas.getFrame('heroWallAcro', 'dashSlide', 2)
        || { x: 640, y: 480, w: 320, h: 240 };
      ctx.save();
      ctx.scale(isFacingLeft ? -1 : 1, 1);
      ctx.drawImage(this.heroWallAcroImg, f.x, f.y, f.w, f.h, -38, -18, 76, 48);

      // Sliding boot friction glow
      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(-18, 22, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Weapon held forward low while sliding
      ctx.save();
      ctx.translate(10, 0);
      this.drawEquippedWeapon(ctx, weaponType, isFacingLeft, isShooting, recoil);
      ctx.restore();

      ctx.restore();
      return;
    }

    // 3. Corkscrew Spin-Cancel (cleaned hero_wall_acro row 1 spin frames + double energy rings)
    if (action === 'CORKSCREW' && this.heroWallAcroImg) {
      const fIdx = Math.floor(corkscrewProgress * 6) % 3;
      const f = spriteAtlas.getFrame('heroWallAcro', 'spinRoll', fIdx)
        || { x: fIdx * 320, y: 240, w: 320, h: 240 };
      ctx.save();
      ctx.scale(isFacingLeft ? -1 : 1, 1);
      ctx.rotate(corkscrewProgress * Math.PI * 4);

      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 1.65);
      ctx.stroke();

      ctx.drawImage(this.heroWallAcroImg, f.x, f.y, f.w, f.h, -30, -28, 60, 56);
      ctx.restore();
      return;
    }

    // 4. Acrobatic Wall Slide (cleaned hero_wall_acro row 0 frame 0 — ZERO concrete slab!)
    if (action === 'WALL_SLIDE' && this.heroWallAcroImg) {
      const f = spriteAtlas.getFrame('heroWallAcro', 'wallActions', 0)
        || { x: 0, y: 0, w: 320, h: 240 };
      ctx.save();
      ctx.scale(wallKickFacing > 0 ? -1 : 1, 1);
      ctx.drawImage(this.heroWallAcroImg, f.x, f.y, f.w, f.h, -32, -30, 64, 60);

      // Glowing wall friction sparks
      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      const sparkY = 22 + Math.random() * 6;
      ctx.beginPath();
      ctx.arc(16, sparkY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.save();
      ctx.translate(-4, -6);
      ctx.rotate(0.25);
      this.drawEquippedWeapon(ctx, weaponType, false, isShooting, recoil);
      ctx.restore();

      ctx.restore();
      return;
    }

    // 5. Acrobatic Wall Kick Rebound (cleaned hero_wall_acro row 0 frame 1 — ZERO concrete slab!)
    if (action === 'WALL_KICK' && this.heroWallAcroImg) {
      const f = spriteAtlas.getFrame('heroWallAcro', 'wallActions', 1)
        || { x: 320, y: 0, w: 320, h: 240 };
      ctx.save();
      ctx.scale(wallKickFacing, 1);
      ctx.drawImage(this.heroWallAcroImg, f.x, f.y, f.w, f.h, -34, -30, 68, 60);

      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(-20, 14, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.save();
      ctx.translate(6, -6);
      ctx.rotate(-0.2);
      this.drawEquippedWeapon(ctx, weaponType, wallKickFacing < 0, isShooting, recoil);
      ctx.restore();

      ctx.restore();
      return;
    }

    // 6. Acrobatic 360° Somersault Flip (Super-Jump / Double Jump / Grapple Release)
    if (action === 'FLIP' || action === 'GRAPPLE') {
      const sourceImg = this.heroModularImg || this.heroAcrobaticsImg;
      if (sourceImg) {
        ctx.save();
        ctx.scale(isFacingLeft ? -1 : 1, 1);
        if (action === 'FLIP') {
          ctx.rotate(flipProgress * Math.PI * 2 * (isFacingLeft ? -1 : 1));
        }

        ctx.strokeStyle = action === 'GRAPPLE' ? 'rgba(56, 189, 248, 0.9)' : 'rgba(0, 240, 255, 0.75)';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2 * (action === 'GRAPPLE' ? 0.85 : flipProgress + 0.35));
        ctx.stroke();
        ctx.shadowBlur = 0;

        const flipFrames = [
          { sx: 36, sy: 553, sw: 215, sh: 179, w: 48, h: 44 },
          { sx: 302, sy: 537, sw: 190, sh: 180, w: 44, h: 48 },
          { sx: 532, sy: 537, sw: 221, sh: 210, w: 48, h: 48 },
          { sx: 793, sy: 517, sw: 190, sh: 232, w: 46, h: 52 }
        ];
        const fIdx = action === 'GRAPPLE' ? 3 : Math.min(3, Math.floor(flipProgress * 4));
        const f = flipFrames[fIdx];

        if (this.heroModularImg) {
          ctx.drawImage(this.heroModularImg, f.sx, f.sy, f.sw, f.sh, -f.w / 2, -f.h / 2, f.w, f.h);
        } else {
          ctx.drawImage(this.heroAcrobaticsImg, 56, 71, 208, 178, -24, -21, 48, 42);
        }

        ctx.save();
        ctx.translate(2, -2);
        this.drawEquippedWeapon(ctx, weaponType, false, isShooting, recoil);
        ctx.restore();

        ctx.restore();
        return;
      }
    }

    // 7. Supersonic Dive Stomp (cleaned hero_acrobatics dive sprite)
    if (action === 'STOMP') {
      if (this.heroAcrobaticsImg) {
        ctx.save();
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(this.heroAcrobaticsImg, 80, 720, 415, 245, -34, -20, 68, 40);

        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-32, -6);
        ctx.lineTo(-76, -6);
        ctx.moveTo(-32, 6);
        ctx.lineTo(-76, 6);
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.restore();
        return;
      }
    }

    // 8. Rigged Grounded & Airborne Commando (Unarmed Base + Aim Tracking + Dynamic Weapon)
    if (this.heroModularImg) {
      const localAngle = isFacingLeft ? Math.PI - aimAngle : aimAngle;
      let normAngle = localAngle;
      while (normAngle > Math.PI) normAngle -= Math.PI * 2;
      while (normAngle < -Math.PI) normAngle += Math.PI * 2;

      const torsoTilt = Math.max(-0.20, Math.min(0.20, normAngle * 0.28));

      let torsoFrame = { sx: 61, sy: 286, sw: 139, sh: 184 };
      if (normAngle < -0.32) {
        torsoFrame = { sx: 312, sy: 286, sw: 139, sh: 184 };
      } else if (normAngle > 0.32) {
        torsoFrame = { sx: 558, sy: 292, sw: 134, sh: 178 };
      }

      let legFrame = { sx: 696, sy: 61, sw: 129, sh: 153 };
      if (action === 'RUN') {
        const runCycle = [
          { sx: 25, sy: 61, sw: 165, sh: 159 },
          { sx: 205, sy: 61, sw: 118, sh: 159 },
          { sx: 363, sy: 61, sw: 129, sh: 158 },
          { sx: 532, sy: 61, sw: 118, sh: 159 }
        ];
        const fIdx = Math.floor((runAnimTimer || Date.now() / 110)) % 4;
        legFrame = runCycle[fIdx];
      } else if (action === 'STRAFE') {
        const strafeCycle = [
          { sx: 844, sy: 61, sw: 160, sh: 159 },
          { sx: 532, sy: 61, sw: 118, sh: 159 },
          { sx: 363, sy: 61, sw: 129, sh: 158 },
          { sx: 205, sy: 61, sw: 118, sh: 159 }
        ];
        const fIdx = Math.floor((runAnimTimer || Date.now() / 110)) % 4;
        legFrame = strafeCycle[fIdx];
      } else if (action === 'JUMP') {
        legFrame = { sx: 793, sy: 517, sw: 190, sh: 232 };
      }

      ctx.save();
      ctx.scale(isFacingLeft ? -1 : 1, 1);

      ctx.drawImage(
        this.heroModularImg,
        legFrame.sx, legFrame.sy, legFrame.sw, legFrame.sh,
        -20, -6, 40, 36
      );

      ctx.save();
      ctx.translate(0, 2);
      ctx.rotate(torsoTilt);
      ctx.drawImage(
        this.heroModularImg,
        torsoFrame.sx, torsoFrame.sy, torsoFrame.sw, torsoFrame.sh,
        -18, -44, 36, 48
      );

      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(normAngle - torsoTilt);

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-6, -4, 12, 8, 3);
      ctx.fill();
      ctx.stroke();

      ctx.drawImage(this.heroModularImg, 41, 788, 185, 189, -7, -6, 20, 16);
      this.drawEquippedWeapon(ctx, weaponType, isFacingLeft, isShooting, recoil);

      ctx.restore();
      ctx.restore();
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(-18, -27, 36, 54);
  }

  // Draw High-Tech Sci-Fi Fortress Modular Wall Pillars along Left & Right Screen Edges
  drawFortressWalls(ctx, width, height, cameraY) {
    const wallW = 46;
    const tileH = 512;
    const scrollY = (cameraY * 0.42) % tileH;
    const startY = -scrollY - tileH;
    const endY = height + tileH;
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.005);

    const renderWallSide = () => {
      if (this.wallColumnImg) {
        for (let y = startY; y < endY; y += tileH) {
          ctx.drawImage(this.wallColumnImg, 0, y, wallW, tileH);
        }
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, wallW, height);
      }

      ctx.strokeStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 8 * pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wallW - 2, 0);
      ctx.lineTo(wallW - 2, height);
      ctx.stroke();

      for (let by = (-(cameraY * 0.42) % 180); by < height + 180; by += 180) {
        ctx.fillStyle = '#ffaa00';
        ctx.shadowColor = '#ffaa00';
        ctx.shadowBlur = 10 * pulse;
        ctx.fillRect(wallW - 5, by - 4, 4, 8);
      }
      ctx.shadowBlur = 0;
    };

    ctx.save();
    renderWallSide();
    ctx.restore();

    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    renderWallSide();
    ctx.restore();
  }

  // Draw Tier Badge & Overshield Halo for Veteran / Elite / Apex Enemies
  drawEnemyTierOverlay(ctx, enemy, screenY) {
    const tier = enemy.tier || 1;
    const tierCfg = ENEMY_TIERS[tier] || ENEMY_TIERS[1];

    // Apex regenerating energy overshield aura
    if (enemy.overshield && enemy.overshield > 0) {
      ctx.save();
      ctx.strokeStyle = '#ff2a85';
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.ellipse(
        enemy.x + enemy.width / 2,
        screenY + enemy.height / 2,
        enemy.width * 0.62,
        enemy.height * 0.58,
        0, 0, Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Tier rank badge for T2+ enemies
    if (tier >= 2) {
      const cx = enemy.x + enemy.width / 2;
      const by = screenY - 18;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.9)';
      ctx.strokeStyle = tierCfg.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - 15, by - 10, 30, 12, 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 8px Orbitron, sans-serif';
      ctx.fillStyle = tierCfg.color;
      ctx.textAlign = 'center';
      ctx.fillText(`T${tierCfg.badge}`, cx, by - 1);
      ctx.restore();
    }
  }

  // Draw Cleaned Seeker Drone with full 6-clip Atlas (Idle, Fly, Charge Laser, Fire Laser, Damage)
  drawDrone(ctx, drone, screenY) {
    if (!this.droneImg) {
      ctx.fillStyle = '#ff2a4b';
      ctx.beginPath();
      ctx.ellipse(drone.x + drone.width / 2, screenY + drone.height / 2, drone.width / 2, drone.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    let clip = 'idle';
    let speed = 130;
    if (drone.hitFlash && drone.hitFlash > 0) {
      clip = 'damage';
      speed = 90;
    } else if (drone.shootFlash && drone.shootFlash > 0) {
      clip = 'fireLaser';
      speed = 60;
    } else if (drone.aiState === 'TELEGRAPH' || (drone.shootCooldown < 0.7 && drone.shootCooldown > 0)) {
      clip = 'chargeLaser';
      speed = 110;
    } else if (Math.abs(drone.vx || 0) > 25) {
      clip = 'fly';
      speed = 110;
    }

    const frameIdx = Math.floor(Date.now() / speed);
    const f = spriteAtlas.getFrame('drone', clip, frameIdx) || { x: 0, y: 0, w: 170, h: 168 };

    let localAimAngle = drone.aimAngle || 0;
    if (drone.facing < 0) localAimAngle = Math.PI - localAimAngle;
    while (localAimAngle > Math.PI) localAimAngle -= Math.PI * 2;
    while (localAimAngle < -Math.PI) localAimAngle += Math.PI * 2;
    const clampedAngle = Math.max(-0.85, Math.min(0.85, localAimAngle));

    ctx.save();
    ctx.translate(drone.x + drone.width / 2, screenY + drone.height / 2);
    ctx.rotate((drone.bankAngle || 0) + (drone.recoilAngle || 0));
    ctx.scale(drone.facing, 1);

    // Telegraphed red targeting laser sightline
    if (drone.shootCooldown < 0.75 && drone.shootCooldown > 0) {
      const laserAlpha = Math.min(1.0, (0.75 - drone.shootCooldown) / 0.35);
      ctx.save();
      ctx.translate(14, 2);
      ctx.rotate(clampedAngle);
      ctx.strokeStyle = `rgba(255, 42, 75, ${laserAlpha * 0.85})`;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = '#ff2a4b';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(260, 0);
      ctx.stroke();
      ctx.restore();
    }

    if (drone.hitFlash && drone.hitFlash > 0) {
      ctx.filter = 'brightness(2.4) saturate(0.2)';
    }

    ctx.drawImage(this.droneImg, f.x, f.y, f.w, f.h, -drone.width * 0.68, -drone.height * 0.82, drone.width * 1.36, drone.height * 1.64);
    ctx.restore();

    this.drawEnemyTierOverlay(ctx, drone, screenY);
  }

  // Draw Cleaned Garrison Trooper / Riot Shield Enforcer using uniform 6-clip Atlas (ZERO text artifacts!)
  drawSoldier(ctx, soldier, screenY) {
    if (!this.soldierImg) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(soldier.x, screenY, soldier.width, soldier.height);
      return;
    }

    let clip = 'patrol';
    let speed = 135;
    if (soldier.type === 'SHIELD_ENFORCER') {
      if (soldier.shieldFlash && soldier.shieldFlash > 0) {
        clip = 'shieldBlock';
        speed = 65;
      } else {
        clip = 'shieldIdle';
        speed = 180;
      }
    } else {
      if (soldier.hitFlash && soldier.hitFlash > 0) {
        clip = 'hurt';
        speed = 70;
      } else if ((soldier.shootFlash && soldier.shootFlash > 0) || soldier.isAiming) {
        clip = 'shoot';
        speed = 95;
      } else {
        clip = 'patrol';
        speed = 135;
      }
    }

    const frameIdx = Math.floor(Date.now() / speed);
    const f = spriteAtlas.getFrame('soldier', clip, frameIdx) || { x: 0, y: 0, w: 180, h: 168 };

    let localAimAngle = soldier.aimAngle || 0;
    if (soldier.facing < 0) localAimAngle = Math.PI - localAimAngle;
    while (localAimAngle > Math.PI) localAimAngle -= Math.PI * 2;
    while (localAimAngle < -Math.PI) localAimAngle += Math.PI * 2;
    const clampedAngle = Math.max(-0.95, Math.min(0.95, localAimAngle));

    ctx.save();
    ctx.translate(soldier.x + soldier.width / 2, screenY + soldier.height / 2);

    // Subtle ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, soldier.height / 2, soldier.width * 0.48, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(soldier.facing, 1);

    const recoilKick = (soldier.shootFlash && soldier.shootFlash > 0) ? 4.5 : 0;
    ctx.translate(-Math.cos(clampedAngle) * recoilKick, -Math.sin(clampedAngle) * recoilKick * 0.3);

    // Targeting laser warning prior to shot
    if (soldier.shootCooldown < 0.65 && soldier.shootCooldown > 0 && Math.abs(clampedAngle) < 1.0) {
      const laserAlpha = Math.min(1.0, (0.65 - soldier.shootCooldown) / 0.35);
      ctx.save();
      ctx.translate(14, -2);
      ctx.rotate(clampedAngle);
      ctx.strokeStyle = `rgba(255, 50, 68, ${laserAlpha * 0.85})`;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#ff2a4b';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(250, 0);
      ctx.stroke();
      ctx.restore();
    }

    if (soldier.hitFlash && soldier.hitFlash > 0) {
      ctx.filter = 'brightness(2.3) saturate(0.2)';
    }

    const drawW = soldier.type === 'SHIELD_ENFORCER' ? soldier.width * 1.42 : soldier.width * 1.48;
    const drawH = soldier.height * 1.24;
    ctx.drawImage(this.soldierImg, f.x, f.y, f.w, f.h, -drawW / 2, -drawH / 2 - 2, drawW, drawH);

    ctx.restore();

    this.drawEnemyTierOverlay(ctx, soldier, screenY);
  }

  // Draw the 4 New Expanded Enemy Archetypes (Jetpack Interceptor, Cryo Sniper, Kamikaze Drone, Plasma Mech-Goliath)
  drawExpandedEnemy(ctx, enemy, screenY) {
    const cx = enemy.x + enemy.width / 2;
    const cy = screenY + enemy.height / 2;

    // 2x2 quadrants inside 1024x1024 enemies_new_sheet.png
    const quadMap = {
      JETPACK_INTERCEPTOR: { sx: 0, sy: 0, sw: 512, sh: 512 },
      CRYO_SNIPER: { sx: 512, sy: 0, sw: 512, sh: 512 },
      KAMIKAZE_DRONE: { sx: 0, sy: 512, sw: 512, sh: 512 },
      MECH_GOLIATH: { sx: 512, sy: 512, sw: 512, sh: 512 }
    };
    const q = quadMap[enemy.type];

    ctx.save();
    ctx.translate(cx, cy);

    // Ground shadow for platform-bound units
    if (enemy.type === 'CRYO_SNIPER' || enemy.type === 'MECH_GOLIATH') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, enemy.height / 2, enemy.width * 0.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dynamic telegraph visuals BEFORE sprite
    if (enemy.type === 'CRYO_SNIPER' && enemy.isLocking) {
      const lockProgress = Math.max(0, Math.min(1, 1 - (enemy.lockTimer || 0) / 1.15));
      ctx.save();
      ctx.rotate(enemy.aimAngle || 0);
      ctx.strokeStyle = lockProgress > 0.75 ? '#ff2a4b' : `rgba(0, 240, 255, ${0.4 + lockProgress * 0.6})`;
      ctx.lineWidth = lockProgress > 0.75 ? 2.6 : 1.5;
      ctx.setLineDash(lockProgress > 0.75 ? [] : [8, 6]);
      ctx.shadowColor = lockProgress > 0.75 ? '#ff2a4b' : '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.lineTo(680, -4);
      ctx.stroke();
      ctx.restore();
    }

    if (enemy.type === 'KAMIKAZE_DRONE' && enemy.isDiving) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.03);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 60, 20, ${0.5 + pulse * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ff3300';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.width * 0.72 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Procedural animation bob / bank / spin
    const t = Date.now() * 0.008 + (enemy.animSeed || 0);
    if (enemy.type === 'JETPACK_INTERCEPTOR') {
      ctx.translate(0, Math.sin(t) * 3);
      ctx.rotate((enemy.vx || 0) * 0.0012);
    } else if (enemy.type === 'KAMIKAZE_DRONE') {
      ctx.rotate((enemy.spinAngle || 0));
    } else if (enemy.type === 'MECH_GOLIATH') {
      ctx.translate(0, Math.abs(Math.sin(t * 0.7)) * -2);
    }

    ctx.scale(enemy.facing || 1, 1);

    if (enemy.hitFlash && enemy.hitFlash > 0) {
      ctx.filter = 'brightness(2.4) saturate(0.2)';
    }

    if (this.enemiesExpandedImg && q) {
      const drawW = enemy.width * 1.28;
      const drawH = enemy.height * 1.28;
      ctx.drawImage(this.enemiesExpandedImg, q.sx, q.sy, q.sw, q.sh, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(-enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height);
    }

    ctx.restore();
    this.drawEnemyTierOverlay(ctx, enemy, screenY);
  }

  // Draw Playing Enemy Death Corpse / Mechanical Explosion Animation
  drawDyingEffect(ctx, fx, screenY) {
    const progress = 1 - Math.max(0, fx.life / fx.maxLife);
    ctx.save();
    ctx.translate(fx.x + fx.width / 2, screenY + fx.height / 2);
    ctx.scale(fx.facing || 1, 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, (fx.life / fx.maxLife) * 1.35));

    if (fx.sheet === 'drone' && this.droneImg) {
      const len = spriteAtlas.getClipLength('drone', 'death');
      const f = spriteAtlas.getFrame('drone', 'death', Math.min(len - 1, Math.floor(progress * len)));
      if (f) {
        ctx.drawImage(this.droneImg, f.x, f.y, f.w, f.h, -fx.width * 0.85, -fx.height * 0.9, fx.width * 1.7, fx.height * 1.8);
      }
    } else if (fx.sheet === 'soldier' && this.soldierImg) {
      const len = spriteAtlas.getClipLength('soldier', 'death');
      const f = spriteAtlas.getFrame('soldier', 'death', Math.min(len - 1, Math.floor(progress * len)));
      if (f) {
        ctx.drawImage(this.soldierImg, f.x, f.y, f.w, f.h, -fx.width * 0.78, -fx.height * 0.65, fx.width * 1.56, fx.height * 1.3);
      }
    }
    ctx.restore();
  }

  // Draw Floating Weapon Pickup Model
  drawFloatingWeaponPickup(ctx, weaponId, x, y, floor = 0) {
    const bobY = y + Math.sin(Date.now() * 0.0035 + floor * 1.2) * 5;
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() * 0.006 + floor);

    let img = this.pickupShotgunImg;
    let label = 'CQB-8 SHOTGUN';
    let glowColor = '#00f0ff';
    let badgeColor = '#00f0ff';
    let targetW = 54;
    let targetH = 23;

    if (weaponId === 'RPG') {
      img = this.pickupRpgImg;
      label = 'AT-4 ROCKET';
      glowColor = '#ff6600';
      badgeColor = '#ffaa00';
      targetW = 56;
      targetH = 24;
    } else if (weaponId === 'RAILGUN') {
      img = this.pickupRailgunImg;
      label = 'PARTICLE RAILGUN';
      glowColor = '#00f0ff';
      badgeColor = '#38bdf8';
      targetW = 58;
      targetH = 22;
    } else if (weaponId === 'RIFLE') {
      img = this.pickupRifleImg;
      label = 'COMM-RIFLE';
      glowColor = '#00f0ff';
      badgeColor = '#00f0ff';
      targetW = 54;
      targetH = 24;
    }

    ctx.save();

    const pedX = x + 16;
    const pedY = y + 26;
    ctx.fillStyle = '#0b1120';
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10 * pulse;
    ctx.beginPath();
    ctx.ellipse(pedX, pedY, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const holoGrad = ctx.createLinearGradient(0, pedY, 0, bobY);
    holoGrad.addColorStop(0, `rgba(0, 240, 255, ${0.35 * pulse})`);
    holoGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = holoGrad;
    ctx.beginPath();
    ctx.moveTo(pedX - 16, pedY);
    ctx.lineTo(pedX + 16, pedY);
    ctx.lineTo(pedX + targetW / 2, bobY);
    ctx.lineTo(pedX - targetW / 2, bobY);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;
    if (img) {
      ctx.drawImage(img, pedX - targetW / 2, bobY - targetH / 2, targetW, targetH);
    } else {
      ctx.fillStyle = glowColor;
      ctx.fillRect(pedX - targetW / 2, bobY - targetH / 2, targetW, targetH);
    }
    ctx.shadowBlur = 0;

    const badgeW = label.length * 7 + 16;
    const badgeH = 15;
    const badgeY = bobY - targetH / 2 - 14;

    ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pedX - badgeW / 2, badgeY, badgeW, badgeH, 3);
    ctx.fill();

    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '900 9px Orbitron, sans-serif';
    ctx.fillStyle = badgeColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 6;
    ctx.textAlign = 'center';
    ctx.fillText(label, pedX, badgeY + 11);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  drawAmmoCrate(ctx, x, y) {
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() * 0.005);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.ellipse(x + 18, y + 26, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 10 * pulse;
    if (this.crateAmmoImg) {
      ctx.drawImage(this.crateAmmoImg, x - 2, y, 40, 30);
    } else {
      ctx.fillStyle = '#1e3a1e';
      ctx.fillRect(x, y, 36, 26);
    }
    ctx.shadowBlur = 0;

    const badgeY = y - 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x - 6, badgeY, 48, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffaa00';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '900 8.5px Orbitron, sans-serif';
    ctx.fillStyle = '#ffcc00';
    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 6;
    ctx.textAlign = 'center';
    ctx.fillText('AMMO CACHE', x + 18, badgeY + 10);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawMedkitCrate(ctx, x, y) {
    const pulse = 0.6 + 0.4 * Math.sin(Date.now() * 0.005);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.ellipse(x + 18, y + 24, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 12 * pulse;
    if (this.crateGreenImg) {
      ctx.drawImage(this.crateGreenImg, x, y, 36, 26);
    } else {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x, y, 36, 26);
    }
    ctx.shadowBlur = 0;

    const badgeY = y - 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x - 6, badgeY, 48, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '900 8.5px Orbitron, sans-serif';
    ctx.fillStyle = '#4ade80';
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 6;
    ctx.textAlign = 'center';
    ctx.fillText('+40 ARMOR', x + 18, badgeY + 10);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawCrate(ctx, type, x, y, floor = 0) {
    if (type === 'AMMO' || type === 'AMMO_BOX') {
      this.drawAmmoCrate(ctx, x, y);
    } else if (type === 'MEDKIT') {
      this.drawMedkitCrate(ctx, x, y);
    } else if (type === 'SHOTGUN' || type === 'RPG' || type === 'RAILGUN' || type === 'RIFLE') {
      this.drawFloatingWeaponPickup(ctx, type, x, y, floor);
    } else {
      this.drawAmmoCrate(ctx, x, y);
    }
  }

  // Draw Any of the 5 Unique Multi-Phase Sector Bosses
  drawBoss(ctx, boss, screenY) {
    ctx.save();
    ctx.translate(boss.x, screenY);

    // Phase 2+ Enraged Aura Ring
    if (boss.phase >= 2) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.012);
      const auraColor = boss.phase >= 3 ? '#ffd700' : '#ff2a4b';
      ctx.save();
      ctx.strokeStyle = auraColor;
      ctx.shadowColor = auraColor;
      ctx.shadowBlur = 18 * pulse;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.45 + pulse * 0.35;
      ctx.beginPath();
      ctx.ellipse(0, 0, boss.width * 0.62, boss.height * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Hit flash filter
    if (boss.hitFlash && boss.hitFlash > 0) {
      ctx.filter = 'brightness(2.5) saturate(0.2)';
    }

    // Sector 1: VALKYRIE-9 uses all 5 cleaned animation rows of boss_gunship.png!
    if (boss.sector === 1 && this.bossImg) {
      let clip = 'flight';
      const hpPct = boss.hp / boss.maxHp;
      if (boss.state === 'ATTACK_A') clip = 'gatling';
      else if (boss.state === 'ATTACK_B') clip = 'missileSalvo';
      else if (hpPct < 0.25) clip = 'damaged2';
      else if (hpPct < 0.55) clip = 'damaged1';

      const frameIdx = Math.floor(Date.now() / 85);
      const f = spriteAtlas.getFrame('bossGunship', clip, frameIdx) || { x: 0, y: 0, w: 256, h: 200 };
      const faceDir = boss.vx < -15 ? -1 : 1;
      ctx.scale(faceDir, 1);
      ctx.rotate((boss.tilt || 0));
      ctx.drawImage(this.bossImg, f.x, f.y, f.w, f.h, -boss.width * 0.72, -boss.height * 0.8, boss.width * 1.44, boss.height * 1.6);
    } else if (this.bossesExpandedImg) {
      // Sectors 2..5 use 2x2 quadrants of bosses_sheet.png
      const bossQuad = {
        2: { sx: 0, sy: 0, sw: 512, sh: 512 },      // TITAN-CORE
        3: { sx: 512, sy: 0, sw: 512, sh: 512 },    // STRATOS-X
        4: { sx: 0, sy: 512, sw: 512, sh: 512 },    // EXOSPHERE-1
        5: { sx: 512, sy: 512, sw: 512, sh: 512 }   // AETHELRED-PRIME
      }[boss.sector] || { sx: 0, sy: 0, sw: 512, sh: 512 };

      const bob = Math.sin(Date.now() * 0.005) * 5;
      ctx.translate(0, bob);
      if (boss.sector === 3 && boss.vx > 20) ctx.scale(-1, 1); // Stratos-X jet faces direction of strafe
      ctx.rotate(boss.tilt || 0);
      ctx.drawImage(
        this.bossesExpandedImg,
        bossQuad.sx, bossQuad.sy, bossQuad.sw, bossQuad.sh,
        -boss.width * 0.68, -boss.height * 0.68,
        boss.width * 1.36, boss.height * 1.36
      );

      // TITAN-CORE Exposed Weakpoint Pulse during vulnerability window
      if (boss.sector === 2 && boss.coreExposed) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.025);
        ctx.fillStyle = `rgba(255, 220, 40, ${0.5 + pulse * 0.4})`;
        ctx.shadowColor = '#ffaa00';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(0, -6, 18 + pulse * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-boss.width / 2, -boss.height / 2, boss.width, boss.height);
    }

    ctx.restore();
  }
}

export const sprites = new SpriteManager();
