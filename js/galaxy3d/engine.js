import { ACHIEVEMENT_DEFS, GALAXY3D_LEVELS } from './levels.js';
import { createPlayerCharacter } from './player.js';
import { buildLevelWorld } from './world-builder.js';
import { GalaxyControls } from './controls.js';
import { soundEngine } from '../audio.js';

export class LostGalaxyEngine {
  constructor(opts) {
    this.canvas = opts.canvas;
    this.onHudUpdate = opts.onHudUpdate;
    this.onInteractPrompt = opts.onInteractPrompt;
    this.onAchievement = opts.onAchievement;
    this.onLevelComplete = opts.onLevelComplete;
    this.onVictory = opts.onVictory;
    this.onPauseToggle = opts.onPauseToggle;
    this.onToast = opts.onToast;
    this.onProgressSave = opts.onProgressSave;
    this.onWebGLError = opts.onWebGLError;

    this.THREE = window.THREE;
    this.quality = opts.settings?.quality || 'high';
    this.accentColor = opts.accentColor || '#f4a7c1';

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.playerRig = null;
    this.world = null;
    this.controls = null;

    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    // Physics state
    this.pos = { x: 0, y: 2.2, z: 10 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.playerYaw = Math.PI;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.invulnTimer = 0;
    this.shields = 3;
    this.lastSafePos = { x: 0, y: 2.2, z: 10 };
    this.currentInteractable = null;

    // Particle bursts
    this.particles = [];

    // Game save state
    this.saveState = opts.saveState;
    this.currentLevelIndex = 0;
  }

  init(controlEls, settings) {
    if (!this.THREE) {
      this.onWebGLError?.('Three.js library failed to load. Check your connection and reload.');
      return false;
    }
    try {
      const test = document.createElement('canvas');
      const gl = test.getContext('webgl2') || test.getContext('webgl') || test.getContext('experimental-webgl');
      if (!gl) throw new Error('WebGL unavailable');
      gl.getExtension?.('WEBGL_lose_context')?.loseContext();

      this.renderer = new this.THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: this.quality === 'high',
        powerPreference: 'high-performance',
      });
    } catch (error) {
      console.error('Galaxy3D renderer initialization failed:', error);
      const detail = error instanceof Error && error.message ? error.message : 'Unknown WebGL initialization error';
      this.onWebGLError?.('WebGL 3D rendering could not start: ' + detail);
      return false;
    }

    this.applyQuality(settings?.quality || 'high');
    this.scene = new this.THREE.Scene();
    const initialRect = this.canvas.getBoundingClientRect();
    this.camera = new this.THREE.PerspectiveCamera(
      60,
      Math.max(1, initialRect.width || window.innerWidth) / Math.max(1, initialRect.height || window.innerHeight),
      0.1,
      400
    );

    this.playerRig = createPlayerCharacter(this.THREE, this.accentColor);
    this.scene.add(this.playerRig.root);

    this.controls = new GalaxyControls({
      canvas: this.canvas,
      ...controlEls,
      onInteract: () => this.handleInteract(),
      onPause: () => this.onPauseToggle?.(),
    });
    if (settings) this.controls.setSettings(settings);

