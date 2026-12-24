import { assets } from '../assets/AssetLoader.js';
import { sprites } from '../assets/SpriteManager.js';
import { sounds } from '../audio/SoundEffects.js';
import { music } from '../audio/MusicEngine.js';
import { ACROBATICS } from './Constants.js';
import { Player } from './Player.js';
import { PlatformManager } from './PlatformManager.js';
import { WeaponManager } from '../combat/Weapons.js';
import { EnemyManager } from '../combat/Enemies.js';
import { ParticleSystem } from '../juice/ParticleSystem.js';
import { ComboManager } from '../juice/ComboManager.js';
import { InteractiveBackground } from '../juice/InteractiveBackground.js';
import { PostProcessing } from '../juice/PostProcessing.js';
import { CutsceneManager } from '../story/CutsceneManager.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.width = window.innerWidth || 1024;
    this.height = window.innerHeight || 768;

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.player = new Player(this.width);
    this.platforms = new PlatformManager();
    this.weapons = new WeaponManager();
    this.enemies = new EnemyManager();
    this.particles = new ParticleSystem();
    this.combos = new ComboManager();
    this.interactiveBg = new InteractiveBackground(document.getElementById('interactive-bg-wrap'));
    this.postProcessing = new PostProcessing(this.canvas);
    this.cutscenes = new CutsceneManager(this);
    this.music = music;

    this.particles.shakeMultiplier = this.postProcessing.settings.shakeMultiplier;

    // Single-owner Hit-Stop timer (real-time deadline so overlapping hits never desync time)
    this.hitStopTimer = 0;

    this.state = 'MENU';
    this.score = 0;
    this.highScore = parseInt(localStorage.getItem('wartower_highscore') || '0', 10);
    this.highFloor = parseInt(localStorage.getItem('wartower_highfloor') || '0', 10);
    this.unlockedCheckpoint = parseInt(localStorage.getItem('wartower_checkpoint') || '0', 10);

    this.cameraY = this.player.y - (this.height * 0.65);
    this.dangerY = 1400;
    this.dangerSpeed = 35;
    this.dangerPaused = true;
    this.currentCheckpointFloor = 0;
    this.fluidTime = 0;
    this.initFluidBubbles();

    this.defeatedBosses = new Set();
    this.announcedSectors = new Set();

    this.keys = {};
    this.mouse = {
      canvasX: this.width / 2,
      canvasY: this.height / 2,
      leftDown: false,
      rightDown: false,
      middleDown: false
    };

    this.setupInputs();
    this.setupComboCallbacks();
    this.setupDebugHooks();
    this.updateMenuStats();
  }

  triggerHitStop(duration = ACROBATICS.HITSTOP_MEDIUM) {
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  setupDebugHooks() {
    window.__GAME_DEBUG__ = {
      getState: () => ({
        state: this.state,
        score: this.score,
        highFloor: this.highFloor,
        floor: this.player ? this.player.highestFloor : 0,
        lastLandedFloor: this.player ? this.player.lastLandedFloor : 0,
        hp: this.player ? this.player.hp : 0,
        adrenaline: this.player ? this.player.adrenaline : 0,
        playerAction: this.player ? this.player.currentAction : 'NONE',
        playerPos: this.player ? { x: Math.round(this.player.x), y: Math.round(this.player.y), vx: Math.round(this.player.vx), vy: Math.round(this.player.vy) } : null,
        isDashing: !!(this.player && this.player.isDashing),
        isSliding: !!(this.player && this.player.isSliding),
        isGrappling: !!(this.player && this.player.isGrappling),
        isInvulnerable: !!(this.player && this.player.isInvulnerable),
        dashCooldown: this.player ? this.player.dashCooldown : 0,
        weapon: this.weapons ? this.weapons.currentWeapon.id : 'RIFLE',
        enemyCount: this.enemies ? this.enemies.enemies.length : 0,
        enemies: this.enemies ? this.enemies.enemies.map((e) => ({
          type: e.type,
          tier: e.tier,
          hp: e.hp,
          maxHp: e.maxHp,
          overshield: e.overshield,
          aiState: e.aiState
        })) : [],
        dyingEffectsCount: this.enemies ? this.enemies.dyingEffects.length : 0,
        totalKills: this.enemies ? this.enemies.totalKills : 0,
        comboCount: this.combos ? this.combos.comboCount : 0,
        boss: this.enemies && this.enemies.boss ? {
          id: this.enemies.boss.id,
          name: this.enemies.boss.name,
          sector: this.enemies.boss.sector,
          hp: this.enemies.boss.hp,
          maxHp: this.enemies.boss.maxHp,
          phase: this.enemies.boss.phase,
          state: this.enemies.boss.state,
          shieldNodes: this.enemies.boss.shieldNodes ? this.enemies.boss.shieldNodes.length : 0,
          activeWarning: this.enemies.boss.activeWarning,
          hazardsCount: this.enemies.boss.hazards ? this.enemies.boss.hazards.length : 0
        } : null,
        activeCutscene: this.cutscenes && this.cutscenes.activeCutscene ? this.cutscenes.activeCutscene.id : null,
        cutsceneBeat: this.cutscenes ? this.cutscenes.beatIndex : 0,
        activeRadio: this.cutscenes && this.cutscenes.activeRadio ? this.cutscenes.activeRadio.text : null,
        assetsLoaded: assets.loaded
      }),
      startMission: (floor = 0, skipIntro = true) => {
        this.startMission(floor, { skipIntro });
      },
      warpToFloor: (floor) => {
        this.startMission(floor, { skipIntro: true });
      },
      spawnEnemy: (type, tier = 1, offsetX = 0, offsetY = -120) => {
        const px = this.player.x + offsetX;
        const py = this.player.y + offsetY;
        const plat = this.platforms.platforms.find((p) => p.floor === this.player.lastLandedFloor) || this.platforms.platforms[0];
        return this.enemies.spawnEnemyDirect(type, tier, px, py, plat);
      },
      spawnBoss: (sectorNum = 1, withIntro = false) => {
        const floor = sectorNum * 50;
        this.enemies.reset();
        this.defeatedBosses.delete(floor);
        this.enemies.spawnCheckpointBoss(floor, this.cameraY, this.width);
        this.music.setState('BOSS');
        if (withIntro) {
          this.cutscenes.play(`BOSS_INTRO_${sectorNum}`, () => {
            this.state = 'PLAYING';
          });
        }
        return this.enemies.boss;
      },
      damageBoss: (amount) => {
        if (!this.enemies.boss) return null;
        if (this.enemies.boss.shieldNodes && this.enemies.boss.shieldNodes.length > 0) {
          this.enemies.boss.shieldNodes = [];
        }
        const res = this.enemies.bossController.damageBoss(amount, this.particles);
        if (res.killed) this.killBoss();
        return res;
      },
      triggerCutscene: (id) => {
        return this.cutscenes.play(id, () => {
          this.state = 'PLAYING';
        });
      },
      triggerRadioComm: (floor) => {
        this.cutscenes.checkFloorComms(floor);
      },
      setGodMode: (enabled) => {
        if (this.player) this.player.godMode = !!enabled;
      },
      setWeapon: (weaponKey) => {
        this.weapons.setWeapon(weaponKey);
        this.updateHUD();
      },
      clearEnemies: () => {
        this.enemies.enemies = [];
        this.enemies.enemyBullets = [];
      },
      stepFrames: (count = 10) => {
        for (let i = 0; i < count; i++) {
          this.update(1 / 60);
        }
        this.render();
      }
    };
  }

  resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);
  }

  initFluidBubbles() {
    this.fluidBubbles = [];
    for (let i = 0; i < 28; i++) {
      this.fluidBubbles.push({
        x: Math.random() * (this.width || 1024),
        relDepth: 20 + Math.random() * 220,
        radius: 2 + Math.random() * 4.5,
        speed: 22 + Math.random() * 38,
        wobble: Math.random() * Math.PI * 2
      });
    }
  }

  setupInputs() {
    window.addEventListener('keydown', (e) => {
      sounds.init();
      this.music.init();

      if (this.state === 'CUTSCENE') return;

      if (e.code === 'Space') {
        e.preventDefault();
      }

      this.keys[e.code] = true;

      if ((e.code === 'Escape' || e.code === 'KeyP') && (this.state === 'PLAYING' || this.state === 'SETTINGS')) {
        e.preventDefault();
        this.toggleSettingsModal();
        return;
      }

      if (e.code === 'Space' && this.state === 'MENU') {
        const dossier = document.getElementById('dossier-modal');
        const tutorial = document.getElementById('tutorial-modal');
        if ((dossier && dossier.classList.contains('active')) || (tutorial && tutorial.classList.contains('active'))) {
          return;
        }
        this.startMission(0);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') e.preventDefault();
      this.keys[e.code] = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.canvasX = e.clientX - rect.left;
      this.mouse.canvasY = e.clientY - rect.top;

      const crosshair = document.getElementById('custom-crosshair');
      if (crosshair) {
        crosshair.style.left = `${e.clientX}px`;
        crosshair.style.top = `${e.clientY}px`;
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      sounds.init();
      this.music.init();
      if (e.button === 0) this.mouse.leftDown = true;
      if (e.button === 1) { e.preventDefault(); this.mouse.middleDown = true; }
      if (e.button === 2) this.mouse.rightDown = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.leftDown = false;
      if (e.button === 1) this.mouse.middleDown = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  toggleSettingsModal() {
    const modal = document.getElementById('tutorial-modal');
    if (!modal) return;
    if (this.state === 'SETTINGS') {
      modal.classList.remove('active');
      this.state = 'PLAYING';
      this.canvas.focus();
    } else if (this.state === 'PLAYING') {
      this.state = 'SETTINGS';
      modal.classList.add('active');
    }
  }

  setupComboCallbacks() {
    this.combos.onComboChange = (info) => {
      const display = document.getElementById('combo-display');
      const text = document.getElementById('combo-text');
      const mult = document.getElementById('combo-multiplier');
      const bar = document.getElementById('combo-timer-bar');
      const badge = document.getElementById('combo-rank-badge');
      const letter = document.getElementById('combo-rank-letter');

      if (!display) return;

      if (info.isActive && info.count > 0) {
        display.classList.add('active');
        const rankLetter = info.rank ? (info.rank.rank || 'D') : 'D';
        const rankColor = info.rank ? info.rank.color : '#cd7f32';
        const rankTitle = info.rank ? info.rank.label : 'CYBER COMBAT';

        text.innerText = info.rank ? info.rank.label : `${info.count} FLOORS!`;
        if (info.rank) text.style.color = rankColor;
        mult.innerText = `COMBO x${info.count}`;
        bar.style.width = `${info.timerPct * 100}%`;

        const titleEl = document.getElementById('combo-rank-capsule-title');
        if (titleEl) {
          titleEl.innerText = rankTitle;
          titleEl.style.color = rankColor;
        }

        if (badge && letter) {
          letter.innerText = rankLetter;
          // Responsive rank sizing so SS and SSS never overflow shield badge!
          letter.dataset.len = String(rankLetter.length);
          badge.style.borderColor = rankColor;
          badge.style.boxShadow = `0 0 25px ${rankColor}`;
        }
      } else {
        display.classList.remove('active');
      }
    };

    this.combos.onComboEnd = (result) => {
      if (result.bonusScore > 0) {
        this.score += result.bonusScore;
        this.particles.addFloatingText(
          this.player.x + this.player.width / 2,
          this.player.y - 25,
          `+${result.bonusScore} COMBO BONUS!`,
          '#ffd700',
          24
        );
      }
    };
  }

  startMission(startingFloor = 0, options = {}) {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    this.canvas.focus();

    sounds.init();
    this.music.init();
    sprites.init();
    this.hitStopTimer = 0;
    this.score = startingFloor > 0 ? startingFloor * 500 : 0;

    const startingSector = Math.min(5, Math.floor(startingFloor / 50) + 1);
    this.music.setSector(startingSector);
    this.music.setState('PLAYING');

    this.defeatedBosses.clear();
    this.announcedSectors.clear();
    if (startingFloor >= 50) this.announcedSectors.add(1);
    if (startingFloor >= 100) this.announcedSectors.add(2);
    if (startingFloor >= 150) this.announcedSectors.add(3);
    if (startingFloor >= 200) this.announcedSectors.add(4);

    this.player.reset(this.width, startingFloor);
    this.player.x = this.width / 2 - this.player.width / 2;
    this.platforms.reset(startingFloor);
    this.weapons.setWeapon(startingFloor >= 100 ? 'RAILGUN' : (startingFloor >= 50 ? 'RPG' : 'RIFLE'));
    this.enemies.reset();
    this.combos.reset();
    this.cutscenes.resetRunComms();

    this.postProcessing.addShockwave(
      this.player.x + this.player.width / 2,
      this.player.y + this.player.height,
      180,
      '#00f0ff',
      0.45
    );

    this.cameraY = this.player.y - (this.height * 0.65);
    this.currentCheckpointFloor = startingFloor;
    this.dangerPaused = true;
    this.dangerY = this.cameraY + this.height + 400;
    this.dangerSpeed = 35 + Math.min(160, startingFloor * 1.6);

    const dangerWarning = document.getElementById('danger-warning');
    if (dangerWarning) dangerWarning.style.display = 'none';
    const bossHud = document.getElementById('boss-hud');
    if (bossHud) bossHud.classList.add('hidden');

    document.getElementById('main-menu').classList.remove('active');
    document.getElementById('game-over-modal').classList.remove('active');
    const dossier = document.getElementById('dossier-modal');
    if (dossier) dossier.classList.remove('active');

    // Play Campaign Prologue Cutscene on first fresh Floor-0 deployment!
    const shouldPlayIntro = startingFloor === 0 && !options.skipIntro && !this.cutscenes.introSeen;
    if (shouldPlayIntro) {
      this.cutscenes.play('INTRO', () => {
        this.state = 'PLAYING';
      });
    } else {
      this.state = 'PLAYING';
    }

    this.updateHUD();
  }

  gameOver() {
    this.state = 'GAMEOVER';
    this.music.setState('GAMEOVER');
    sounds.playExplosion(true);
    this.particles.addExplosion(this.player.x + 16, this.player.y + 20, true);
    this.postProcessing.triggerAberration(1.0, 0.65);
    this.postProcessing.addShockwave(this.player.x + 16, this.player.y + 20, 380, '#ff1a3b', 0.6);

    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('wartower_highscore', this.highScore.toString());
    }
    if (this.player.highestFloor > this.highFloor) {
      this.highFloor = this.player.highestFloor;
      localStorage.setItem('wartower_highfloor', this.highFloor.toString());
    }

    document.getElementById('final-floor').innerText = `FLOOR ${this.player.highestFloor}`;
    document.getElementById('final-score').innerText = this.score.toLocaleString();
    document.getElementById('final-kills').innerText = this.enemies.totalKills.toString();
    document.getElementById('final-combo').innerText = `x${this.combos.comboCount || 0}`;

    document.getElementById('game-over-modal').classList.add('active');
    this.updateMenuStats();
  }

  updateMenuStats() {
    const hf = document.getElementById('menu-high-floor');
    const hs = document.getElementById('menu-high-score');
    if (hf) hf.innerText = `FL-${this.highFloor.toString().padStart(3, '0')}`;
    if (hs) hs.innerText = `${this.highScore.toLocaleString()} PTS`;

    const btnStartCp = document.getElementById('btn-start-checkpoint');
    const btnRestartCp = document.getElementById('btn-restart-checkpoint');
    const menuCpStat = document.getElementById('menu-checkpoint-stat');

    if (this.unlockedCheckpoint >= 50) {
      if (btnStartCp) {
        btnStartCp.style.display = 'flex';
        const txt = btnStartCp.querySelector('.checkpoint-target-text');
        if (txt) txt.innerText = `FL-${this.unlockedCheckpoint}`;
      }
      if (btnRestartCp) {
        btnRestartCp.style.display = 'flex';
        const txt = btnRestartCp.querySelector('.checkpoint-target-text');
        if (txt) txt.innerText = `FL-${this.unlockedCheckpoint}`;
      }
      if (menuCpStat) {
        menuCpStat.style.display = 'inline';
        menuCpStat.innerText = `CHECKPOINT: FL-${this.unlockedCheckpoint}`;
      }
    } else {
      if (btnStartCp) btnStartCp.style.display = 'none';
      if (btnRestartCp) btnRestartCp.style.display = 'none';
      if (menuCpStat) menuCpStat.style.display = 'none';
    }
  }

  update(dt) {
    this.lastDt = dt;

    // Always advance Cutscene typewriter & Radio Comms in real time
    if (this.cutscenes) {
      this.cutscenes.update(dt);
    }

    if (this.state !== 'PLAYING') {
      this.particles.update(dt, this.platforms.platforms);
      this.postProcessing.update(dt, this.player);
      if (this.interactiveBg) {
        this.interactiveBg.update(
          this.cameraY,
          this.player ? this.player.highestFloor : 0,
          0,
          0,
          dt
        );
      }
      return;
    }

    // Single-owner Hit-Stop freeze: shake & post-processing keep decaying in real time!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.particles.update(dt * 0.25, this.platforms.platforms);
      this.postProcessing.update(dt, this.player);
      return;
    }

    const effectiveDt = this.player.isOverdrive ? dt * 0.5 : dt;

    this.fluidTime = (this.fluidTime || 0) + effectiveDt;
    if (this.fluidBubbles) {
      for (const b of this.fluidBubbles) {
        b.relDepth -= b.speed * effectiveDt;
        b.wobble += effectiveDt * 3.8;
        b.x += Math.sin(b.wobble) * 14 * effectiveDt;
        if (b.relDepth <= 0) {
          b.relDepth = 180 + Math.random() * 120;
          b.x = Math.random() * this.width;
        }
      }
    }

    const playerScreenY = this.player.y - this.cameraY;
    const playerScreenX = this.player.x + this.player.width / 2;
    this.player.aimAngle = Math.atan2(
      this.mouse.canvasY - playerScreenY,
      this.mouse.canvasX - playerScreenX
    );

    this.player.handleInput(this.keys, this.mouse, effectiveDt);

    if (this.mouse.leftDown && this.weapons.canFire()) {
      const recoil = this.weapons.shoot(
        this.player.x + this.player.width / 2,
        this.player.y + this.player.height / 2,
        this.player.aimAngle,
        this.particles
      );
      this.player.applyRecoil(recoil.rx, recoil.ry);
      if (this.interactiveBg) {
        this.interactiveBg.triggerWeaponFire(this.weapons.currentWeapon.id);
      }
    }

    // Pass enemies & boss to Player for Grapple Zip-Hook targeting!
    this.player.update(
      effectiveDt,
      this.platforms.platforms,
      this.cameraY,
      this.particles,
      this.combos,
      this.width,
      this.enemies.enemies,
      this.enemies.boss
    );
    this.platforms.update(effectiveDt, this.cameraY, this.player);

    // Live Non-Blocking Radio Comms check
    this.cutscenes.checkFloorComms(this.player.highestFloor);

    // Checkpoint Claim & Multi-Phase Sector Boss Engagement (FL 50, 100, 150, 200, 250)
    if (this.player.reachedCheckpoint) {
      const cpFloor = this.player.reachedCheckpoint;
      this.player.reachedCheckpoint = null;
      if (cpFloor > this.unlockedCheckpoint) {
        this.unlockedCheckpoint = cpFloor;
        localStorage.setItem('wartower_checkpoint', this.unlockedCheckpoint.toString());
      }
      this.currentCheckpointFloor = cpFloor;
      this.dangerPaused = true;
      this.dangerY = this.cameraY + this.height + 600;
      this.score += 2500;
      this.particles.addFloatingText(
        this.player.x + this.player.width / 2,
        this.player.y - 40,
        `★ CHECKPOINT FL-${cpFloor} REACHED ★`,
        '#00f0ff',
        22
      );
      this.updateMenuStats();

      const sectorNum = Math.round(cpFloor / 50);
      if (cpFloor > 0 && cpFloor % 50 === 0 && sectorNum <= 5 && !this.defeatedBosses.has(cpFloor)) {
        this.enemies.spawnCheckpointBoss(cpFloor, this.cameraY, this.width);
        this.music.setState('BOSS');
        this.postProcessing.addShockwave(this.width / 2, this.cameraY + 160, 420, '#ff2a4b', 0.8);
        this.postProcessing.triggerAberration(0.85, 0.5);

        // Invoke live Boss Arrival Cutscene!
        this.cutscenes.play(`BOSS_INTRO_${sectorNum}`, () => {
          this.state = 'PLAYING';
        });
      }
    }

    if (this.enemies.boss) {
      this.dangerPaused = true;
      this.dangerY = this.cameraY + this.height + 600;
    } else if (this.dangerPaused && this.player.highestFloor > this.currentCheckpointFloor + 1) {
      this.dangerPaused = false;
      this.dangerY = this.cameraY + this.height + 250;
      this.particles.addFloatingText(
        this.player.x + this.player.width / 2,
        this.player.y - 30,
        'THERMAL THREAT ACTIVE!',
        '#ffaa00',
        18
      );
    }

    for (const plat of this.platforms.platforms) {
      if (!plat.enemiesSpawned && plat.floor > 1 && plat.type !== 'CHECKPOINT') {
        if (plat.y > this.cameraY - 850 && plat.y < this.cameraY + this.height + 200) {
          plat.enemiesSpawned = true;
          this.enemies.spawnForPlatform(plat);
        }
      }
    }

    this.weapons.update(effectiveDt, this.particles);
    this.enemies.update(effectiveDt, this.player, this.particles, this.cameraY, this.width);
    this.particles.update(effectiveDt, this.platforms.platforms);
    this.combos.update(effectiveDt);

    this.handleCollisions();

    const targetCameraY = this.player.y - (this.height * 0.65);
    if (targetCameraY < this.cameraY) {
      this.cameraY += (targetCameraY - this.cameraY) * 9 * effectiveDt;
    }

    if (!this.dangerPaused) {
      this.dangerSpeed = 35 + Math.min(160, this.player.highestFloor * 1.6);
      this.dangerY -= this.dangerSpeed * effectiveDt;
    }

    const dangerWarning = document.getElementById('danger-warning');
    if (dangerWarning) {
      const dangerDist = this.dangerY - (this.cameraY + this.height);
      dangerWarning.style.display = (!this.dangerPaused && dangerDist < 160) ? 'flex' : 'none';
    }

    if (!this.player.godMode && (this.player.hp <= 0 || (!this.dangerPaused && this.player.y > this.dangerY) || this.player.y > this.cameraY + this.height + 80)) {
      this.gameOver();
    }

    if (this.interactiveBg) {
      this.interactiveBg.update(
        this.cameraY,
        this.player ? this.player.highestFloor : 0,
        this.player ? this.player.adrenaline : 0,
        this.combos ? this.combos.comboCount : 0,
        effectiveDt
      );
    }

    this.postProcessing.update(effectiveDt, this.player);

    const currentElevation = this.player ? this.player.highestFloor : 0;
    const currentSector = Math.min(5, Math.floor(currentElevation / 50) + 1);
    this.music.setSector(currentSector);
    if (this.enemies.boss && this.music.state !== 'BOSS') {
      this.music.setState('BOSS');
    } else if (!this.enemies.boss && this.music.state === 'BOSS') {
      this.music.setState('PLAYING');
    }
    this.music.setAdrenaline(this.player.isOverdrive);
    this.music.setCombo(this.combos ? this.combos.comboCount : 0);

    this.updateCrosshairLock();
    this.updateHUD();
  }

  handleCollisions() {
    const px = this.player.x;
    const py = this.player.y;
    const pw = this.player.width;
    const ph = this.player.height;

    // 1. Supply Pickups
    for (const plat of this.platforms.platforms) {
      const handlePickup = (crateKey, crateProp, x, y) => {
        if (!crateKey || !plat.active) return;
        if (px + pw > x && px < x + 36 && py + ph > y && py < y + 32) {
          sounds.playCratePickup();
          if (crateKey === 'MEDKIT') {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
            this.particles.addFloatingText(px + pw / 2, py - 20, '+40 ARMOR', '#22c55e', 20);
            this.particles.addSparks(x + 18, y + 14, 16, '#22c55e');
          } else if (crateKey === 'AMMO' || crateKey === 'AMMO_BOX') {
            const res = this.weapons.addAmmo(12);
            if (res.replenished) {
              this.particles.addFloatingText(px + pw / 2, py - 20, `+AMMO (${this.weapons.ammo})`, '#ffaa00', 20);
              this.particles.addSparks(x + 18, y + 14, 16, '#ffaa00');
            } else {
              this.player.adrenaline = Math.min(this.player.maxAdrenaline, this.player.adrenaline + 35);
              this.score += 500;
              this.particles.addFloatingText(px + pw / 2, py - 20, '+OVERDRIVE SURGE!', '#00f0ff', 20);
              this.particles.addSparks(x + 18, y + 14, 16, '#00f0ff');
            }
          } else {
            this.weapons.setWeapon(crateKey);
            this.score += 250;
            this.particles.addFloatingText(px + pw / 2, py - 24, `${crateKey} EQUIPPED!`, '#ffd700', 22);
            this.particles.addSparks(x + 18, y + 14, 20, '#00f0ff');
          }
          plat[crateProp] = null;
        }
      };

      handlePickup(plat.hasCrate, 'hasCrate', plat.crateX, plat.crateY);
      if (plat.hasCrate2) {
        handlePickup(plat.hasCrate2, 'hasCrate2', plat.crate2X, plat.crate2Y);
      }
    }

    // 2. Head Stomp / Pogo
    for (let i = this.enemies.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies.enemies[i];
      if (
        px + pw > e.x &&
        px < e.x + e.width &&
        py + ph >= e.y &&
        py + ph <= e.y + 26 &&
        this.player.vy > 40
      ) {
        this.player.stompRebound(this.particles);
        this.triggerHitStop(ACROBATICS.HITSTOP_MEDIUM);
        this.postProcessing.addShockwave(e.x + e.width / 2, e.y + e.height / 2, 170, '#ffd700', 0.35);
        const dead = this.enemies.damageEnemy(e, 55);
        this.combos.addCombo(1, true);
        this.particles.addFloatingText(e.x + e.width / 2, e.y - 12, 'CRUSH STOMP!', '#ffd700', 20);

        if (dead) {
          this.killEnemy(e, i);
        }
      }
    }

    // 3A. Beams vs Hazards, Boss Shield Nodes, Boss & Enemies
    for (const b of this.weapons.beams) {
      if (b.hasCollided) continue;
      b.hasCollided = true;

      const distToSeg = (cx, cy, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1;
        const l2 = dx * dx + dy * dy;
        if (l2 === 0) return Math.hypot(cx - x1, cy - y1);
        let t = ((cx - x1) * dx + (cy - y1) * dy) / l2;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy));
      };

      for (const plat of this.platforms.platforms) {
        if (plat.type === 'HAZARD' && plat.active && !plat.isHazardDestroyed && plat.hp > 0) {
          const pcx = plat.x + plat.width / 2;
          const pcy = plat.y + plat.height / 2;
          if (distToSeg(pcx, pcy, b.x1, b.y1, b.x2, b.y2) < plat.width / 2 + 18) {
            plat.hp -= b.damage;
            this.particles.addSparks(pcx, pcy, 12, '#00f0ff');
            if (plat.hp <= 0) {
              plat.type = 'NORMAL';
              plat.isHazardDestroyed = true;
              sounds.playExplosion(false);
              this.particles.addExplosion(pcx, plat.y, false);
              this.particles.addFloatingText(pcx, plat.y - 12, 'SPIKES VAPORIZED! +150', '#00f0ff', 18);
              this.score += 150;
            }
          }
        }
      }

      if (this.enemies.boss) {
        const boss = this.enemies.boss;
        // Check Shield Nodes first
        if (boss.shieldNodes && boss.shieldNodes.length > 0) {
          for (let ni = boss.shieldNodes.length - 1; ni >= 0; ni--) {
            const node = boss.shieldNodes[ni];
            if (distToSeg(node.x, node.y, b.x1, b.y1, b.x2, b.y2) < 26) {
              node.hp -= b.damage;
              node.hitFlash = 0.14;
              this.particles.addSparks(node.x, node.y, 14, '#00f0ff');
              if (node.hp <= 0) {
                sounds.playExplosion(false);
                this.particles.addExplosion(node.x, node.y, false);
                boss.shieldNodes.splice(ni, 1);
                this.particles.addFloatingText(node.x, node.y - 16, 'SHIELD NODE DESTROYED!', '#00f0ff', 16);
              }
            }
          }
        }
        if (distToSeg(boss.x, boss.y, b.x1, b.y1, b.x2, b.y2) < boss.width / 2 + 20) {
          const res = this.enemies.bossController.damageBoss(b.damage, this.particles);
          this.particles.addSparks(boss.x, boss.y, 14, '#00f0ff');
          if (res.phaseBreak) {
            this.triggerHitStop(ACROBATICS.HITSTOP_LARGE);
            this.postProcessing.addShockwave(boss.x, boss.y, 380, '#ff2a4b', 0.6);
          }
          if (res.killed) this.killBoss();
        }
      }

      for (let ei = this.enemies.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies.enemies[ei];
        const ecx = e.x + e.width / 2;
        const ecy = e.y + e.height / 2;
        if (distToSeg(ecx, ecy, b.x1, b.y1, b.x2, b.y2) < Math.max(e.width, e.height) / 2 + 16) {
          const dead = this.enemies.damageEnemy(e, b.damage);
          this.particles.addSparks(ecx, ecy, 14, '#00f0ff');
          this.particles.addFloatingText(ecx, e.y - 16, `-${b.damage}`, '#00f0ff', 20);
          if (dead) this.killEnemy(e, ei);
        }
      }
    }

    // 3B. Projectiles vs Shootable Boss Missiles, Hazards, Shield Nodes, Boss & Enemies
    for (let pi = this.weapons.projectiles.length - 1; pi >= 0; pi--) {
      const proj = this.weapons.projectiles[pi];

      // Shoot down homing boss missiles mid-air!
      let hitMissile = false;
      for (let mbi = this.enemies.enemyBullets.length - 1; mbi >= 0; mbi--) {
        const eb = this.enemies.enemyBullets[mbi];
        if (!eb.shootable) continue;
        if (Math.hypot(proj.x - eb.x, proj.y - eb.y) < eb.radius + proj.radius + 10) {
          sounds.playExplosion(false);
          this.particles.addExplosion(eb.x, eb.y, false);
          this.particles.addFloatingText(eb.x, eb.y - 14, 'MISSILE INTERCEPTED! +300', '#00f0ff', 14);
          this.score += 300;
          this.enemies.enemyBullets.splice(mbi, 1);
          if (proj.type !== 'PLASMA') this.weapons.projectiles.splice(pi, 1);
          hitMissile = true;
          break;
        }
      }
      if (hitMissile && proj.type !== 'PLASMA') continue;

      // Destructible Hazard Spikes
      let hitHazard = false;
      for (const plat of this.platforms.platforms) {
        if (plat.type === 'HAZARD' && plat.active && !plat.isHazardDestroyed && plat.hp > 0) {
          if (proj.x >= plat.x && proj.x <= plat.x + plat.width && proj.y >= plat.y - 10 && proj.y <= plat.y + plat.height + 8) {
            plat.hp -= proj.damage;
            this.particles.addSparks(proj.x, proj.y, 8, '#ff2a4b');
            sounds.playWallKick();

            if (proj.type === 'ROCKET') {
              sounds.playExplosion(false);
              this.particles.addExplosion(plat.x + plat.width / 2, plat.y, false);
              this.postProcessing.addShockwave(plat.x + plat.width / 2, plat.y, 200, '#ff6600', 0.35);
            }

            if (plat.hp <= 0) {
              plat.type = 'NORMAL';
              plat.isHazardDestroyed = true;
              sounds.playExplosion(false);
              this.particles.addExplosion(plat.x + plat.width / 2, plat.y, false);
              this.postProcessing.addShockwave(plat.x + plat.width / 2, plat.y, 220, '#00f0ff', 0.4);
              this.particles.addFloatingText(plat.x + plat.width / 2, plat.y - 12, 'SPIKES DESTROYED! +150', '#00ff77', 18);
              this.score += 150;
              this.player.adrenaline = Math.min(this.player.maxAdrenaline, this.player.adrenaline + 15);
            }

            if (proj.type !== 'PLASMA') this.weapons.projectiles.splice(pi, 1);
            hitHazard = true;
            break;
          }
        }
      }
      if (hitHazard && proj.type !== 'PLASMA') continue;

      // Boss & Orbiting Shield Nodes
      if (this.enemies.boss) {
        const b = this.enemies.boss;
        let hitNode = false;
        if (b.shieldNodes && b.shieldNodes.length > 0) {
          for (let ni = b.shieldNodes.length - 1; ni >= 0; ni--) {
            const node = b.shieldNodes[ni];
            if (Math.hypot(proj.x - node.x, proj.y - node.y) < 20) {
              node.hp -= proj.damage;
              node.hitFlash = 0.14;
              this.particles.addSparks(node.x, node.y, 10, '#00f0ff');
              if (node.hp <= 0) {
                sounds.playExplosion(false);
                this.particles.addExplosion(node.x, node.y, false);
                b.shieldNodes.splice(ni, 1);
                this.triggerHitStop(ACROBATICS.HITSTOP_MEDIUM);
                this.particles.addFloatingText(node.x, node.y - 16, 'SHIELD NODE DOWN!', '#00f0ff', 16);
              }
              if (proj.type !== 'PLASMA') this.weapons.projectiles.splice(pi, 1);
              hitNode = true;
              break;
            }
          }
        }
        if (hitNode && proj.type !== 'PLASMA') continue;

        if (
          proj.x >= b.x - b.width / 2 &&
          proj.x <= b.x + b.width / 2 &&
          proj.y >= b.y - b.height / 2 &&
          proj.y <= b.y + b.height / 2
        ) {
          const res = this.enemies.bossController.damageBoss(proj.damage, this.particles);
          this.particles.addSparks(proj.x, proj.y, 6, res.blocked ? '#00f0ff' : '#ff2a4b');
          if (proj.type === 'ROCKET') {
            sounds.playExplosion(true);
            this.particles.addExplosion(proj.x, proj.y, true);
            this.postProcessing.addShockwave(proj.x, proj.y, 240, '#ff4400', 0.45);
          }
          if (proj.type !== 'PLASMA') this.weapons.projectiles.splice(pi, 1);
          if (res.phaseBreak) {
            this.triggerHitStop(ACROBATICS.HITSTOP_LARGE);
            this.postProcessing.addShockwave(b.x, b.y, 400, '#ff2a4b', 0.65);
          }
          if (res.killed) this.killBoss();
          if (proj.type !== 'PLASMA') continue;
        }
      }

      // Regular & Expanded Enemies
      for (let ei = this.enemies.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies.enemies[ei];
        if (proj.x >= e.x && proj.x <= e.x + e.width && proj.y >= e.y && proj.y <= e.y + e.height) {
          if (proj.type === 'PLASMA') {
            if (proj.hitList && proj.hitList.has(e)) continue;
            if (proj.hitList) proj.hitList.add(e);
          }

          if (e.type === 'SHIELD_ENFORCER' && proj.type !== 'ROCKET' && proj.type !== 'PLASMA') {
            const isHittingFront = (proj.vx < 0 && e.facing > 0) || (proj.vx > 0 && e.facing < 0);
            if (isHittingFront) {
              sounds.playWallKick();
              e.shieldFlash = 0.28;
              this.particles.addSparks(proj.x, proj.y, 10, '#38bdf8');
              this.weapons.projectiles.splice(pi, 1);
              break;
            }
          }

          const dead = this.enemies.damageEnemy(e, proj.damage);
          const sparkColor = proj.type === 'PLASMA' ? '#00f0ff' : '#ff3b30';
          this.particles.addSparks(proj.x, proj.y, 8, sparkColor);

          if (proj.type === 'ROCKET') {
            sounds.playExplosion(false);
            this.particles.addExplosion(proj.x, proj.y, false);
            this.postProcessing.addShockwave(proj.x, proj.y, 200, '#ff6600', 0.35);
          }

          if (proj.type !== 'PLASMA') this.weapons.projectiles.splice(pi, 1);

          if (dead) this.killEnemy(e, ei);
          break;
        }
      }
    }

    // 4. Enemy Bullets vs Player (Air-Dash i-frames evade cleanly!)
    for (let bi = this.enemies.enemyBullets.length - 1; bi >= 0; bi--) {
      const eb = this.enemies.enemyBullets[bi];
      if (eb.x >= px && eb.x <= px + pw && eb.y >= py && eb.y <= py + ph) {
        if (this.player.isInvulnerable) {
          this.particles.addFloatingText(px + pw / 2, py - 18, 'PHASE EVADE!', '#00f0ff', 14);
          this.enemies.enemyBullets.splice(bi, 1);
          continue;
        }
        const tookHit = this.player.takeDamage(eb.damage, this.particles);
        if (tookHit) this.postProcessing.triggerDamage(eb.damage);
        this.enemies.enemyBullets.splice(bi, 1);
      }
    }
  }

  killEnemy(e, index) {
    sounds.playExplosion(false);
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    this.particles.addExplosion(cx, cy, e.type === 'MECH_GOLIATH');
    if (this.interactiveBg) this.interactiveBg.triggerExplosion(0.35);
    this.postProcessing.addShockwave(cx, cy, e.type === 'MECH_GOLIATH' ? 220 : 140, e.tierColor || '#00f0ff', 0.3);

    // Spawn clean sprite-sheet death animation (soldier knockdown / drone explosion)!
    this.enemies.addDeathEffect(e);
    this.enemies.enemies.splice(index, 1);
    this.enemies.totalKills++;

    // Kamikaze Drone chain-blast on mid-air kill!
    if (e.type === 'KAMIKAZE_DRONE') {
      this.enemies.triggerKamikazeChainBlast(cx, cy, this.particles);
      // Clean up any chain-killed neighbors
      for (let i = this.enemies.enemies.length - 1; i >= 0; i--) {
        if (this.enemies.enemies[i].hp <= 0) {
          this.enemies.addDeathEffect(this.enemies.enemies[i]);
          this.enemies.enemies.splice(i, 1);
          this.enemies.totalKills++;
          this.score += 300;
        }
      }
    }

    // Aerial kill resets Air-Dash cooldown and grants subtle hit-stop!
    if (!this.player.isGrounded) {
      this.player.resetDashCooldown();
    }
    if (e.tier >= 3 || e.type === 'MECH_GOLIATH') {
      this.triggerHitStop(ACROBATICS.HITSTOP_SMALL);
    }

    const killPts = e.scoreValue || 250;
    this.score += killPts;
    this.player.adrenaline = Math.min(this.player.maxAdrenaline, this.player.adrenaline + (e.tier >= 3 ? 28 : 20));

    this.particles.addFloatingText(cx, e.y, `+${killPts}`, e.tierColor || '#00f0ff', 18);
    this.combos.addCombo(1, true);
  }

  killBoss() {
    sounds.playExplosion(true);
    const b = this.enemies.boss;
    const bossFloor = b ? b.floor : this.currentCheckpointFloor;
    const sectorNum = b ? b.sector : Math.max(1, Math.round(bossFloor / 50));

    this.defeatedBosses.add(bossFloor);
    this.triggerHitStop(ACROBATICS.HITSTOP_LARGE);
    if (b) {
      this.particles.addExplosion(b.x, b.y, true);
      this.particles.addExplosion(b.x - 50, b.y + 25, true);
      this.particles.addExplosion(b.x + 50, b.y - 25, true);
      this.postProcessing.addShockwave(b.x, b.y, 480, '#ffd700', 0.85);
    }
    if (this.interactiveBg) this.interactiveBg.triggerExplosion(1.5);
    this.postProcessing.triggerAberration(1.0, 0.7);
    this.music.setState('PLAYING');

    const bossReward = sectorNum >= 5 ? 150000 : 50000;
    this.score += bossReward;
    this.enemies.boss = null;
    this.enemies.enemyBullets = [];
    this.particles.addFloatingText(this.width / 2, this.cameraY + 200, `★ SECTOR BOSS DESTROYED! +${bossReward.toLocaleString()} ★`, '#ffd700', 28);
    this.combos.addCombo(10, true);

    // Restore armor & ammo before Victory Cutscene
    this.player.hp = this.player.maxHp;
    this.player.adrenaline = this.player.maxAdrenaline;
    this.weapons.addAmmo(30);

    const cutsceneId = sectorNum >= 5 ? 'CAMPAIGN_FINALE' : `BOSS_VICTORY_${sectorNum}`;
    this.cutscenes.play(cutsceneId, () => {
      this.state = 'PLAYING';
      this.player.vy = -680;
      this.player.adrenaline = 100;
      this.particles.addSparks(this.player.x + this.player.width / 2, this.player.y + this.player.height, 28, '#00f0ff');
      sounds.playJump('spring');
    });
  }

  showSectorBanner(sectorNum, sectorName, subtitle) {
    const banner = document.getElementById('sector-banner');
    const titleEl = document.getElementById('sector-banner-title');
    const subEl = document.getElementById('sector-banner-sub');
    if (!banner || !titleEl || !subEl) return;

    titleEl.innerText = `ENTERING SECTOR 0${sectorNum} // ${sectorName}`;
    if (subEl) subEl.innerText = subtitle;

    banner.classList.remove('hidden');
    sounds.playComboFanfare(5);

    setTimeout(() => {
      banner.classList.add('hidden');
    }, 3200);
  }

  updateHUD() {
    const hpBar = document.getElementById('hp-bar');
    const hpText = document.getElementById('hp-text');
    const adBar = document.getElementById('adrenaline-bar');
    const adText = document.getElementById('adrenaline-text');
    const floorCounter = document.getElementById('floor-counter');
    const scoreCounter = document.getElementById('score-counter');
    const weaponName = document.getElementById('weapon-name');
    const weaponIcon = document.getElementById('weapon-icon');
    const ammoCount = document.getElementById('ammo-count');
    const ammoTrack = document.getElementById('ammo-gauge-track');
    const ammoFill = document.getElementById('ammo-gauge-fill');

    if (hpBar) hpBar.style.width = `${(this.player.hp / this.player.maxHp) * 100}%`;
    if (hpText) hpText.innerText = `${Math.ceil(this.player.hp)} / 100`;

    if (adBar) adBar.style.width = `${(this.player.adrenaline / this.player.maxAdrenaline) * 100}%`;
    if (adText) adText.innerText = `${Math.floor(this.player.adrenaline)}%`;

    if (floorCounter) floorCounter.innerText = this.player.highestFloor.toString();
    if (scoreCounter) scoreCounter.innerText = this.score.toString().padStart(6, '0');

    if (weaponName) weaponName.innerText = this.weapons.currentWeapon.name;
    if (ammoCount) ammoCount.innerText = this.weapons.ammo === Infinity ? '∞' : this.weapons.ammo.toString();

    if (weaponIcon) {
      const weaponIcons = {
        RIFLE: '/assets/pickup_rifle.png',
        SHOTGUN: '/assets/pickup_shotgun.png',
        RPG: '/assets/pickup_rpg.png',
        RAILGUN: '/assets/pickup_railgun.png'
      };
      const iconSrc = weaponIcons[this.weapons.currentWeapon.id] || weaponIcons.RIFLE;
      if (weaponIcon.getAttribute('src') !== iconSrc) weaponIcon.setAttribute('src', iconSrc);
    }

    const typeCodeEl = document.getElementById('weapon-type-code');
    const ammoPctEl = document.getElementById('ammo-pct-text');
    if (typeCodeEl) {
      const typeCodes = { RIFLE: 'RF', SHOTGUN: 'SG', RPG: 'RPG', RAILGUN: 'RG' };
      typeCodeEl.innerText = typeCodes[this.weapons.currentWeapon.id] || 'AR';
    }

    if (ammoTrack && ammoFill) {
      if (this.weapons.currentWeapon.ammo !== Infinity) {
        const maxAmmoMap = { SHOTGUN: 48, RPG: 18, RAILGUN: 24 };
        const maxCap = maxAmmoMap[this.weapons.currentWeapon.id] || 40;
        const pct = Math.max(0, Math.min(100, (this.weapons.ammo / maxCap) * 100));
        ammoFill.style.width = `${pct}%`;
        if (ammoPctEl) ammoPctEl.innerText = `${Math.round(pct)}%`;
      } else {
        ammoFill.style.width = '100%';
        if (ammoPctEl) ammoPctEl.innerText = '100%';
      }
    }

    // Dedicated Multi-Phase Boss Health Bar
    const bossHud = document.getElementById('boss-hud');
    const bossNameEl = document.getElementById('boss-name');
    const bossSectorEl = document.getElementById('boss-sector-tag');
    const bossPhaseEl = document.getElementById('boss-phase-tag');
    const bossBarFill = document.getElementById('boss-bar-fill');
    const bossHpText = document.getElementById('boss-bar-hp-text');

    if (this.enemies && this.enemies.boss) {
      const b = this.enemies.boss;
      if (bossHud) bossHud.classList.remove('hidden');
      if (bossNameEl) bossNameEl.innerText = b.name;
      if (bossSectorEl) bossSectorEl.innerText = b.activeWarning || b.sectorTag || 'SECTOR BOSS';
      if (bossPhaseEl) bossPhaseEl.innerText = `PHASE ${b.phase}/${b.maxPhases || 2}`;
      if (bossBarFill) bossBarFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      if (bossHpText) {
        const shieldTxt = b.shieldNodes && b.shieldNodes.length > 0 ? ` · SHIELD NODES: ${b.shieldNodes.length}` : '';
        bossHpText.innerText = `${Math.ceil(Math.max(0, b.hp))} / ${b.maxHp} HP${shieldTxt}`;
      }
    } else if (bossHud) {
      bossHud.classList.add('hidden');
    }

    const hiScoreCounter = document.getElementById('hiscore-counter');
    if (hiScoreCounter) hiScoreCounter.innerText = this.highScore.toString().padStart(6, '0');
  }

  updateCrosshairLock() {
    const crosshair = document.getElementById('custom-crosshair');
    const lockLabel = document.getElementById('crosshair-lock');
    if (!crosshair || !lockLabel) return;

    const worldMouseX = this.mouse.canvasX;
    const worldMouseY = this.mouse.canvasY + this.cameraY;

    let closestDist = Infinity;
    let targetFound = false;

    if (this.enemies && this.enemies.boss) {
      const b = this.enemies.boss;
      const d = Math.hypot(b.x - worldMouseX, b.y - worldMouseY);
      if (d < 140) { closestDist = d; targetFound = true; }
    }

    if (this.enemies && this.enemies.enemies) {
      for (const e of this.enemies.enemies) {
        const d = Math.hypot(e.x + e.width / 2 - worldMouseX, e.y + e.height / 2 - worldMouseY);
        if (d < 95 && d < closestDist) { closestDist = d; targetFound = true; }
      }
    }

    if (targetFound) {
      crosshair.classList.add('locked');
      lockLabel.innerText = `LOCK: ${Math.max(12, Math.round(closestDist * 0.6))}m`;
    } else {
      crosshair.classList.remove('locked');
      lockLabel.innerText = `ELEV: FL-${this.player ? this.player.highestFloor : 0}`;
    }
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    if (this.interactiveBg) {
      this.interactiveBg.render(
        this.ctx,
        this.width,
        this.height,
        this.cameraY,
        this.player,
        this.lastDt || 0.016,
        this.particles.shakeOffsetX,
        this.particles.shakeOffsetY
      );
    }

    const currentElevation = this.player && Number.isFinite(this.player.highestFloor) ? this.player.highestFloor : 0;

    const checkAnnouncement = (floorThreshold, secNum, name, sub) => {
      if (currentElevation >= floorThreshold && !this.announcedSectors.has(secNum)) {
        this.announcedSectors.add(secNum);
        this.showSectorBanner(secNum, name, sub);
      }
    };
    checkAnnouncement(48, 2, 'CITADEL SHAFT', 'ATMOSPHERIC ELECTRICAL STORM DECK DETECTED');
    checkAnnouncement(98, 3, 'ATMOSPHERIC SPIRES', 'MONOLITHIC CITADEL TOWERS PIERCING CLOUDS');
    checkAnnouncement(148, 4, 'ORBITAL APEX RING', 'SPACE ELEVATOR TRANSIT // VACUUM EXOSPHERE');
    checkAnnouncement(198, 5, 'DEEP SPACE DEFENSE', 'COSMIC ZERO-G DEFENSE PERIMETER // STARFIELD');

    this.ctx.save();
    this.ctx.translate(this.particles.shakeOffsetX, this.particles.shakeOffsetY);

    sprites.drawFortressWalls(this.ctx, this.width, this.height, this.cameraY);
    this.platforms.render(this.ctx, this.cameraY);
    this.weapons.render(this.ctx, this.cameraY);
    this.enemies.render(this.ctx, this.cameraY);
    this.player.render(this.ctx, this.cameraY, this.weapons.currentWeapon.id);
    this.particles.render(this.ctx, this.cameraY);

    // Rising Liquid Thermal Fluid
    if (!this.dangerPaused) {
      const dangerScreenY = this.dangerY - this.cameraY;
      if (dangerScreenY < this.height + 120) {
        const t = this.fluidTime || (Date.now() * 0.001);
        const step = 16;
        const ptsCount = Math.ceil(this.width / step) + 1;

        this.ctx.beginPath();
        this.ctx.moveTo(0, this.height);
        for (let i = 0; i <= ptsCount; i++) {
          const wx = i * step;
          const wy = dangerScreenY - 6 + Math.sin(wx * 0.009 - t * 2.2) * 8 + Math.cos(wx * 0.022 + t * 1.8) * 5;
          this.ctx.lineTo(wx, wy);
        }
        this.ctx.lineTo(this.width, this.height);
        this.ctx.closePath();

        const bgFluidGrad = this.ctx.createLinearGradient(0, dangerScreenY - 10, 0, dangerScreenY + 240);
        bgFluidGrad.addColorStop(0, '#ff1a3b');
        bgFluidGrad.addColorStop(0.35, '#880011');
        bgFluidGrad.addColorStop(1, '#150004');
        this.ctx.fillStyle = bgFluidGrad;
        this.ctx.fill();

        const frontWavePts = [];
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.height);
        for (let i = 0; i <= ptsCount; i++) {
          const wx = i * step;
          const wy = dangerScreenY + Math.sin(wx * 0.014 + t * 3.8) * 10 + Math.cos(wx * 0.032 - t * 2.4) * 6;
          frontWavePts.push({ x: wx, y: wy });
          this.ctx.lineTo(wx, wy);
        }
        this.ctx.lineTo(this.width, this.height);
        this.ctx.closePath();

        const fgFluidGrad = this.ctx.createLinearGradient(0, dangerScreenY - 5, 0, dangerScreenY + 280);
        fgFluidGrad.addColorStop(0, 'rgba(255, 235, 120, 0.98)');
        fgFluidGrad.addColorStop(0.12, 'rgba(255, 110, 20, 0.95)');
        fgFluidGrad.addColorStop(0.45, 'rgba(210, 20, 45, 0.92)');
        fgFluidGrad.addColorStop(1, 'rgba(12, 0, 4, 0.98)');
        this.ctx.fillStyle = fgFluidGrad;
        this.ctx.fill();

        this.ctx.beginPath();
        for (let i = 0; i < frontWavePts.length; i++) {
          const pt = frontWavePts[i];
          if (i === 0) this.ctx.moveTo(pt.x, pt.y);
          else this.ctx.lineTo(pt.x, pt.y);
        }
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 3.5;
        this.ctx.shadowColor = '#ff6600';
        this.ctx.shadowBlur = 18;
        this.ctx.stroke();

        this.ctx.strokeStyle = '#ffaa00';
        this.ctx.lineWidth = 2;
        this.ctx.shadowBlur = 8;
        this.ctx.stroke();
        this.ctx.shadowBlur = 0;

        if (this.fluidBubbles) {
          for (const b of this.fluidBubbles) {
            const bScreenY = dangerScreenY + b.relDepth;
            if (bScreenY < this.height && bScreenY > dangerScreenY) {
              this.ctx.fillStyle = '#ffea75';
              this.ctx.shadowColor = '#ff5500';
              this.ctx.shadowBlur = 8;
              this.ctx.beginPath();
              this.ctx.arc(b.x, bScreenY, b.radius, 0, Math.PI * 2);
              this.ctx.fill();
              this.ctx.shadowBlur = 0;
            }
          }
        }
      }
    }

    this.ctx.restore();

    if (this.postProcessing) {
      this.postProcessing.render(this.ctx, this.width, this.height, this.cameraY, this.player);
    }
  }
}
