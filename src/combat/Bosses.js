import { sounds } from '../audio/SoundEffects.js';
import { sprites } from '../assets/SpriteManager.js';

export const BOSS_ROSTER = {
  1: {
    sector: 1,
    floor: 50,
    id: 'VALKYRIE_9',
    name: 'APEX GUNSHIP: VALKYRIE-9',
    sectorTag: 'SECTOR 01 FLAGSHIP',
    hp: 520,
    width: 152,
    height: 86,
    methods: ['SWEEPING GATLING', 'HOMING MISSILES', 'DIVE-BOMB SWEEP'],
    enragedMethod: 'NAPALM CARPET OVERDRIVE',
    maxPhases: 2
  },
  2: {
    sector: 2,
    floor: 100,
    id: 'TITAN_CORE',
    name: 'CYBER DREADNOUGHT: TITAN-CORE',
    sectorTag: 'SECTOR 02 SIEGE MECH',
    hp: 860,
    width: 164,
    height: 118,
    methods: ['PLASMA MORTARS', 'SWEEPING LASER BEAM', 'EMP + ESCORT DRONES'],
    enragedMethod: 'OVERCLOCKED CORE (2X CRIT WINDOW)',
    maxPhases: 2
  },
  3: {
    sector: 3,
    floor: 150,
    id: 'STRATOS_X',
    name: 'ORBITAL SENTINEL: STRATOS-X',
    sectorTag: 'SECTOR 03 HYPERSONIC ACE',
    hp: 1180,
    width: 158,
    height: 82,
    methods: ['HYPERSONIC DASH-SLASH', 'SPIRAL BULLET STORM', 'TRIPLE SNIPER LOCK'],
    enragedMethod: 'HOLO-DECOY TWIN ASSAULT',
    maxPhases: 2
  },
  4: {
    sector: 4,
    floor: 200,
    id: 'EXOSPHERE_1',
    name: 'STATION OVERLORD: EXOSPHERE-1',
    sectorTag: 'SECTOR 04 ORBITAL CARRIER',
    hp: 1550,
    width: 172,
    height: 118,
    methods: ['ORBITING SHIELD NODES', 'ORBITAL ION PILLARS', 'SEEKER DRONE SWARM'],
    enragedMethod: 'CROSSING LASER MATRIX',
    maxPhases: 2
  },
  5: {
    sector: 5,
    floor: 250,
    id: 'AETHELRED_PRIME',
    name: 'AETHELRED-PRIME: THE IRON TYRANT',
    sectorTag: 'SECTOR 05 FINAL SOVEREIGN',
    hp: 2100,
    width: 178,
    height: 146,
    methods: ['TYRANT ION SWEEP', 'HOMING BARRAGE', 'THERMAL SURGE PILLARS'],
    enragedMethod: 'CROWN OF IRON // 3-PHASE APEX',
    maxPhases: 3
  }
};

export class BossController {
  constructor() {
    this.boss = null;
  }

  reset() {
    this.boss = null;
  }

  spawnBossForFloor(floor, cameraY, screenW = window.innerWidth || 1024) {
    if (this.boss) return this.boss;

    const sectorNum = Math.max(1, Math.min(5, Math.round(floor / 50)));
    const cfg = BOSS_ROSTER[sectorNum] || BOSS_ROSTER[1];

    const boss = {
      ...cfg,
      floor,
      x: screenW / 2,
      y: cameraY - 150,
      homeY: cameraY + 200,
      vx: 0,
      vy: 0,
      tilt: 0,
      maxHp: cfg.hp,
      phase: 1,
      state: 'PATROL',       // PATROL | TELEGRAPH | ATTACK_A | ATTACK_B | ATTACK_C | STUNNED
      stateTimer: 1.4,
      attackIndex: 0,
      activeWarning: '',
      strafeTimer: 0,
      fireSubTimer: 0,
      hitFlash: 0,
      coreExposed: false,
      shieldNodes: [],
      hazards: [],           // active sweeping beams, dash slash lines, ion pillars
      holoDecoy: null,
      phaseTransitionTriggered: new Set()
    };

    if (sectorNum === 4 || sectorNum === 5) {
      this.spawnShieldNodes(boss, sectorNum === 5 ? 2 : 3);
    }

    this.boss = boss;
    sounds.playExplosion(false);
    return boss;
  }

