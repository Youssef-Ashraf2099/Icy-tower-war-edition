import { ACROBATICS, PHYSICS, PLATFORM_CONFIG } from './Constants.js';
import { sounds } from '../audio/SoundEffects.js';
import { sprites } from '../assets/SpriteManager.js';

export class Player {
  constructor(screenWidth = window.innerWidth || 1024) {
    this.width = 38;
    this.height = 54;
    this.baseHeight = 54;
    this.x = screenWidth / 2 - this.width / 2;
    this.y = 800 - this.height;
    this.vx = 0;
    this.vy = 0;

    this.isGrounded = true;
    this.currentPlatform = null;
    this.lastLandedFloor = 0;
    this.highestFloor = 0;

    this.facing = 1;
    this.aimAngle = 0;

    this.scaleX = 1.0;
    this.scaleY = 1.0;
    this.tilt = 0.0;

    this.hp = 100;
    this.maxHp = 100;
    this.adrenaline = 0;
    this.maxAdrenaline = 100;
    this.isOverdrive = false;
    this.overdriveTimer = 0;

    this.isFastFalling = false;
    this.isShooting = false;
    this.shootTimer = 0;
    this.coyoteTimer = 0.2;
    this.jumpBufferTimer = 0;

    // Acrobatics & Wall States
    this.isFlipping = false;
    this.flipProgress = 0;
    this.isWallKicking = false;
    this.wallKickTimer = 0;
    this.wallKickDirection = 1;
    this.isWallSliding = false;
    this.wallSlideSide = 0;
    this.maxJumps = 2;
    this.jumpsLeft = 2;

    // NEW ACROBATICS: Air-Dash, Combat Slide, Corkscrew Spin-Cancel, Grapple Zip-Hook
    this.isDashing = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.iFrameTimer = 0;
    this.prevDashKey = false;
    this.lastTapKey = null;
    this.lastTapTime = 0;
    this.prevLeftKey = false;
    this.prevRightKey = false;

    this.isSliding = false;
    this.slideTimer = 0;
    this.slideDir = 1;

    this.corkscrewWindow = 0;
    this.isCorkscrew = false;
    this.corkscrewProgress = 0;

    this.isGrappling = false;
    this.grappleTarget = null; // { x, y }
    this.grappleCooldown = 0;
    this.grappleTimer = 0;
    this.prevGrappleKey = false;
    this.grappleRequested = false;

    this.ghosts = [];
    this.ghostTimer = 0;
    this.runAnimTimer = 0;
    this.currentAction = 'IDLE';

    this.wallPadding = 44;
    this.jumpStartFloor = 0;
    this.sprintMomentum = 0;
    this.runSprintTime = 0;
    this.lastRunDir = 0;
    this.lastMoveInput = 0;
    this.godMode = false;
  }

  reset(screenWidth = window.innerWidth || 1024, startingFloor = 0) {
    this.height = this.baseHeight;
    this.x = screenWidth / 2 - this.width / 2;
    this.y = 800 - this.height;
    this.vx = 0;
    this.vy = 0;
    this.scaleX = 1.0;
    this.scaleY = 1.0;
    this.tilt = 0.0;
    this.isGrounded = true;
    this.currentPlatform = null;
    this.lastLandedFloor = startingFloor;
    this.highestFloor = startingFloor;
    this.reachedCheckpoint = null;
    this.hp = 100;
    this.adrenaline = startingFloor > 0 ? 50 : 0;
    this.isOverdrive = false;
    this.overdriveTimer = 0;
    this.isFastFalling = false;
    this.isShooting = false;
    this.shootTimer = 0;
    this.coyoteTimer = 0.2;
    this.jumpBufferTimer = 0;
    this.isFlipping = false;
    this.flipProgress = 0;
    this.isWallKicking = false;
    this.wallKickTimer = 0;
    this.wallKickDirection = 1;
    this.isWallSliding = false;
    this.wallSlideSide = 0;
    this.maxJumps = 2;
    this.jumpsLeft = 2;
    this.prevJumpKey = false;

    this.isDashing = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.iFrameTimer = 0;
    this.prevDashKey = false;

    this.isSliding = false;
    this.slideTimer = 0;

    this.corkscrewWindow = 0;
    this.isCorkscrew = false;
    this.corkscrewProgress = 0;

    this.isGrappling = false;
    this.grappleTarget = null;
    this.grappleCooldown = 0;
    this.grappleTimer = 0;
    this.prevGrappleKey = false;
    this.grappleRequested = false;

    this.ghosts = [];
    this.ghostTimer = 0;
    this.runAnimTimer = 0;
    this.currentAction = 'IDLE';
    this.sprintMomentum = 0;
    this.runSprintTime = 0;
    this.lastRunDir = 0;
    this.lastMoveInput = 0;
  }

  get isInvulnerable() {
    return this.iFrameTimer > 0 || this.godMode;
  }