    this._onResize = () => {
      if (!this.renderer || !this.camera) return;
      const rect = this.canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width || window.innerWidth);
      const height = Math.max(1, rect.height || window.innerHeight);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.applyQuality(this.quality);
    };
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.canvas);
    }

    return true;
  }

  applyQuality(q) {
    this.quality = q === 'low' ? 'low' : 'high';
    if (!this.renderer) return;
    const cap = this.quality === 'high' ? 1.75 : 1.0;
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = this.quality === 'high';
  }

  updateSettings(settings) {
    if (settings.quality && settings.quality !== this.quality) {
      this.applyQuality(settings.quality);
      if (this.world) {
        this.loadLevel(this.currentLevelIndex, true);
      }
    }
    this.controls?.setSettings(settings);
  }

  loadLevel(levelIdx, preserveCollectibles = false) {
    const idx = Math.max(0, Math.min(GALAXY3D_LEVELS.length - 1, levelIdx));
    this.currentLevelIndex = idx;
    const level = GALAXY3D_LEVELS[idx];

    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    this.clearParticles();

    this.world = buildLevelWorld(this.THREE, this.scene, level, this.quality);

    // Restore saved level collectibles if continuing
    const lvlSave = this.saveState.levels[level.id] || {
      starsCollected: [],
      puzzlesDone: [],
      treasureOpened: false,
      completed: false,
    };
    this.saveState.levels[level.id] = lvlSave;

    if (!preserveCollectibles) {
      lvlSave.starsCollected.forEach((starIdx) => {
        const st = this.world.starEntities[starIdx];
        if (st) {
          st.collected = true;
          st.group.visible = false;
        }
      });
      lvlSave.puzzlesDone.forEach((pid) => {
        const pz = this.world.puzzleEntities.find((p) => p.id === pid);
        if (pz) this.activatePuzzleVisual(pz);
      });
      if (lvlSave.treasureOpened && this.world.treasureEntity) {
        this.world.treasureEntity.opened = true;
        this.world.treasureEntity.lid.position.y = 1.15;
        this.world.treasureEntity.lid.rotation.x = -0.7;
      }
    }

    this.pos = { ...level.spawn };
    this.vel = { x: 0, y: 0, z: 0 };
    this.lastSafePos = { ...level.spawn };
    this.shields = 3;
    this.invulnTimer = 0;
    this.grounded = false;
    this.controls.camYaw = 0;
    this.camera.position.set(
      this.pos.x,
      this.pos.y + 1.55 + Math.sin(this.controls.camPitch) * this.controls.camDist,
      this.pos.z + Math.cos(this.controls.camPitch) * this.controls.camDist
    );
    this.camera.lookAt(this.pos.x, this.pos.y + 1.55, this.pos.z);

    this.checkPortalUnlock(false);
    this.emitHud();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (!this.paused) {
        this.step(dt);
      }
      this.renderer?.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  setPaused(p) {
    this.paused = Boolean(p);
  }

  step(dt) {
    this.elapsed += dt;
    const level = GALAXY3D_LEVELS[this.currentLevelIndex];
    const lvlSave = this.saveState.levels[level.id];

    // 1. Movement input (camera-relative)
    const input = this.controls.getMovementInput();
    const speedMax = input.running ? 10.6 : 6.6;
    const yaw = this.controls.camYaw;

    // Forward vector along camera view on XZ plane
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const wishX = rightX * input.moveX + fwdX * -input.moveZ;
    const wishZ = rightZ * input.moveX + fwdZ * -input.moveZ;
    const wishLen = Math.hypot(wishX, wishZ);

    const accel = this.grounded ? 14 : 6.5;
    const targetVx = wishLen > 0.01 ? (wishX / wishLen) * speedMax : 0;
    const targetVz = wishLen > 0.01 ? (wishZ / wishLen) * speedMax : 0;

    this.vel.x += (targetVx - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (targetVz - this.vel.z) * Math.min(1, dt * accel);

    if (wishLen > 0.08) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    }

    // Jump + Coyote Time
    if (this.grounded) this.coyoteTimer = 0.13;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (input.jump && this.coyoteTimer > 0) {
      this.vel.y = 11.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      soundEngine.playSfx('soft');
    }

    // Gravity
    this.vel.y -= 25.0 * dt;

    // 2. Integrate & Resolve Platform Collisions
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    // World outer boundaries
    this.pos.x = Math.max(-42, Math.min(42, this.pos.x));
    this.pos.z = Math.max(-68, Math.min(32, this.pos.z));

    this.grounded = false;
    const r = 0.42;

    for (const box of this.world.colliders) {
      const withinXZ =
        this.pos.x + r > box.minX &&
        this.pos.x - r < box.maxX &&
        this.pos.z + r > box.minZ &&
        this.pos.z - r < box.maxZ;

      if (!withinXZ) continue;

      // Landing on top
      if (this.vel.y <= 0 && prevY >= box.topY - 0.35 && this.pos.y <= box.topY + 0.05) {
        this.pos.y = box.topY;
        this.vel.y = 0;
        this.grounded = true;
        // Record safe checkpoint away from edges
        if (
          this.pos.x > box.minX + 0.8 &&
          this.pos.x < box.maxX - 0.8 &&
          this.pos.z > box.minZ + 0.8 &&
          this.pos.z < box.maxZ - 0.8
        ) {
          this.lastSafePos = { x: this.pos.x, y: box.topY + 0.4, z: this.pos.z };
        }
      } else if (this.pos.y < box.topY - 0.35 && this.pos.y + 1.7 > box.bottomY) {
        // Side push-out
        const dxLeft = Math.abs(this.pos.x + r - box.minX);
        const dxRight = Math.abs(box.maxX - (this.pos.x - r));
        const dzFront = Math.abs(this.pos.z + r - box.minZ);
        const dzBack = Math.abs(box.maxZ - (this.pos.z - r));
        const minPen = Math.min(dxLeft, dxRight, dzFront, dzBack);
        if (minPen === dxLeft) this.pos.x = box.minX - r;
        else if (minPen === dxRight) this.pos.x = box.maxX + r;
        else if (minPen === dzFront) this.pos.z = box.minZ - r;
        else this.pos.z = box.maxZ + r;
      }
    }

    // Fall into void -> respawn at last safe platform
    if (this.pos.y < -18) {
      this.pos = { ...this.lastSafePos };
      this.vel = { x: 0, y: 0, z: 0 };
      this.onToast?.('Starlight rescued you back to solid ground!');
      soundEngine.playSfx('soft');
    }

    // 3. Update Player Rig & World
    this.playerRig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.playerRig.root.rotation.y = this.playerYaw;
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.playerRig.root.visible = Math.floor(this.invulnTimer * 16) % 2 === 0;
    } else {
      this.playerRig.root.visible = true;
    }

    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.playerRig.update(dt, {
      speed: hSpeed,
      grounded: this.grounded,
      running: input.running && hSpeed > 6.8,
    });

    this.world.update(dt, this.elapsed);
    this.updateParticles(dt);

    // 4. Star Pickups
    for (const st of this.world.starEntities) {
      if (st.collected) continue;
      const d = Math.hypot(
        this.pos.x - st.group.position.x,
        this.pos.y + 0.9 - st.group.position.y,
        this.pos.z - st.group.position.z
      );
      if (d < 1.65) {
        st.collected = true;
        st.group.visible = false;
        if (!lvlSave.starsCollected.includes(st.index)) {
          lvlSave.starsCollected.push(st.index);
          this.saveState.totalStars += 1;
        }
        this.spawnBurst(st.group.position, 0xf7d08a, 14);
        soundEngine.playSfx('sparkle');
        this.unlockAchievement('first_star');
        this.checkPortalUnlock(true);
        this.saveAndRefresh();
      }
    }

    // 5. Moving Obstacle Collisions
    if (this.invulnTimer <= 0) {
      for (const ob of this.world.obstacleEntities) {
        const d = Math.hypot(
          this.pos.x - ob.group.position.x,
          this.pos.y + 0.85 - ob.group.position.y,
          this.pos.z - ob.group.position.z
        );
        if (d < ob.radius + 0.55) {
          this.invulnTimer = 1.35;
          this.shields -= 1;
          const kx = this.pos.x - ob.group.position.x;
          const kz = this.pos.z - ob.group.position.z;
          const kl = Math.max(0.1, Math.hypot(kx, kz));
          this.vel.x = (kx / kl) * 9;
          this.vel.z = (kz / kl) * 9;
          this.vel.y = 6.5;
          this.spawnBurst(this.pos, 0xff6b9d, 14);
          soundEngine.playSfx('click');

          if (this.shields <= 0) {
            this.shields = 3;
            this.pos = { ...this.lastSafePos };
            this.vel = { x: 0, y: 0, z: 0 };
            this.onToast?.('Shields restored at your last safe checkpoint.');
          } else {
            this.onToast?.(`Watch out for moving sentinels! (${this.shields} shields left)`);
          }
          this.emitHud();
          break;
        }
      }
    }

    // 6. Nearby Interactables (Puzzle, Treasure, Portal)
    this.detectInteractables(lvlSave);

    // 7. Smooth Third-Person Orbital Camera
    const camTargetX = this.pos.x;
    const camTargetY = this.pos.y + 1.55;
    const camTargetZ = this.pos.z;

    const horizDist = Math.cos(this.controls.camPitch) * this.controls.camDist;
    const vertDist = Math.sin(this.controls.camPitch) * this.controls.camDist;
    const desiredCamX = camTargetX + Math.sin(yaw) * horizDist;
    const desiredCamY = camTargetY + vertDist;
    const desiredCamZ = camTargetZ + Math.cos(yaw) * horizDist;

    const camLerp = Math.min(1, dt * 10);
    this.camera.position.x += (desiredCamX - this.camera.position.x) * camLerp;
    this.camera.position.y += (desiredCamY - this.camera.position.y) * camLerp;
    this.camera.position.z += (desiredCamZ - this.camera.position.z) * camLerp;
    this.camera.lookAt(camTargetX, camTargetY, camTargetZ);
  }

  detectInteractables(lvlSave) {
    let found = null;

    for (const pz of this.world.puzzleEntities) {
      if (pz.activated) continue;
      const d = Math.hypot(this.pos.x - pz.x, this.pos.y - pz.y, this.pos.z - pz.z);
      if (d < 2.8) {
        found = { type: 'puzzle', entity: pz, label: `Press [E] to activate ${pz.label}` };
        break;
      }
    }

    if (!found && this.world.treasureEntity && !this.world.treasureEntity.opened) {
      const tr = this.world.treasureEntity;
      const d = Math.hypot(this.pos.x - tr.x, this.pos.y - tr.y, this.pos.z - tr.z);
      if (d < 2.8) {
        found = { type: 'treasure', entity: tr, label: `Press [E] to open ${tr.name}` };
      }
    }

    if (!found) {
      const pt = this.world.portal;
      const d = Math.hypot(this.pos.x - pt.pos.x, this.pos.y - pt.pos.y, this.pos.z - pt.pos.z);
      if (d < 3.1) {
        if (pt.unlocked) {
          found = { type: 'portal', entity: pt, label: 'Press [E] to enter the Portal!' };
        } else {
          const starsNeed = 10 - lvlSave.starsCollected.length;
          const puzzNeed = this.world.puzzleEntities.length - lvlSave.puzzlesDone.length;
          found = {
            type: 'portal_locked',
            label: `Portal Locked — Need ${Math.max(0, starsNeed)} stars & ${Math.max(0, puzzNeed)} puzzle rune(s)`,
          };
        }
      }
    }

    const prevLabel = this.currentInteractable?.label || '';
    this.currentInteractable = found;
    if ((found?.label || '') !== prevLabel) {
      this.onInteractPrompt?.(found ? found.label : '');
    }
  }

  handleInteract() {
    if (!this.running || this.paused || !this.currentInteractable) return;
    const target = this.currentInteractable;
    const level = GALAXY3D_LEVELS[this.currentLevelIndex];
    const lvlSave = this.saveState.levels[level.id];

    this.playerRig.triggerInteract();

    if (target.type === 'puzzle') {
      const pz = target.entity;
      pz.activated = true;
      this.activatePuzzleVisual(pz);
      if (!lvlSave.puzzlesDone.includes(pz.id)) {
        lvlSave.puzzlesDone.push(pz.id);
      }
      this.spawnBurst(pz.group.position, level.accentColor, 18);
      soundEngine.playSfx('unlock');
      this.onToast?.(`${pz.label} harmonized!`);
      this.checkPortalUnlock(true);
      this.saveAndRefresh();
    } else if (target.type === 'treasure') {
      const tr = target.entity;
      tr.opened = true;
      tr.lid.position.y = 1.15;
      tr.lid.rotation.x = -0.7;
      if (!lvlSave.treasureOpened) {
        lvlSave.treasureOpened = true;
        this.saveState.totalStars += 3;
      }
      this.spawnBurst(tr.group.position, 0xf7d08a, 24);
      soundEngine.playSfx('celebrate');
      this.unlockAchievement('treasure_hunter');
      this.onToast?.(`Hidden Treasure Found: ${tr.name} (+3 Bonus Stars)!`);
      this.saveAndRefresh();
    } else if (target.type === 'portal' && this.world.portal.unlocked) {
      this.completeCurrentLevel();
    }
  }

  activatePuzzleVisual(pz) {
    pz.activated = true;
    pz.orbMat.color.setHex(0xf7d08a);
    pz.orbMat.emissive.setHex(0xf7d08a);
    pz.orbMat.emissiveIntensity = 1.0;
    pz.beam.material.opacity = 0.28;
  }

  checkPortalUnlock(notify = true) {
    if (!this.world) return;
    const level = GALAXY3D_LEVELS[this.currentLevelIndex];
    const lvlSave = this.saveState.levels[level.id];
    const allStars = lvlSave.starsCollected.length >= level.stars.length;
    const allPuzzles = lvlSave.puzzlesDone.length >= level.puzzles.length;

    const ready = allStars && allPuzzles;
    this.world.portal.unlocked = ready;
    this.world.portal.coreMat.opacity = ready ? 0.72 : 0.12;
    this.world.portal.ringOuterMat.emissiveIntensity = ready ? 1.15 : 0.3;
    this.world.portal.light.intensity = ready ? 2.2 : 0.6;

    if (ready && notify) {
      soundEngine.playSfx('celebrate');
      this.unlockAchievement('portal_opener');
      this.onToast?.('Portal Unlocked! Head to the sanctum arch to travel onward.');
    }
  }

  completeCurrentLevel() {
    const level = GALAXY3D_LEVELS[this.currentLevelIndex];
    const lvlSave = this.saveState.levels[level.id];
    lvlSave.completed = true;
    if (level.id === 2) this.unlockAchievement('crystal_cleared');

    const nextIdx = this.currentLevelIndex + 1;
    if (nextIdx < GALAXY3D_LEVELS.length) {
      const nextId = GALAXY3D_LEVELS[nextIdx].id;
      this.saveState.unlockedLevel = Math.max(this.saveState.unlockedLevel, nextId);
      this.saveState.currentLevel = nextId;
      this.onProgressSave?.(this.saveState);
      soundEngine.playSfx('celebrate');
      this.onLevelComplete?.(level, GALAXY3D_LEVELS[nextIdx]);
    } else {
      this.unlockAchievement('galaxy_master');
      this.onProgressSave?.(this.saveState);
      soundEngine.playSfx('celebrate');
      this.onVictory?.(this.saveState);
    }
  }

  unlockAchievement(id) {
    if (this.saveState.achievements.includes(id)) return;
    this.saveState.achievements.push(id);
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (def) this.onAchievement?.(def);
  }

  spawnBurst(origin, colorHex, count = 12) {
    const geo = new this.THREE.SphereGeometry(0.11, 6, 6);
    const mat = new this.THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const m = new this.THREE.Mesh(geo, mat.clone());
      m.position.set(origin.x, origin.y + 0.6, origin.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 4;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2 + Math.random() * 4,
        vz: Math.sin(ang) * spd,
        life: 0.75,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 9 * dt;
      p.life -= dt;
      p.mesh.material.opacity = Math.max(0, p.life * 1.3);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  clearParticles() {
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    });
    this.particles = [];
  }

  saveAndRefresh() {
    this.onProgressSave?.(this.saveState);
    this.emitHud();
  }

  emitHud() {
    const level = GALAXY3D_LEVELS[this.currentLevelIndex];
    const lvlSave = this.saveState.levels[level.id];
    this.onHudUpdate?.({
      level,
      starsCollected: lvlSave.starsCollected.length,
      starsTotal: level.stars.length,
      puzzlesDone: lvlSave.puzzlesDone.length,
      puzzlesTotal: level.puzzles.length,
      treasureOpened: lvlSave.treasureOpened,
      portalUnlocked: this.world?.portal?.unlocked || false,
      totalStars: this.saveState.totalStars,
      shields: this.shields,
    });
  }

  dispose() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this._resizeObserver?.disconnect();
    this.controls?.dispose();
    this.world?.dispose();
    this.clearParticles();
    this.renderer?.dispose();
  }
}