  spawnShieldNodes(boss, count) {
    boss.shieldNodes = [];
    for (let i = 0; i < count; i++) {
      boss.shieldNodes.push({
        angle: (i / count) * Math.PI * 2,
        radius: 108,
        hp: 85,
        maxHp: 85,
        x: boss.x,
        y: boss.y,
        hitFlash: 0
      });
    }
  }

  hasActiveShieldNodes() {
    return !!(this.boss && this.boss.shieldNodes && this.boss.shieldNodes.length > 0);
  }

  damageBoss(amount, particleSystem) {
    const b = this.boss;
    if (!b) return { killed: false, crit: false, blocked: false, phaseBreak: false };

    // Exosphere-1 / Aethelred-Prime shield nodes absorb hull hits until destroyed!
    if (b.shieldNodes && b.shieldNodes.length > 0) {
      particleSystem.addFloatingText(b.x, b.y - 50, 'DESTROY SHIELD NODES!', '#00f0ff', 15);
      sounds.playWallKick();
      return { killed: false, crit: false, blocked: true, phaseBreak: false };
    }

    const isCrit = !!b.coreExposed;
    const finalDmg = isCrit ? amount * 2 : amount;
    b.hp -= finalDmg;
    b.hitFlash = 0.11;

    if (isCrit) {
      sounds.playHitCrit();
      particleSystem.addFloatingText(b.x, b.y - 45, `CRIT -${Math.round(finalDmg)}!`, '#ffd700', 18);
    }

    // Check Phase Transitions
    let phaseBreak = false;
    const hpRatio = b.hp / b.maxHp;
    if (b.maxPhases === 2 && hpRatio <= 0.5 && !b.phaseTransitionTriggered.has(2)) {
      b.phaseTransitionTriggered.add(2);
      b.phase = 2;
      phaseBreak = true;
      this.onPhaseBreak(b, 2, particleSystem);
    } else if (b.maxPhases === 3) {
      if (hpRatio <= 0.66 && !b.phaseTransitionTriggered.has(2)) {
        b.phaseTransitionTriggered.add(2);
        b.phase = 2;
        phaseBreak = true;
        this.onPhaseBreak(b, 2, particleSystem);
      } else if (hpRatio <= 0.33 && !b.phaseTransitionTriggered.has(3)) {
        b.phaseTransitionTriggered.add(3);
        b.phase = 3;
        phaseBreak = true;
        this.onPhaseBreak(b, 3, particleSystem);
      }
    }

    return { killed: b.hp <= 0, crit: isCrit, blocked: false, phaseBreak };
  }

  onPhaseBreak(b, newPhase, particleSystem) {
    sounds.playExplosion(true);
    particleSystem.addExplosion(b.x, b.y, true);
    particleSystem.addFloatingText(b.x, b.y - 60, `⚠ PHASE ${newPhase}: ${b.enragedMethod} ⚠`, '#ff2a4b', 22);
    b.state = 'PATROL';
    b.stateTimer = 0.9;
    b.hazards = [];
    if (b.sector === 4) {
      this.spawnShieldNodes(b, 2);
    }
    if (b.sector === 5 && newPhase === 3) {
      this.spawnShieldNodes(b, 2);
    }
  }