  resetDashCooldown() {
    this.dashCooldown = 0;
  }

  handleInput(keys, mouse, dt) {
    const leftDown = !!(keys['KeyA'] || keys['ArrowLeft']);
    const rightDown = !!(keys['KeyD'] || keys['ArrowRight']);
    const downDown = !!(keys['KeyS'] || keys['ArrowDown']);
    const upDown = !!(keys['KeyW'] || keys['ArrowUp']);
    const jumpKey = !!(upDown || keys['Space']);
    const dashKey = !!(keys['KeyE'] || keys['KeyC']);
    const grappleKey = !!(keys['KeyQ'] || mouse.middleDown);

    // Double-tap A/D dash detection
    let doubleTapDir = 0;
    const nowMs = performance.now();
    if (leftDown && !this.prevLeftKey) {
      if (this.lastTapKey === 'L' && nowMs - this.lastTapTime < 230) doubleTapDir = -1;
      this.lastTapKey = 'L';
      this.lastTapTime = nowMs;
    }
    if (rightDown && !this.prevRightKey) {
      if (this.lastTapKey === 'R' && nowMs - this.lastTapTime < 230) doubleTapDir = 1;
      this.lastTapKey = 'R';
      this.lastTapTime = nowMs;
    }
    this.prevLeftKey = leftDown;
    this.prevRightKey = rightDown;

    let moveDir = 0;
    if (leftDown) moveDir -= 1;
    if (rightDown) moveDir += 1;
    this.lastMoveInput = moveDir;

    // Trigger Air-Dash / Blink Roll (E, C, or Double-Tap A/D)
    const dashJustPressed = (dashKey && !this.prevDashKey) || doubleTapDir !== 0;
    this.prevDashKey = dashKey;
    if (dashJustPressed && this.dashCooldown <= 0 && !this.isDashing) {
      let dx = doubleTapDir || moveDir;
      let dy = 0;
      if (upDown) dy -= 0.7;
      if (downDown && !this.isGrounded) dy += 0.65;
      if (dx === 0 && dy === 0) {
        dx = Math.cos(this.aimAngle);
        dy = Math.sin(this.aimAngle) * 0.6;
      }
      const mag = Math.hypot(dx, dy) || 1;
      this.startAirDash(dx / mag, dy / mag);
    }

    // Trigger Electromagnetic Grapple Zip-Hook (Q or Middle-Click)
    const grappleJustPressed = grappleKey && !this.prevGrappleKey;
    this.prevGrappleKey = grappleKey;
    if (grappleJustPressed && this.grappleCooldown <= 0 && !this.isGrappling) {
      this.grappleRequested = true;
    }

    // Horizontal acceleration (suppressed while mid-dash or grappling)
    if (!this.isDashing && !this.isGrappling) {
      if (this.isSliding) {
        // Maintain slide velocity with gentle decay
        this.vx = this.slideDir * Math.max(260, Math.abs(this.vx) * Math.pow(0.96, dt * 60));
      } else {
        const accel = PHYSICS.RUN_ACCEL * (this.isGrounded ? 1.0 : PHYSICS.AIR_ACCEL_FACTOR);
        if (moveDir !== 0) {
          this.vx += moveDir * accel * dt;
          if (Math.abs(this.vx) > PHYSICS.MAX_RUN_SPEED) {
            this.vx = Math.sign(this.vx) * PHYSICS.MAX_RUN_SPEED;
          }
        } else if (this.isGrounded) {
          const friction = (this.currentPlatform && this.currentPlatform.type === 'ICE')
            ? PHYSICS.ICE_FRICTION
            : PHYSICS.GROUND_FRICTION;
          this.vx *= Math.pow(friction, dt * 60);
          if (Math.abs(this.vx) < 5) this.vx = 0;
        }
      }
    }

    // Down Input: Combat Slide on ground while moving, Fast-Fall Stomp in air
    if (downDown && this.isGrounded && Math.abs(this.vx) > 160 && !this.isSliding && !this.isDashing) {
      this.startCombatSlide();
    } else if (downDown && !this.isGrounded && !this.isDashing && !this.isGrappling) {
      this.isFastFalling = true;
      this.vy = Math.max(this.vy, 580);
    } else {
      this.isFastFalling = false;
    }

    // Jump Buffering with Edge-Trigger Detection
    this.jumpJustPressed = jumpKey && !this.prevJumpKey;
    this.prevJumpKey = jumpKey;
    if (this.jumpJustPressed) {
      this.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
    }

    // Overdrive Trigger
    if ((keys['ShiftLeft'] || keys['KeyF'] || mouse.rightDown) && this.adrenaline >= 100 && !this.isOverdrive) {
      this.activateOverdrive();
    }
  }

