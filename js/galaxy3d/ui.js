import { ACHIEVEMENT_DEFS, GALAXY3D_LEVELS } from './levels.js';
import { LostGalaxyEngine } from './engine.js';
import { escapeHtml } from '../storage.js';
import { soundEngine } from '../audio.js';

const SAVE_KEY = 'heartverse_lost_galaxy_v1';
const SETTINGS_KEY = 'heartverse_lost_galaxy_settings_v1';

let threeLoadPromise = null;

function loadThreeGlobal() {
  if (window.THREE?.WebGLRenderer) return Promise.resolve(window.THREE);
  if (threeLoadPromise) return threeLoadPromise;

  const sources = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
  ];

  threeLoadPromise = new Promise((resolve, reject) => {
    let sourceIndex = 0;
    const tryNextSource = () => {
      if (window.THREE?.WebGLRenderer) {
        resolve(window.THREE);
        return;
      }
      if (sourceIndex >= sources.length) {
        reject(new Error('The 3D graphics library could not be loaded. Check your internet connection and retry.'));
        return;
      }

      const script = document.createElement('script');
      script.src = sources[sourceIndex++];
      script.async = true;
      let settled = false;
      const finish = (loaded) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        script.onload = null;
        script.onerror = null;
        if (loaded && window.THREE?.WebGLRenderer) {
          resolve(window.THREE);
          return;
        }
        script.remove();
        tryNextSource();
      };
      const timeoutId = window.setTimeout(() => finish(false), 7000);
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    };
    tryNextSource();
  }).catch((error) => {
    threeLoadPromise = null;
    throw error;
  });

  return threeLoadPromise;
}

export function getDefault3DSave() {
  return {
    started: false,
    currentLevel: 1,
    unlockedLevel: 1,
    totalStars: 0,
    achievements: [],
    levels: {
      1: { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false },
      2: { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false },
      3: { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false },
      4: { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false },
      5: { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false },
    },
  };
}

export function load3DSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return getDefault3DSave();
    const parsed = JSON.parse(raw);
    const def = getDefault3DSave();
    return {
      ...def,
      ...parsed,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      levels: { ...def.levels, ...(parsed.levels || {}) },
    };
  } catch {
    return getDefault3DSave();
  }
}

export function save3DSave(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return { quality: 'high', sensitivity: 1.0, invertY: false, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return { quality: 'high', sensitivity: 1.0, invertY: false };
  }
}

function saveSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function mountLostGalaxy3D(container, ctx) {
  const { player, onExitToHeartverse, showToast } = ctx;
  let saveState = load3DSave();
  let settings = loadSettings();
  let engine = null;
  let achTimeout = null;
  let disposed = false;
  let loadToken = 0;

  container.innerHTML = `
    <div class="g3d-shell">
      <canvas id="g3d-canvas"></canvas>

      <!-- In-Game HUD -->
      <div id="g3d-hud" class="g3d-hud is-hidden">
        <div class="g3d-hud-top">
          <div class="g3d-hud-panel">
            <div class="g3d-level-badge" id="g3d-hud-world">LEVEL 01</div>
            <div class="g3d-level-name" id="g3d-hud-name">Floating Island</div>
            <div class="g3d-stats-row">
              <span class="stars-badge">★ <span id="g3d-hud-stars">0 / 10</span></span>
              <span style="color:var(--accent-lavender);">Total: <strong id="g3d-hud-total">0</strong></span>
              <span id="g3d-hud-shields" style="color:#ff8fb1;">♥♥♥</span>
            </div>
          </div>

          <div class="g3d-hud-panel g3d-mission-box">
            <strong style="font-size:0.78rem;letter-spacing:0.12em;color:var(--accent-pink);">MISSION TRACKER</strong>
            <ul class="g3d-mission-list" id="g3d-mission-list"></ul>
          </div>

          <div class="g3d-hud-actions">
            <button id="g3d-pause-btn" type="button" class="btn-glass btn-sm">Pause</button>
          </div>
        </div>

        <button id="g3d-interact-prompt" type="button" class="g3d-interact-prompt is-hidden"></button>
        <div id="g3d-ach-banner" class="g3d-achievement-banner is-hidden"></div>
        <div class="g3d-controls-hint">WASD / Arrows: Move • Space: Jump • Shift: Run • E: Interact • Drag: Camera • Esc: Pause</div>

        <!-- Mobile Joystick & Touch Controls -->
        <div class="g3d-touch-layer is-auto-hidden">
          <div id="g3d-joystick" class="g3d-joystick-zone" aria-label="Movement Joystick">
            <div id="g3d-joystick-knob" class="g3d-joystick-knob"></div>
          </div>
          <div class="g3d-touch-buttons">
            <button id="g3d-btn-run" type="button" class="g3d-touch-btn">RUN</button>
            <button id="g3d-btn-interact" type="button" class="g3d-touch-btn">USE [E]</button>
            <button id="g3d-btn-jump" type="button" class="g3d-touch-btn g3d-touch-jump">JUMP</button>
          </div>
        </div>
      </div>

      <!-- Main Menu / Pause / Loading / Level Complete Overlays -->
      <div id="g3d-overlay" class="g3d-overlay"></div>
    </div>
  `;

  const canvas = container.querySelector('#g3d-canvas');
  const hud = container.querySelector('#g3d-hud');
  const overlay = container.querySelector('#g3d-overlay');
  const interactPrompt = container.querySelector('#g3d-interact-prompt');
  const achBanner = container.querySelector('#g3d-ach-banner');

  const showOverlay = (html) => {
    overlay.innerHTML = html;
    overlay.classList.remove('is-hidden');
  };

  const hideOverlay = () => {
    overlay.classList.add('is-hidden');
    overlay.innerHTML = '';
  };

  const showAchievement = (def) => {
    achBanner.textContent = `Achievement Unlocked: ${def.title} — ${def.desc}`;
    achBanner.classList.remove('is-hidden');
    clearTimeout(achTimeout);
    achTimeout = window.setTimeout(() => {
      achBanner.classList.add('is-hidden');
    }, 3600);
  };

  const updateHud = (info) => {
    container.querySelector('#g3d-hud-world').textContent = `LEVEL 0${info.level.id} / 05`;
    container.querySelector('#g3d-hud-name').textContent = info.level.name;
    container.querySelector('#g3d-hud-stars').textContent = `${info.starsCollected} / ${info.starsTotal}`;
    container.querySelector('#g3d-hud-total').textContent = String(info.totalStars);
    container.querySelector('#g3d-hud-shields').textContent = '♥'.repeat(Math.max(0, info.shields));

    const starsDone = info.starsCollected >= info.starsTotal;
    const puzzDone = info.puzzlesDone >= info.puzzlesTotal;

    container.querySelector('#g3d-mission-list').innerHTML = `
      <li class="g3d-mission-item ${starsDone ? 'is-done' : ''}">• Collect ${info.starsTotal} Magical Stars (${info.starsCollected}/${info.starsTotal})</li>
      <li class="g3d-mission-item ${puzzDone ? 'is-done' : ''}">• Solve World Puzzle (${info.puzzlesDone}/${info.puzzlesTotal})</li>
      <li class="g3d-mission-item ${info.treasureOpened ? 'is-done' : ''}">• Optional: Find Hidden Treasure</li>
      <li class="g3d-mission-item ${info.portalUnlocked ? '' : 'opacity-75'}">• ${info.portalUnlocked ? 'Enter the Glowing Portal!' : 'Unlock & Enter Portal'}</li>
    `;
  };

  const ensureEngine = async () => {
    if (engine) return true;
    await loadThreeGlobal();
    if (disposed) return false;
    engine = new LostGalaxyEngine({
      canvas,
      saveState,
      settings,
      accentColor: player?.favColor || '#f4a7c1',
      onHudUpdate: updateHud,
      onInteractPrompt: (msg) => {
        if (msg) {
          interactPrompt.textContent = msg;
          interactPrompt.classList.remove('is-hidden');
        } else {
          interactPrompt.classList.add('is-hidden');
        }
      },
      onAchievement: showAchievement,
      onToast: showToast,
      onProgressSave: (st) => {
        saveState = st;
        save3DSave(saveState);
      },
      onPauseToggle: () => {
        if (!engine || !engine.running) return;
        if (engine.paused) {
          engine.setPaused(false);
          hideOverlay();
        } else {
          openPauseMenu();
        }
      },
      onLevelComplete: (completedLvl, nextLvl) => {
        engine.setPaused(true);
        hud.classList.add('is-hidden');
        showOverlay(`
          <div class="glass-card g3d-menu-card anim-pop">
            <span class="section-kicker">PLANET CLEARED</span>
            <h2 class="g3d-title">${escapeHtml(completedLvl.name)} Complete!</h2>
            <p class="g3d-subtitle">Portal synchronized. Next destination: <strong>${escapeHtml(nextLvl.name)}</strong>.</p>
            <div class="g3d-menu-buttons">
              <button id="g3d-next-lvl-btn" type="button" class="btn-glow btn-primary-glow">Travel to ${escapeHtml(nextLvl.name)}</button>
              <button id="g3d-lvl-menu-btn" type="button" class="btn-glass">Main Menu</button>
            </div>
          </div>
        `);
        overlay.querySelector('#g3d-next-lvl-btn').addEventListener('click', () => {
          launchLevel(nextLvl.id);
        });
        overlay.querySelector('#g3d-lvl-menu-btn').addEventListener('click', () => {
          engine.setPaused(true);
          renderMainMenu();
        });
      },
      onVictory: (st) => {
        engine.setPaused(true);
        hud.classList.add('is-hidden');
        showOverlay(`
          <div class="glass-card g3d-menu-card anim-pop">
            <span class="section-kicker">THE LOST GALAXY RESTORED</span>
            <h2 class="g3d-title">Congratulations, ${escapeHtml(player?.nickname || player?.name || 'Explorer')}!</h2>
            <p class="g3d-subtitle">
              You conquered all 5 worlds of The Lost Galaxy, collected <strong>${st.totalStars}</strong> total stars,
              and unlocked <strong>${st.achievements.length} / ${ACHIEVEMENT_DEFS.length}</strong> achievements.
            </p>
            <div class="g3d-menu-buttons">
              <button id="g3d-vic-replay" type="button" class="btn-glow btn-primary-glow">Replay Level 1</button>
              <button id="g3d-vic-menu" type="button" class="btn-glass">Main Menu</button>
              <button id="g3d-vic-exit" type="button" class="btn-glass">Return to Heartverse Doors</button>
            </div>
          </div>
        `);
        overlay.querySelector('#g3d-vic-replay').addEventListener('click', () => launchLevel(1));
        overlay.querySelector('#g3d-vic-menu').addEventListener('click', renderMainMenu);
        overlay.querySelector('#g3d-vic-exit').addEventListener('click', exit3D);
      },
      onWebGLError: (msg) => {
        hud.classList.add('is-hidden');
        showOverlay(`
          <div class="glass-card g3d-menu-card anim-pop">
            <span class="section-kicker">3D ENGINE NOTICE</span>
            <h2 class="g3d-title">WebGL Unavailable</h2>
            <p class="g3d-subtitle">${escapeHtml(msg)}</p>
            <div class="g3d-menu-buttons">
              <button id="g3d-err-exit" type="button" class="btn-glow btn-primary-glow">Return to Heartverse</button>
            </div>
          </div>
        `);
        overlay.querySelector('#g3d-err-exit').addEventListener('click', exit3D);
      },
    });

    const initialized = engine.init(
      {
        joystickZone: container.querySelector('#g3d-joystick'),
        joystickKnob: container.querySelector('#g3d-joystick-knob'),
        jumpBtn: container.querySelector('#g3d-btn-jump'),
        runBtn: container.querySelector('#g3d-btn-run'),
        interactBtn: container.querySelector('#g3d-btn-interact'),
      },
      settings
    );
    if (!initialized) {
      try { engine.dispose(); } catch (disposeError) { console.warn('Galaxy3D cleanup after initialization failure:', disposeError); }
      engine = null;
    }
    return initialized;
  };

  const launchLevel = async (levelId) => {
    const level = GALAXY3D_LEVELS.find((l) => l.id === levelId) || GALAXY3D_LEVELS[0];
    const token = ++loadToken;
    const isCurrentLaunch = () => !disposed && token === loadToken;

    soundEngine.playSfx('unlock');
    hud.classList.add('is-hidden');
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop">
        <span class="section-kicker">WARPING TO PLANET 0${level.id}</span>
        <h2 class="g3d-title">${escapeHtml(level.name)}</h2>
        <p class="g3d-subtitle">${escapeHtml(level.lore)}</p>
        <div class="g3d-loader-bar"><div id="g3d-load-fill" class="g3d-loader-fill"></div></div>
        <span id="g3d-load-status" class="field-hint">Loading 3D graphics engine...</span>
      </div>
    `);

    const setLoadingState = (percent, message) => {
      if (!isCurrentLaunch()) return;
      const fill = overlay.querySelector('#g3d-load-fill');
      const status = overlay.querySelector('#g3d-load-status');
      if (fill) fill.style.width = `${percent}%`;
      if (status) status.textContent = message;
    };

    try {
      setLoadingState(18, 'Loading 3D graphics engine...');
      const ready = await ensureEngine();
      if (!ready || !isCurrentLaunch()) return;

      setLoadingState(58, 'Building the planet and placing starlight...');
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
      if (!isCurrentLaunch() || !engine) return;

      engine.loadLevel(level.id - 1, false);
      saveState.started = true;
      saveState.currentLevel = level.id;
      save3DSave(saveState);

      setLoadingState(100, 'Almost ready...');
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
      if (!isCurrentLaunch() || !engine) return;

      hideOverlay();
      hud.classList.remove('is-hidden');
      engine.start();
      engine.setPaused(false);
    } catch (error) {
      console.error('The Lost Galaxy could not load:', error);
      if (!isCurrentLaunch()) return;

      if (engine) {
        try { engine.dispose(); } catch (disposeError) { console.warn('Galaxy3D cleanup failed:', disposeError); }
        engine = null;
      }
      hud.classList.add('is-hidden');
      const message = error instanceof Error ? error.message : 'An unexpected error occurred while preparing the 3D world.';
      showOverlay(`
        <div class="glass-card g3d-menu-card anim-pop">
          <span class="section-kicker">COULD NOT START THE 3D WORLD</span>
          <h2 class="g3d-title">Let's try again</h2>
          <p class="g3d-subtitle">${escapeHtml(message)}</p>
          <div class="g3d-menu-buttons">
            <button id="g3d-load-retry" type="button" class="btn-glow btn-primary-glow">Retry Loading</button>
            <button id="g3d-load-menu" type="button" class="btn-glass">Back to Galaxy Menu</button>
          </div>
        </div>
      `);
      overlay.querySelector('#g3d-load-retry')?.addEventListener('click', () => launchLevel(level.id));
      overlay.querySelector('#g3d-load-menu')?.addEventListener('click', renderMainMenu);
    }
  };

  const openPauseMenu = () => {
    if (!engine) return;
    engine.setPaused(true);
    soundEngine.playSfx('soft');
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop">
        <span class="section-kicker">GAME PAUSED</span>
        <h2 class="g3d-title">The Lost Galaxy</h2>
        <p class="g3d-subtitle">Take a breath among the stars, ${escapeHtml(player?.nickname || player?.name || 'Traveler')}.</p>
        <div class="g3d-menu-buttons">
          <button id="g3d-resume-btn" type="button" class="btn-glow btn-primary-glow">Resume Adventure</button>
          <button id="g3d-restart-lvl-btn" type="button" class="btn-glass">Restart Current Level</button>
          <button id="g3d-pause-settings" type="button" class="btn-glass">Settings</button>
          <button id="g3d-pause-menu" type="button" class="btn-glass">Main Menu</button>
          <button id="g3d-pause-exit" type="button" class="btn-glass">Return to Heartverse Doors</button>
        </div>
      </div>
    `);
    overlay.querySelector('#g3d-resume-btn').addEventListener('click', () => {
      hideOverlay();
      engine.setPaused(false);
    });
    overlay.querySelector('#g3d-restart-lvl-btn').addEventListener('click', () => {
      const currId = GALAXY3D_LEVELS[engine.currentLevelIndex].id;
      saveState.levels[currId] = { starsCollected: [], puzzlesDone: [], treasureOpened: false, completed: false };
      save3DSave(saveState);
      launchLevel(currId);
    });
    overlay.querySelector('#g3d-pause-settings').addEventListener('click', () => renderSettingsMenu(openPauseMenu));
    overlay.querySelector('#g3d-pause-menu').addEventListener('click', renderMainMenu);
    overlay.querySelector('#g3d-pause-exit').addEventListener('click', exit3D);
  };

  const renderSettingsMenu = (onBack) => {
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop" style="text-align:left;">
        <span class="section-kicker">3D ENGINE SETTINGS</span>
        <h2 class="g3d-title" style="font-size:2rem;text-align:left;">Preferences</h2>
        <div class="welcome-form" style="margin-top:14px;">
          <div class="field-group">
            <label class="field-label" for="g3d-set-quality">Graphics Quality</label>
            <select id="g3d-set-quality">
              <option value="high" ${settings.quality === 'high' ? 'selected' : ''}>High (Shadows + Full Starfield)</option>
              <option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Performance (Mobile / Low-Power Laptops)</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="g3d-set-sens">Camera Sensitivity (<span id="g3d-sens-val">${settings.sensitivity.toFixed(1)}x</span>)</label>
            <input id="g3d-set-sens" type="range" min="0.4" max="2.0" step="0.1" value="${settings.sensitivity}" />
          </div>
          <label style="display:flex;align-items:center;gap:10px;font-size:0.9rem;cursor:pointer;">
            <input id="g3d-set-invert" type="checkbox" style="width:auto;" ${settings.invertY ? 'checked' : ''} />
            <span>Invert Vertical Camera Look</span>
          </label>
          <div class="row-actions" style="justify-content:space-between;margin-top:10px;">
            <button id="g3d-set-reset-save" type="button" class="btn-glass btn-sm">Reset 3D Save</button>
            <button id="g3d-set-save" type="button" class="btn-glow btn-primary-glow">Save &amp; Back</button>
          </div>
        </div>
      </div>
    `);

    const sensEl = overlay.querySelector('#g3d-set-sens');
    sensEl.addEventListener('input', () => {
      overlay.querySelector('#g3d-sens-val').textContent = `${Number(sensEl.value).toFixed(1)}x`;
    });

    overlay.querySelector('#g3d-set-reset-save').addEventListener('click', () => {
      saveState = getDefault3DSave();
      save3DSave(saveState);
      showToast('3D Adventure save cleared.');
      renderMainMenu();
    });

    overlay.querySelector('#g3d-set-save').addEventListener('click', () => {
      settings = {
        quality: overlay.querySelector('#g3d-set-quality').value,
        sensitivity: Number(sensEl.value),
        invertY: overlay.querySelector('#g3d-set-invert').checked,
      };
      saveSettings(settings);
      engine?.updateSettings(settings);
      showToast('3D settings saved.');
      onBack();
    });
  };

  const renderCreditsMenu = () => {
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop">
        <span class="section-kicker">CREDITS &amp; ACHIEVEMENTS</span>
        <h2 class="g3d-title" style="font-size:2.1rem;">HEARTVERSE: The Lost Galaxy</h2>
        <p class="g3d-subtitle" style="margin-bottom:14px;">
          Built with Three.js, Web Audio API &amp; crafted with care for <strong>${escapeHtml(player?.name || 'You')}</strong>.
        </p>
        <div style="text-align:left;max-height:190px;overflow-y:auto;margin-bottom:16px;">
          ${ACHIEVEMENT_DEFS.map((a) => {
            const unlocked = saveState.achievements.includes(a.id);
            return `
              <div class="admin-list-item" style="padding:10px;opacity:${unlocked ? 1 : 0.55};">
                <strong style="color:${unlocked ? '#f7d08a' : 'var(--text-secondary)'};">${unlocked ? '★' : '☆'} ${escapeHtml(a.title)}</strong>
                <span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(a.desc)}</span>
              </div>
            `;
          }).join('')}
        </div>
        <button id="g3d-cred-back" type="button" class="btn-glow btn-primary-glow">Back to Main Menu</button>
      </div>
    `);
    overlay.querySelector('#g3d-cred-back').addEventListener('click', renderMainMenu);
  };

  const renderWorldSelect = () => {
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop">
        <span class="section-kicker">SELECT PLANET</span>
        <h2 class="g3d-title" style="font-size:2rem;">5 Worlds of The Lost Galaxy</h2>
        <div class="g3d-worlds-grid">
          ${GALAXY3D_LEVELS.map((lvl) => {
            const unlocked = lvl.id <= saveState.unlockedLevel;
            const st = saveState.levels[lvl.id];
            return `
              <button type="button" class="g3d-world-card" data-lvl="${lvl.id}" ${unlocked ? '' : 'disabled'}>
                <span style="font-size:0.7rem;letter-spacing:0.15em;color:var(--accent-pink);">WORLD 0${lvl.id}</span>
                <strong style="font-size:0.95rem;">${escapeHtml(lvl.name)}</strong>
                <span style="font-size:0.76rem;color:var(--text-muted);">
                  ${unlocked ? `★ ${st?.starsCollected?.length || 0}/10 ${st?.completed ? '• Cleared' : ''}` : 'Locked'}
                </span>
              </button>
            `;
          }).join('')}
        </div>
        <button id="g3d-worlds-back" type="button" class="btn-glass">Back</button>
      </div>
    `);
    overlay.querySelectorAll('.g3d-world-card:not(:disabled)').forEach((btn) => {
      btn.addEventListener('click', () => launchLevel(Number(btn.dataset.lvl)));
    });
    overlay.querySelector('#g3d-worlds-back').addEventListener('click', renderMainMenu);
  };

  const renderMainMenu = () => {
    hud.classList.add('is-hidden');
    const canContinue = Boolean(saveState.started);
    showOverlay(`
      <div class="glass-card g3d-menu-card anim-pop">
        <span class="section-kicker">3D OPEN-WORLD ADVENTURE</span>
        <h1 class="g3d-title">HEARTVERSE:<br/>The Lost Galaxy</h1>
        <p class="g3d-subtitle">
          Explore 5 floating worlds, gather magical stars, solve environmental puzzles, and unlock portals across the cosmos.
        </p>
        <div class="g3d-menu-buttons">
          <button id="g3d-play-btn" type="button" class="btn-glow btn-primary-glow btn-lg">Play Adventure</button>
          <button id="g3d-continue-btn" type="button" class="btn-glass" ${canContinue ? '' : 'disabled'}>
            ${canContinue ? `Continue (World 0${saveState.currentLevel} • ${saveState.totalStars} ★)` : 'Continue (No Saved Journey Yet)'}
          </button>
          <button id="g3d-worlds-btn" type="button" class="btn-glass">Select World (1–5)</button>
          <button id="g3d-settings-btn" type="button" class="btn-glass">Settings</button>
          <button id="g3d-credits-btn" type="button" class="btn-glass">Credits &amp; Achievements</button>
          <button id="g3d-exit-btn" type="button" class="text-link">Return to Heartverse Doors</button>
        </div>
      </div>
    `);

    overlay.querySelector('#g3d-play-btn').addEventListener('click', () => {
      soundEngine.playSfx('click');
      launchLevel(1);
    });
    const contBtn = overlay.querySelector('#g3d-continue-btn');
    if (canContinue) {
      contBtn.addEventListener('click', () => launchLevel(saveState.currentLevel || 1));
    }
    overlay.querySelector('#g3d-worlds-btn').addEventListener('click', renderWorldSelect);
    overlay.querySelector('#g3d-settings-btn').addEventListener('click', () => renderSettingsMenu(renderMainMenu));
    overlay.querySelector('#g3d-credits-btn').addEventListener('click', renderCreditsMenu);
    overlay.querySelector('#g3d-exit-btn').addEventListener('click', exit3D);
  };

  const exit3D = () => {
    disposed = true;
    loadToken += 1;
    soundEngine.playSfx('soft');
    if (engine) {
      engine.dispose();
      engine = null;
    }
    onExitToHeartverse();
  };

  container.querySelector('#g3d-pause-btn').addEventListener('click', openPauseMenu);
  interactPrompt.addEventListener('click', () => engine?.handleInteract());

  renderMainMenu();

  return () => {
    disposed = true;
    loadToken += 1;
    clearTimeout(achTimeout);
    if (engine) {
      engine.dispose();
      engine = null;
    }
  };
}