  update(dt, player, particleSystem, cameraY, screenW, enemyManager) {
    const b = this.boss;
    if (!b) return;

    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    // Update Orbiting Shield Nodes
    if (b.shieldNodes && b.shieldNodes.length > 0) {
      for (const n of b.shieldNodes) {
        n.angle += dt * (b.phase >= 2 ? 2.1 : 1.35);
        n.x = b.x + Math.cos(n.angle) * n.radius;
        n.y = b.y + Math.sin(n.angle) * (n.radius * 0.65);
        if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
      }
    }

    // Update Stratos-X Holo-Decoy in Phase 2
    if (b.sector === 3 && b.phase >= 2) {
      if (!b.holoDecoy) {
        b.holoDecoy = { x: screenW - b.x, y: b.y + 40 };
      }
      b.holoDecoy.x += ((screenW - b.x) - b.holoDecoy.x) * 4 * dt;
      b.holoDecoy.y += ((b.y + 30) - b.holoDecoy.y) * 4 * dt;
    } else {
      b.holoDecoy = null;
    }

    // Update Active Boss Area Hazards (Sweeping Beams, Dash Lines, Orbital Ion Pillars)
    for (let i = b.hazards.length - 1; i >= 0; i--) {
      const h = b.hazards[i];
      h.timer -= dt;
      if (h.kind === 'BEAM_SWEEP') {
        h.angle += h.sweepSpeed * dt;
        if (h.active && h.timer > 0) {
          // Point-to-segment beam hit check
          const x1 = b.x, y1 = b.y + 20;
          const x2 = x1 + Math.cos(h.angle) * 900;
          const y2 = y1 + Math.sin(h.angle) * 900;
          const d = this.distToSegment(px, py, x1, y1, x2, y2);
          if (d < 24 && (!h.hitCooldown || h.hitCooldown <= 0)) {
            player.takeDamage(18, particleSystem);
            h.hitCooldown = 0.45;
          }
        }
        if (h.hitCooldown > 0) h.hitCooldown -= dt;
      } else if (h.kind === 'ION_PILLAR') {
        if (!h.active && h.timer <= h.activeDuration) {
          h.active = true;
          sounds.playExplosion(false);
          particleSystem.addScreenShake(6, 0.2);
        }
        if (h.active && Math.abs(px - h.x) < h.width / 2 + 12 && (!h.hitCooldown || h.hitCooldown <= 0)) {
          player.takeDamage(20, particleSystem);
          h.hitCooldown = 0.5;
        }
        if (h.hitCooldown > 0) h.hitCooldown -= dt;
      } else if (h.kind === 'DASH_LINE') {
        if (!h.active && h.timer <= 0.18) {
          h.active = true;
          sounds.playAirDash();
          // Teleport boss along dash line!
          b.x = h.x2;
          b.y = h.y2;
          const d = this.distToSegment(px, py, h.x1, h.y1, h.x2, h.y2);
          if (d < 42) {
            player.takeDamage(24, particleSystem);
          }
          particleSystem.addSparks(b.x, b.y, 24, '#ff2a85');
        }
      }

      if (h.timer <= 0) {
        b.hazards.splice(i, 1);
      }
    }

    // State Machine Execution
    b.stateTimer -= dt;
    b.homeY = cameraY + 200;
    const prevX = b.x;

    if (b.state === 'PATROL') {
      b.coreExposed = false;
      b.activeWarning = '';
      b.strafeTimer += dt * (1.2 + b.phase * 0.35);
      const targetX = (screenW / 2) + Math.sin(b.strafeTimer) * (screenW * 0.34);
      b.x += (targetX - b.x) * 3.2 * dt;
      b.y += (b.homeY - b.y) * 2.8 * dt;

      if (b.stateTimer <= 0) {
        // Cycle through Boss's 3 distinct signature methods!
        const nextMethod = b.attackIndex % 3;
        b.attackIndex++;
        b.pendingAttack = nextMethod === 0 ? 'ATTACK_A' : (nextMethod === 1 ? 'ATTACK_B' : 'ATTACK_C');
        b.state = 'TELEGRAPH';
        b.stateTimer = Math.max(0.55, 0.9 - b.phase * 0.14);
        b.activeWarning = `⚠ INCOMING: ${b.methods[nextMethod]}`;
        sounds.playBossTelegraph();
        particleSystem.addFloatingText(b.x, b.y - 54, b.methods[nextMethod], '#ffaa00', 16);
      }
    } else if (b.state === 'TELEGRAPH') {
      b.y += (b.homeY - b.y) * 3 * dt;
      if (b.stateTimer <= 0) {
        b.state = b.pendingAttack;
        this.enterAttackState(b, player, cameraY, screenW, enemyManager, particleSystem);
      }
    } else if (b.state === 'STUNNED') {
      b.coreExposed = (b.sector === 2);
      b.activeWarning = b.coreExposed ? '★ CORE EXPOSED — 2X CRIT DAMAGE! ★' : 'RECOVERING...';
      b.y += (b.homeY + 25 - b.y) * 3 * dt;
      if (b.stateTimer <= 0) {
        b.coreExposed = false;
        b.state = 'PATROL';
        b.stateTimer = 1.1;
      }
    } else {
      // Active Attack States A, B, C
      this.updateActiveAttack(b, dt, player, cameraY, screenW, enemyManager, particleSystem);
      if (b.stateTimer <= 0) {
        // Titan-Core exposes weakpoint after Sweeping Beam (ATTACK_B)!
        if (b.sector === 2 && b.state === 'ATTACK_B') {
          b.state = 'STUNNED';
          b.stateTimer = 2.1;
        } else {
          b.state = 'PATROL';
          b.stateTimer = Math.max(0.85, 1.5 - b.phase * 0.25);
        }
      }
    }

    b.vx = (b.x - prevX) / Math.max(0.001, dt);
    b.tilt = Math.max(-0.22, Math.min(0.22, b.vx * 0.0005));
  }