  startAirDash(dirX, dirY) {
    this.isDashing = true;
    this.isSliding = false;
    this.restoreStandingHeight();
    this.isGrappling = false;
    this.grappleTarget = null;
    this.dashTimer = ACROBATICS.DASH_DURATION;
    this.dashCooldown = ACROBATICS.DASH_COOLDOWN;
    this.iFrameTimer = Math.max(this.iFrameTimer, ACROBATICS.DASH_IFRAMES);
    this.dashDirX = dirX;
    this.dashDirY = dirY;
    this.vx = dirX * ACROBATICS.DASH_SPEED;
    this.vy = dirY * ACROBATICS.DASH_SPEED;
    this.scaleX = 1.38;
    this.scaleY = 0.72;
    this.sprintMomentum = Math.max(this.sprintMomentum, 0.85);
    this.pendingDashFx = true;
    sounds.playAirDash();
  }

  startCombatSlide() {
    this.isSliding = true;
    this.slideTimer = ACROBATICS.SLIDE_DURATION;
    this.slideDir = Math.sign(this.vx) || 1;
    this.vx = this.slideDir * ACROBATICS.SLIDE_SPEED;
    // Lower hurtbox height while keeping feet planted on platform
    const diff = this.baseHeight - ACROBATICS.SLIDE_HEIGHT;
    this.y += diff;
    this.height = ACROBATICS.SLIDE_HEIGHT;
    this.sprintMomentum = Math.max(this.sprintMomentum, 0.75);
    sounds.playSlide();
  }

  restoreStandingHeight() {
    if (this.height !== this.baseHeight) {
      const diff = this.baseHeight - this.height;
      this.y -= diff;
      this.height = this.baseHeight;
    }
  }

  tryLaunchGrapple(platforms, enemies, boss, particleSystem) {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const aimCos = Math.cos(this.aimAngle);
    const aimSin = Math.sin(this.aimAngle);

    let bestTarget = null;
    let bestScore = Infinity;

    // 1. Check Boss first (if within grapple range above/near)
    if (boss) {
      const dx = boss.x - cx;
      const dy = boss.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 60 && dist <= ACROBATICS.GRAPPLE_RANGE) {
        bestTarget = { x: boss.x, y: boss.y, type: 'BOSS' };
        bestScore = dist * 0.75;
      }
    }

    // 2. Check overhead / aimed enemies
    if (enemies) {
      for (const e of enemies) {
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        const dx = ex - cx;
        const dy = ey - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 50 || dist > ACROBATICS.GRAPPLE_RANGE) continue;
        const dot = (dx * aimCos + dy * aimSin) / dist;
        if (dot > 0.25 || dy < -40) {
          const score = dist * (1.3 - Math.max(0, dot));
          if (score < bestScore) {
            bestScore = score;
            bestTarget = { x: ex, y: ey, type: 'ENEMY' };
          }
        }
      }
    }

    // 3. Check overhead platforms (great for Icy Tower emergency recovery & vertical launches!)
    if (platforms) {
      for (const p of platforms) {
        if (!p.active || p.type === 'HAZARD') continue;
        const anchorX = Math.max(p.x + 16, Math.min(p.x + p.width - 16, cx + aimCos * 140));
        const anchorY = p.y;
        const dx = anchorX - cx;
        const dy = anchorY - cy;
        if (dy >= -30) continue; // Only grapple upward platforms
        const dist = Math.hypot(dx, dy);
        if (dist < 55 || dist > ACROBATICS.GRAPPLE_RANGE) continue;
        const dot = (dx * aimCos + dy * aimSin) / dist;
        const score = dist * (1.4 - Math.max(0, dot) * 0.7);
        if (score < bestScore) {
          bestScore = score;
          bestTarget = { x: anchorX, y: anchorY, type: 'PLATFORM' };
        }
      }
    }

    if (bestTarget) {
      this.isGrappling = true;
      this.isGrounded = false;
      this.isSliding = false;
      this.restoreStandingHeight();
      this.grappleTarget = bestTarget;
      this.grappleTimer = 0.42;
      this.grappleCooldown = ACROBATICS.GRAPPLE_COOLDOWN;
      this.jumpsLeft = 1;
      sounds.playGrappleFire();
      if (particleSystem) {
        particleSystem.addSparks(bestTarget.x, bestTarget.y, 14, '#00f0ff');
        particleSystem.addFloatingText(cx, this.y - 22, 'ZIP-HOOK!', '#00f0ff', 15);
      }
      return true;
    }
    return false;
  }

  activateOverdrive() {
    this.isOverdrive = true;
    this.overdriveTimer = 3.5;
    this.adrenaline = 0;
    sounds.playComboFanfare(5);
  }

  applyRecoil(rx, ry) {
    if (this.isDashing || this.isGrappling) return;
    this.vx += rx;
    this.vy += ry;
    this.isShooting = true;
    this.shootTimer = 0.16;
  }

  update(dt, platforms, cameraY, particleSystem, comboManager, screenWidth = window.innerWidth || 1024, enemies = [], boss = null) {
    // Visual squash/stretch spring recovery
    this.scaleX += (1.0 - this.scaleX) * 14 * dt;
    this.scaleY += (1.0 - this.scaleY) * 14 * dt;

    const targetTilt = Math.max(-0.24, Math.min(0.24, this.vx * 0.0006));
    this.tilt += (targetTilt - this.tilt) * 16 * dt;

    if (this.shootTimer > 0) {
      this.shootTimer -= dt;
      if (this.shootTimer <= 0) this.isShooting = false;
    }
    if (this.iFrameTimer > 0) this.iFrameTimer = Math.max(0, this.iFrameTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.grappleCooldown > 0) this.grappleCooldown = Math.max(0, this.grappleCooldown - dt);
    if (this.corkscrewWindow > 0) this.corkscrewWindow = Math.max(0, this.corkscrewWindow - dt);

    if (this.pendingDashFx) {
      this.pendingDashFx = false;
      particleSystem.addSparks(this.x + this.width / 2, this.y + this.height / 2, 18, '#00f0ff');
      particleSystem.addFloatingText(this.x + this.width / 2, this.y - 22, 'AIR DASH!', '#00f0ff', 15);
    }

    // Handle Grapple request against live platforms/enemies/boss
    if (this.grappleRequested) {
      this.grappleRequested = false;
      this.tryLaunchGrapple(platforms, enemies, boss, particleSystem);
    }

    if (this.isOverdrive) {
      this.overdriveTimer -= dt;
      if (this.overdriveTimer <= 0) this.isOverdrive = false;
    }

    // Combat Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (Math.random() < 0.6) {
        particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 2, '#00f0ff');
      }
      if (this.slideTimer <= 0 || !this.isGrounded) {
        this.isSliding = false;
        this.restoreStandingHeight();
      }
    }

    // Corkscrew spin animation
    if (this.isCorkscrew) {
      this.corkscrewProgress += dt * 2.8;
      if (this.corkscrewProgress >= 1) {
        this.isCorkscrew = false;
        this.corkscrewProgress = 0;
      }
    }

    // Acrobatics timers
    if (this.isFlipping) {
      this.flipProgress += dt * 3.6;
      if (this.flipProgress >= 1) {
        this.isFlipping = false;
        this.flipProgress = 0;
      }
    }
    if (this.wallKickTimer > 0) {
      this.wallKickTimer -= dt;
      if (this.wallKickTimer <= 0) this.isWallKicking = false;
    }

    if (this.isGrounded) {
      this.coyoteTimer = PHYSICS.COYOTE_TIME;
      this.isFlipping = false;
      this.flipProgress = 0;
      this.isCorkscrew = false;
      this.corkscrewProgress = 0;
      this.isWallKicking = false;
      this.jumpsLeft = 2;
    } else {
      this.coyoteTimer -= dt;
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    // Jump Priority Resolver: Slide-Vault → Ground/Coyote → Corkscrew Cancel → Double Jump
    if (this.jumpBufferTimer > 0 && !this.isDashing) {
      if (this.isSliding && this.isGrounded) {
        // SLIDE-VAULT SUPER JUMP!
        this.isSliding = false;
        this.restoreStandingHeight();
        this.isGrounded = false;
        this.currentPlatform = null;
        this.jumpStartFloor = this.lastLandedFloor;
        this.vy = ACROBATICS.SLIDE_VAULT_BOOST;
        this.vx = this.slideDir * 440;
        this.isFlipping = true;
        this.flipProgress = 0;
        this.jumpsLeft = 1;
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.jumpJustPressed = false;
        sounds.playJump('spring');
        particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 24, '#00f0ff');
        particleSystem.addFloatingText(this.x + this.width / 2, this.y - 26, 'SLIDE VAULT!', '#ffd700', 18);
      } else if (this.coyoteTimer > 0) {
        this.performJump(particleSystem);
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.jumpJustPressed = false;
        this.jumpsLeft = 1;
      } else if (this.corkscrewWindow > 0 && !this.isGrounded && this.jumpJustPressed) {
        // CORKSCREW SPIN-CANCEL!
        this.corkscrewWindow = 0;
        this.isCorkscrew = true;
        this.corkscrewProgress = 0;
        this.vy = ACROBATICS.CORKSCREW_BOOST;
        this.scaleY = 1.45;
        this.scaleX = 0.68;
        this.jumpBufferTimer = 0;
        this.jumpJustPressed = false;
        sounds.playJump('spring');
        particleSystem.addSparks(this.x + this.width / 2, this.y + this.height / 2, 26, '#ffd700');
        particleSystem.addFloatingText(this.x + this.width / 2, this.y - 26, '★ CORKSCREW! ★', '#ffd700', 18);
        if (comboManager) comboManager.addCombo(2, true);
      } else if (!this.isGrounded && this.jumpsLeft > 0 && !this.isWallSliding && this.jumpJustPressed) {
        this.performDoubleJump(particleSystem);
        this.jumpBufferTimer = 0;
        this.jumpJustPressed = false;
        this.jumpsLeft = 0;
      }
    }

    // Active Air-Dash motion (gravity-free burst)
    if (this.isDashing) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * ACROBATICS.DASH_SPEED;
      this.vy = this.dashDirY * ACROBATICS.DASH_SPEED;
      if (this.dashTimer <= 0) {
        this.isDashing = false;
        // Carry clean forward/upward exit momentum without sudden stop
        this.vx *= 0.52;
        this.vy *= 0.45;
      }
    } else if (this.isGrappling && this.grappleTarget) {
      // Active Grapple Zip-Hook reel-in
      this.grappleTimer -= dt;
      const cx = this.x + this.width / 2;
      const cy = this.y + this.height / 2;
      const dx = this.grappleTarget.x - cx;
      const dy = this.grappleTarget.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < 42 || this.grappleTimer <= 0) {
        // Slingshot release into aerial flip!
        this.isGrappling = false;
        this.grappleTarget = null;
        this.vy = -660;
        this.isFlipping = true;
        this.flipProgress = 0;
        this.corkscrewWindow = ACROBATICS.CORKSCREW_WINDOW;
        sounds.playJump('sprint');
        particleSystem.addSparks(cx, cy, 18, '#00f0ff');
      } else {
        this.vx = (dx / dist) * ACROBATICS.GRAPPLE_PULL_SPEED;
        this.vy = (dy / dist) * ACROBATICS.GRAPPLE_PULL_SPEED;
      }
    } else {
      // Standard Gravity
      this.vy += PHYSICS.GRAVITY * dt;
      if (this.vy > PHYSICS.TERMINAL_VELOCITY) {
        this.vy = PHYSICS.TERMINAL_VELOCITY;
      }
    }

    // Movement integration
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Sprint Momentum Accumulation
    const moveDir = this.lastMoveInput || 0;
    if (this.isGrounded) {
      if (moveDir !== 0 && Math.sign(this.vx) === moveDir && Math.abs(this.vx) > 70) {
        if (this.lastRunDir === moveDir) {
          this.runSprintTime += dt;
        } else {
          this.runSprintTime = dt * 0.5;
          this.lastRunDir = moveDir;
        }
        this.sprintMomentum = Math.min(1.0, this.runSprintTime / 0.32);
      } else if (!this.isSliding) {
        this.runSprintTime = 0;
        this.sprintMomentum = Math.max(0, this.sprintMomentum - dt * 4.2);
      }

      if (this.sprintMomentum > 0.35 && Math.random() < this.sprintMomentum * 0.8) {
        const sparkColor = this.sprintMomentum > 0.7 ? '#00f0ff' : '#ffaa00';
        const footX = this.vx > 0 ? this.x + 4 : this.x + this.width - 4;
        particleSystem.addSparks(footX, this.y + this.height - 2, 2, sparkColor);
      }
    } else {
      this.sprintMomentum = Math.max(0, this.sprintMomentum - dt * 0.6);
    }

    if (this.isGrounded && Math.abs(this.vx) > 10) {
      this.runAnimTimer += Math.abs(this.vx) * dt * 0.022;
    }

    // Fortress Steel Wall Interaction & Acrobatics
    const minX = this.wallPadding;
    const maxX = screenWidth - this.wallPadding - this.width;
    const touchingLeftWall = this.x <= minX;
    const touchingRightWall = this.x >= maxX;

    if (touchingLeftWall) this.x = minX;
    else if (touchingRightWall) this.x = maxX;

    if (!this.isGrounded && (touchingLeftWall || touchingRightWall) && !this.isGrappling) {
      const wallDir = touchingLeftWall ? 1 : -1;
      const sparkX = touchingLeftWall ? minX : maxX + this.width;

      if (this.jumpBufferTimer > 0) {
        this.isDashing = false;
        this.vx = wallDir * 460;
        this.vy = -640;
        this.scaleX = 0.75;
        this.scaleY = 1.35;
        this.isWallKicking = true;
        this.sprintMomentum = 1.25;
        this.wallKickTimer = 0.28;
        this.wallKickDirection = wallDir;
        this.isFlipping = true;
        this.flipProgress = 0;
        this.isWallSliding = false;
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.jumpJustPressed = false;
        this.jumpsLeft = 1;
        this.corkscrewWindow = ACROBATICS.CORKSCREW_WINDOW; // Opens Corkscrew Spin-Cancel window!
        sounds.playWallKick();
        particleSystem.addSparks(sparkX, this.y + this.height / 2, 22, '#00f0ff');
        particleSystem.addScreenShake(6, 0.18);
      } else if (this.vy > 0) {
        this.isWallSliding = true;
        this.wallSlideSide = wallDir;
        this.wallKickDirection = wallDir;
        this.vy = Math.min(this.vy, 140);
        if (Math.random() < 0.4) {
          particleSystem.addSparks(sparkX, this.y + this.height - 6, 2, '#00f0ff');
        }
      } else {
        this.isWallSliding = false;
      }

      if (Math.abs(this.vx) > 110 && !this.isWallKicking && !this.isDashing) {
        this.vx = -this.vx * PHYSICS.WALL_BOUNCE_X_MULT;
        this.vy += PHYSICS.WALL_BOUNCE_Y_BOOST;
        this.scaleX = 0.8;
        this.scaleY = 1.25;
        this.isWallKicking = true;
        this.sprintMomentum = 1.15;
        this.wallKickTimer = 0.24;
        this.wallKickDirection = wallDir;
        this.isFlipping = true;
        this.flipProgress = 0;
        this.corkscrewWindow = ACROBATICS.CORKSCREW_WINDOW;
        sounds.playWallKick();
        particleSystem.addSparks(sparkX, this.y + this.height / 2, 16, '#00f0ff');
      }
    } else {
      this.isWallSliding = false;
    }

    // Update Speed Ghost Afterimages
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].alpha -= dt * 3.6;
      if (this.ghosts[i].alpha <= 0) this.ghosts.splice(i, 1);
    }

    const isHighVelocity = Math.abs(this.vx) > 200 || Math.abs(this.vy) > 380;
    if (isHighVelocity || this.isFlipping || this.isDashing || this.isSliding || this.isCorkscrew || this.isWallKicking || this.isWallSliding || this.isOverdrive) {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghostTimer = this.isDashing ? 0.025 : 0.045;
        const isFacingLeft = Math.cos(this.aimAngle) < 0;
        this.ghosts.push({
          x: this.x,
          y: this.y,
          tilt: this.tilt,
          scaleX: this.scaleX,
          scaleY: this.scaleY,
          action: this.currentAction || 'IDLE',
          isFacingLeft,
          flipProgress: this.flipProgress,
          corkscrewProgress: this.corkscrewProgress,
          dashDirX: this.dashDirX,
          dashDirY: this.dashDirY,
          aimAngle: this.aimAngle,
          wallKickFacing: this.wallKickDirection,
          alpha: this.isDashing ? 0.72 : 0.5
        });
      }
    }

    // Platform Collisions (Robust swept detection)
    let landed = false;
    if (this.vy >= 0 && !this.isGrappling) {
      for (const plat of platforms) {
        if (!plat.active) continue;

        const prevY = this.y - this.vy * dt;
        if (
          this.x + this.width > plat.x &&
          this.x < plat.x + plat.width &&
          prevY + this.height <= plat.y + 18 &&
          this.y + this.height >= plat.y
        ) {
          if (!this.isGrounded) {
            this.scaleY = 0.80;
            this.scaleX = 1.22;
          }

          this.y = plat.y - this.height;
          this.vy = 0;
          landed = true;
          this.isGrounded = true;
          this.currentPlatform = plat;

          if (plat.type === 'HAZARD') {
            this.takeDamage(15, particleSystem);
            this.vy = -480;
            this.isGrounded = false;
            sounds.playWallKick();
            break;
          }

          if (plat.type === 'BOUNCE') {
            this.isSliding = false;
            this.restoreStandingHeight();
            this.vy = PLATFORM_CONFIG.BOUNCE_PAD_BOOST;
            this.isGrounded = false;
            this.jumpsLeft = 1;
            this.scaleY = 1.35;
            this.scaleX = 0.75;
            sounds.playJump(true);
            particleSystem.addSparks(this.x + this.width / 2, plat.y, 16, '#10b981');
            break;
          }

          if (plat.type === 'CHECKPOINT') {
            if (!plat.claimed) {
              plat.claimed = true;
              this.hp = Math.min(this.maxHp, this.hp + 50);
              this.adrenaline = 100;
              this.reachedCheckpoint = plat.floor;
              sounds.playComboFanfare(6);
              particleSystem.addSparks(this.x + this.width / 2, plat.y, 28, '#00f0ff');
              particleSystem.addFloatingText(this.x + this.width / 2, plat.y - 30, `CHECKPOINT FL-${plat.floor} SECURED!`, '#00f0ff', 24);
            }
          }

          if (plat.type === 'CRUMBLING' && plat.crumbleTimer === null) {
            plat.crumbleTimer = PLATFORM_CONFIG.CRUMBLE_TIME;
          }

          if (plat.floor > this.lastLandedFloor) {
            const skipped = plat.floor - this.jumpStartFloor;
            if (skipped >= 2) {
              comboManager.addCombo(skipped, false);
            }
            this.lastLandedFloor = plat.floor;
            this.highestFloor = Math.max(this.highestFloor, plat.floor);
          }

          break;
        }
      }
    }

    if (!landed && this.isGrounded) {
      this.isGrounded = false;
      this.currentPlatform = null;
      if (this.isSliding) {
        this.isSliding = false;
        this.restoreStandingHeight();
      }
    }
  }

  performJump(particleSystem) {
    this.isGrounded = false;
    this.currentPlatform = null;
    this.jumpStartFloor = this.lastLandedFloor;

    const momentum = this.sprintMomentum;
    let jumpV = -520;

    if (momentum >= 0.65) {
      const factor = Math.min(1.0, (momentum - 0.65) / 0.35);
      jumpV = -960 - (factor * 180);
      if (this.isOverdrive) jumpV *= 1.2;

      this.scaleY = 1.55;
      this.scaleX = 0.62;
      this.isFlipping = true;
      this.flipProgress = 0;

      sounds.playJump('spring');
      particleSystem.addScreenShake(5, 0.16);
      particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 30, '#00f0ff');

      const shout = momentum > 1.0 ? 'HYPER SPRING!' : 'SPRING JUMP!';
      particleSystem.addFloatingText(this.x + this.width / 2, this.y - 22, shout, '#00f0ff', 18);
    } else if (momentum >= 0.25) {
      const factor = (momentum - 0.25) / 0.40;
      jumpV = -720 - (factor * 150);
      if (this.isOverdrive) jumpV *= 1.15;

      this.scaleY = 1.34;
      this.scaleX = 0.76;
      if (Math.abs(this.vx) > 160) {
        this.isFlipping = true;
        this.flipProgress = 0;
      }

      sounds.playJump('sprint');
      particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 14, '#ffaa00');
    } else {
      jumpV = -520;
      this.scaleY = 1.18;
      this.scaleX = 0.88;
      sounds.playJump('normal');
      particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 6, '#ffffff');
    }

    this.vy = jumpV;
  }

  performDoubleJump(particleSystem) {
    this.vy = this.isOverdrive ? -700 : -560;
    this.isGrounded = false;
    this.isFlipping = true;
    this.flipProgress = 0;
    this.scaleY = 1.45;
    this.scaleX = 0.72;

    sounds.playJump(true);
    particleSystem.addSparks(this.x + this.width / 2, this.y + this.height - 2, 22, '#00f0ff');
    particleSystem.addFloatingText(this.x + this.width / 2, this.y - 20, 'DOUBLE JUMP!', '#00f0ff', 16);
    particleSystem.addScreenShake(3, 0.12);
  }

  stompRebound(particleSystem) {
    this.vy = PHYSICS.STOMP_BOOST_V;
    this.isGrounded = false;
    this.currentPlatform = null;
    this.jumpsLeft = 1;
    this.dashCooldown = 0; // Stomp resets Air-Dash!
    this.corkscrewWindow = ACROBATICS.CORKSCREW_WINDOW; // Opens Corkscrew Spin-Cancel!
    this.scaleY = 1.4;
    this.scaleX = 0.7;
    sounds.playHeadStomp();
    particleSystem.addSparks(this.x + this.width / 2, this.y + this.height, 14, '#ffb700');
    particleSystem.addScreenShake(6, 0.2);
  }

  takeDamage(amt, particleSystem) {
    if (this.isInvulnerable) {
      particleSystem.addFloatingText(this.x + this.width / 2, this.y - 18, 'EVADED!', '#00f0ff', 14);
      return false;
    }
    this.hp = Math.max(0, this.hp - amt);
    this.scaleX = 1.2;
    this.scaleY = 0.8;
    particleSystem.addScreenShake(8, 0.25);
    particleSystem.addSparks(this.x + this.width / 2, this.y + this.height / 2, 12, '#ff2a4b');
    return true;
  }

  render(ctx, cameraY, activeWeapon = 'RIFLE') {
    const isFacingLeft = Math.cos(this.aimAngle) < 0;
    const isMovingForward = (isFacingLeft && this.vx < -25) || (!isFacingLeft && this.vx > 25);
    const isStrafing = (isFacingLeft && this.vx > 25) || (!isFacingLeft && this.vx < -25);

    let action = 'IDLE';
    if (this.isDashing) {
      action = 'AIR_DASH';
    } else if (this.isGrappling) {
      action = 'GRAPPLE';
    } else if (this.isSliding) {
      action = 'SLIDE';
    } else if (this.isCorkscrew) {
      action = 'CORKSCREW';
    } else if (this.isFastFalling) {
      action = 'STOMP';
    } else if (this.isWallSliding) {
      action = 'WALL_SLIDE';
    } else if (this.isWallKicking) {
      action = 'WALL_KICK';
    } else if (this.isFlipping) {
      action = 'FLIP';
    } else if (!this.isGrounded) {
      action = 'JUMP';
    } else if (isStrafing) {
      action = 'STRAFE';
    } else if (isMovingForward) {
      action = 'RUN';
    }
    this.currentAction = action;

    const screenY = this.y - cameraY;

    // 0. Draw Electromagnetic Grapple Tether Line
    if (this.isGrappling && this.grappleTarget) {
      const gx = this.grappleTarget.x;
      const gy = this.grappleTarget.y - cameraY;
      const px = this.x + this.width / 2;
      const py = screenY + this.height / 2;

      ctx.save();
      ctx.strokeStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(gx, gy);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(gx, gy);
      ctx.stroke();

      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(gx, gy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 1. Render Speed Ghost Afterimages
    for (const g of this.ghosts) {
      ctx.save();
      const gAlpha = Math.max(0, Math.min(1, g.alpha * (this.isOverdrive || this.isDashing ? 0.65 : 0.35)));
      ctx.globalAlpha = gAlpha;
      const gScreenY = g.y - cameraY;
      ctx.translate(g.x + this.width / 2, gScreenY + this.height / 2);
      ctx.rotate(g.tilt);
      ctx.scale(g.scaleX, g.scaleY);

      sprites.drawHero(ctx, {
        action: g.action,
        isFacingLeft: g.isFacingLeft,
        flipProgress: g.flipProgress,
        corkscrewProgress: g.corkscrewProgress || 0,
        dashDirX: g.dashDirX || 1,
        dashDirY: g.dashDirY || 0,
        aimAngle: g.aimAngle,
        weaponType: activeWeapon,
        isShooting: false,
        recoil: 0,
        wallKickFacing: g.wallKickFacing,
        runAnimTimer: this.runAnimTimer
      });
      ctx.restore();
    }

    // 2. Render Main Commando Hero
    ctx.save();
    ctx.translate(this.x + this.width / 2, screenY + this.height / 2);
    ctx.rotate(this.tilt);
    ctx.scale(this.scaleX, this.scaleY);

    if (this.isOverdrive) {
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 20;
    }

    sprites.drawHero(ctx, {
      action,
      isFacingLeft: this.isSliding ? (this.slideDir < 0) : isFacingLeft,
      flipProgress: this.flipProgress,
      corkscrewProgress: this.corkscrewProgress,
      dashDirX: this.dashDirX,
      dashDirY: this.dashDirY,
      isInvulnerable: this.iFrameTimer > 0,
      aimAngle: this.aimAngle,
      weaponType: activeWeapon,
      isShooting: this.isShooting,
      recoil: Math.max(0, this.shootTimer / 0.16),
      wallKickFacing: this.wallKickDirection,
      runAnimTimer: this.runAnimTimer
    });

    ctx.restore();

    // 3. Diegetic Acrobatic Cooldown Micro-Pips (Dash & Grapple)
    if (this.dashCooldown > 0 || this.grappleCooldown > 0) {
      const cx = this.x + this.width / 2;
      const py = screenY - 12;
      ctx.save();
      if (this.dashCooldown > 0) {
        const pct = 1 - (this.dashCooldown / ACROBATICS.DASH_COOLDOWN);
        ctx.fillStyle = 'rgba(8, 14, 24, 0.8)';
        ctx.fillRect(cx - 18, py, 16, 3);
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(cx - 18, py, 16 * pct, 3);
      }
      if (this.grappleCooldown > 0) {
        const pct = 1 - (this.grappleCooldown / ACROBATICS.GRAPPLE_COOLDOWN);
        ctx.fillStyle = 'rgba(8, 14, 24, 0.8)';
        ctx.fillRect(cx + 2, py, 16, 3);
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(cx + 2, py, 16 * pct, 3);
      }
      ctx.restore();
    }

    // 4. Render Sprint Momentum Spring Gauge below boots
    if (this.isGrounded && this.sprintMomentum > 0.15) {
      ctx.save();
      const meterW = 34;
      const meterH = 3.5;
      const meterX = this.x + this.width / 2 - meterW / 2;
      const meterY = screenY + this.height + 4;
      const fillW = Math.min(meterW, meterW * (this.sprintMomentum / 1.0));
      const isSpringReady = this.sprintMomentum >= 0.65;

      ctx.fillStyle = 'rgba(10, 15, 25, 0.75)';
      ctx.fillRect(meterX - 1, meterY - 1, meterW + 2, meterH + 2);
      ctx.strokeStyle = isSpringReady ? '#00f0ff' : 'rgba(255, 170, 0, 0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(meterX - 1, meterY - 1, meterW + 2, meterH + 2);

      ctx.fillStyle = isSpringReady ? '#00f0ff' : '#ffaa00';
      if (isSpringReady) {
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 8;
      }
      ctx.fillRect(meterX, meterY, fillW, meterH);

      if (isSpringReady) {
        ctx.font = '900 8px Orbitron, sans-serif';
        ctx.fillStyle = '#00f0ff';
        ctx.textAlign = 'center';
        ctx.fillText('⚡SPRING', this.x + this.width / 2, meterY + 12);
      }
      ctx.restore();
    }
  }
}