  enterAttackState(b, player, cameraY, screenW, enemyManager, particleSystem) {
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    b.fireSubTimer = 0;

    if (b.sector === 1) {
      // VALKYRIE-9
      if (b.state === 'ATTACK_A') { b.stateTimer = 2.2; }
      else if (b.state === 'ATTACK_B') { b.stateTimer = 1.4; }
      else {
        // ATTACK_C: Low-Pass Dive-Bomb Sweep
        b.stateTimer = 1.8;
        b.diveDir = b.x < screenW / 2 ? 1 : -1;
      }
    } else if (b.sector === 2) {
      // TITAN-CORE
      if (b.state === 'ATTACK_A') { b.stateTimer = 2.0; }
      else if (b.state === 'ATTACK_B') {
        // Sweeping Horizontal Laser Beam
        b.stateTimer = 2.1;
        b.hazards.push({
          kind: 'BEAM_SWEEP',
          angle: Math.PI * 0.25,
          sweepSpeed: 0.78 * (b.phase >= 2 ? 1.2 : 1.0),
          timer: 2.0,
          active: true,
          color: '#ff6600'
        });
      } else {
        // EMP Shockwave + Escort Drones
        b.stateTimer = 1.2;
        sounds.playExplosion(true);
        particleSystem.addExplosion(b.x, b.y, true);
        if (enemyManager.enemies.length < 4) {
          enemyManager.spawnEnemyDirect('DRONE', 2, b.x - 90, b.y + 40);
          enemyManager.spawnEnemyDirect('DRONE', 2, b.x + 90, b.y + 40);
        }
      }
    } else if (b.sector === 3) {
      // STRATOS-X
      if (b.state === 'ATTACK_A') {
        // Hypersonic Dash-Slash
        b.stateTimer = 1.4;
        const destX = b.x < screenW / 2 ? screenW - 140 : 140;
        const destY = Math.min(cameraY + 460, Math.max(cameraY + 130, py));
        b.hazards.push({
          kind: 'DASH_LINE',
          x1: b.x, y1: b.y,
          x2: destX, y2: destY,
          timer: 0.65,
          active: false,
          color: '#ff2a85'
        });
      } else if (b.state === 'ATTACK_B') { b.stateTimer = 2.1; b.spiralAngle = 0; }
      else { b.stateTimer = 1.5; }
    } else if (b.sector === 4) {
      // EXOSPHERE-1
      if (b.state === 'ATTACK_A') {
        // Vertical Orbital Ion Pillars
        b.stateTimer = 2.0;
        const count = b.phase >= 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const laneX = 110 + ((screenW - 220) / (count - 1)) * i + (Math.random() * 40 - 20);
          b.hazards.push({
            kind: 'ION_PILLAR',
            x: laneX,
            yTop: cameraY,
            width: 54,
            timer: 1.75,
            activeDuration: 0.75,
            active: false,
            color: '#00f0ff'
          });
        }
      } else if (b.state === 'ATTACK_B') { b.stateTimer = 2.0; }
      else {
        // Seeker Drone Wave
        b.stateTimer = 1.3;
        if (enemyManager.enemies.length < 5) {
          enemyManager.spawnEnemyDirect('KAMIKAZE_DRONE', 3, b.x - 100, b.y + 50);
          enemyManager.spawnEnemyDirect('JETPACK_INTERCEPTOR', 3, b.x + 100, b.y + 50);
        }
      }
    } else {
      // SECTOR 5: AETHELRED-PRIME (Final Sovereign)
      if (b.state === 'ATTACK_A') {
        // Tyrant Dual Ion Sweep
        b.stateTimer = 2.2;
        b.hazards.push({
          kind: 'BEAM_SWEEP',
          angle: Math.PI * 0.2,
          sweepSpeed: 0.9,
          timer: 2.1,
          active: true,
          color: '#ff2a4b'
        });
      } else if (b.state === 'ATTACK_B') {
        b.stateTimer = 1.8;
      } else {
        // Thermal Surge Orbital Pillars
        b.stateTimer = 2.1;
        for (let i = 0; i < 4; i++) {
          b.hazards.push({
            kind: 'ION_PILLAR',
            x: 100 + ((screenW - 200) / 3) * i,
            yTop: cameraY,
            width: 58,
            timer: 1.8,
            activeDuration: 0.8,
            active: false,
            color: '#ff4400'
          });
        }
      }
    }
  }

  updateActiveAttack(b, dt, player, cameraY, screenW, enemyManager, particleSystem) {
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    b.fireSubTimer -= dt;

    if (b.sector === 1) {
      // VALKYRIE-9
      if (b.state === 'ATTACK_A') {
        b.strafeTimer += dt * 2.2;
        b.x = (screenW / 2) + Math.sin(b.strafeTimer) * (screenW * 0.36);
        if (b.fireSubTimer <= 0) {
          b.fireSubTimer = b.phase >= 2 ? 0.14 : 0.2;
          const a = Math.atan2(py - b.y, px - b.x) + (Math.random() * 0.12 - 0.06);
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y + 30,
            vx: Math.cos(a) * 480, vy: Math.sin(a) * 480,
            radius: 4.5, damage: 10, color: '#ff2a4b'
          });
          sounds.playShoot('RIFLE');
        }
      } else if (b.state === 'ATTACK_B') {
        if (b.fireSubTimer <= 0) {
          b.fireSubTimer = 0.65;
          for (const side of [-48, 48]) {
            const a = Math.atan2(py - b.y, px - (b.x + side));
            enemyManager.enemyBullets.push({
              x: b.x + side, y: b.y + 24,
              vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
              radius: 7, damage: 22, color: '#ff9500',
              homing: true, shootable: true, life: 4.2
            });
          }
          sounds.playShoot('RPG');
        }
      } else if (b.state === 'ATTACK_C') {
        // Low-pass dive-bomb + Phase 2 Napalm drops
        b.x = Math.max(90, Math.min(screenW - 90, b.x + (b.diveDir || 1) * 340 * dt));
        b.y += ((cameraY + 310) - b.y) * 3.5 * dt;
        if (b.fireSubTimer <= 0) {
          b.fireSubTimer = b.phase >= 2 ? 0.24 : 0.4;
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y + 36,
            vx: 0, vy: 180, gravity: 480,
            radius: 6.5, damage: 18, color: '#ff5500'
          });
        }
      }
    } else if (b.sector === 2) {
      // TITAN-CORE
      if (b.state === 'ATTACK_A' && b.fireSubTimer <= 0) {
        b.fireSubTimer = b.phase >= 2 ? 0.38 : 0.55;
        for (const spread of [-140, 0, 140]) {
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y - 25,
            vx: spread + (px - b.x) * 0.45, vy: -260,
            gravity: 640, radius: 7, damage: 18, color: '#ff8800'
          });
        }
        sounds.playShoot('RPG');
      }
    } else if (b.sector === 3) {
      // STRATOS-X
      if (b.state === 'ATTACK_B' && b.fireSubTimer <= 0) {
        b.fireSubTimer = 0.14;
        b.spiralAngle = (b.spiralAngle || 0) + 0.45;
        const arms = b.phase >= 2 ? 6 : 4;
        for (let k = 0; k < arms; k++) {
          const a = b.spiralAngle + (k / arms) * Math.PI * 2;
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y,
            vx: Math.cos(a) * 360, vy: Math.sin(a) * 360,
            radius: 4.5, damage: 12, color: '#ff2a85'
          });
        }
      } else if (b.state === 'ATTACK_C' && b.fireSubTimer <= 0) {
        b.fireSubTimer = 0.45;
        const baseA = Math.atan2(py - b.y, px - b.x);
        for (const off of [-0.14, 0, 0.14]) {
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y + 18,
            vx: Math.cos(baseA + off) * 760, vy: Math.sin(baseA + off) * 760,
            radius: 5, damage: 16, color: '#00f0ff', isSniper: true
          });
        }
        sounds.playShoot('RAILGUN');
      }
    } else if (b.sector === 4) {
      // EXOSPHERE-1
      b.strafeTimer += dt * 1.4;
      b.x = (screenW / 2) + Math.sin(b.strafeTimer) * (screenW * 0.30);
      if (b.state === 'ATTACK_B' && b.fireSubTimer <= 0) {
        b.fireSubTimer = 0.25;
        for (let k = 0; k < 5; k++) {
          const a = Math.PI * 0.2 + (k / 4) * Math.PI * 0.6;
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y + 40,
            vx: Math.cos(a) * 420, vy: Math.sin(a) * 420,
            radius: 5.5, damage: 15, color: '#00f0ff'
          });
        }
        sounds.playShoot('RIFLE');
      }
    } else {
      // SECTOR 5: AETHELRED-PRIME
      b.strafeTimer += dt * (1.5 + b.phase * 0.3);
      b.x = (screenW / 2) + Math.sin(b.strafeTimer) * (screenW * 0.34);
      if (b.state === 'ATTACK_B' && b.fireSubTimer <= 0) {
        b.fireSubTimer = 0.42;
        const a = Math.atan2(py - b.y, px - b.x);
        for (const off of [-0.24, 0, 0.24]) {
          enemyManager.enemyBullets.push({
            x: b.x, y: b.y + 30,
            vx: Math.cos(a + off) * 320, vy: Math.sin(a + off) * 320,
            radius: 6.5, damage: 20, color: '#ff2a4b',
            homing: off === 0, shootable: off === 0, life: 4.0
          });
        }
        sounds.playShoot('RPG');
      }
    }
  }

  distToSegment(cx, cy, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(cx - x1, cy - y1);
    let t = ((cx - x1) * dx + (cy - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy));
  }

  render(ctx, cameraY) {
    const b = this.boss;
    if (!b) return;
    const screenY = b.y - cameraY;

    // 1. Render Active Hazards (Sweeping Lasers, Ion Pillars, Dash Telegraph Lines)
    for (const h of b.hazards) {
      ctx.save();
      if (h.kind === 'BEAM_SWEEP') {
        const x1 = b.x, y1 = screenY + 20;
        const x2 = x1 + Math.cos(h.angle) * 950;
        const y2 = y1 + Math.sin(h.angle) * 950;
        ctx.strokeStyle = h.color;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = 22;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      } else if (h.kind === 'ION_PILLAR') {
        const screenH = window.innerHeight || 900;
        if (!h.active) {
          // Pulsing vertical warning lane before strike!
          const pulse = 0.4 + 0.4 * Math.sin(Date.now() * 0.025);
          ctx.fillStyle = `rgba(255, 42, 75, ${0.18 * pulse})`;
          ctx.fillRect(h.x - h.width / 2, 0, h.width, screenH);
          ctx.strokeStyle = h.color;
          ctx.setLineDash([10, 8]);
          ctx.lineWidth = 2;
          ctx.strokeRect(h.x - h.width / 2, 0, h.width, screenH);
        } else {
          ctx.fillStyle = h.color;
          ctx.shadowColor = h.color;
          ctx.shadowBlur = 24;
          ctx.globalAlpha = 0.78;
          ctx.fillRect(h.x - h.width / 2, 0, h.width, screenH);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.9;
          ctx.fillRect(h.x - h.width * 0.18, 0, h.width * 0.36, screenH);
        }
      } else if (h.kind === 'DASH_LINE') {
        ctx.strokeStyle = h.color;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = h.active ? 16 : 3;
        ctx.setLineDash(h.active ? [] : [12, 8]);
        ctx.beginPath();
        ctx.moveTo(h.x1, h.y1 - cameraY);
        ctx.lineTo(h.x2, h.y2 - cameraY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Render Stratos-X Holo-Decoy Twin
    if (b.holoDecoy) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      sprites.drawBoss(ctx, { ...b, x: b.holoDecoy.x, y: b.holoDecoy.y, phase: 1 }, b.holoDecoy.y - cameraY);
      ctx.restore();
    }

    // 3. Render Main Boss Sprite
    sprites.drawBoss(ctx, b, screenY);

    // 4. Render Orbiting Shield Nodes (Exosphere-1 / Aethelred-Prime)
    if (b.shieldNodes && b.shieldNodes.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.x, screenY, 108, 70, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (const n of b.shieldNodes) {
        const ny = n.y - cameraY;
        ctx.fillStyle = n.hitFlash > 0 ? '#ffffff' : '#00f0ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(n.x, ny, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Boss Overhead Status & Warning Tag (clamped safely below top HUD bar)
    if (b.activeWarning) {
      const warnY = Math.max(122, screenY - b.height / 2 - 22);
      ctx.save();
      ctx.font = '900 11px Orbitron, sans-serif';
      ctx.fillStyle = b.coreExposed ? '#ffd700' : '#ffaa00';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6;
      ctx.textAlign = 'center';
      ctx.fillText(b.activeWarning, b.x, warnY);
      ctx.restore();
    }
  }
}
