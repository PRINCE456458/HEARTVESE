import {
  applyThemeToDom,
  completeDoor,
  countCompletedDoors,
  escapeHtml,
  isDoorAccessible,
  isFinalUnlocked,
  loadConfig,
  loadProgress,
  recomputeTotals,
  resetProgressOnly,
  saveProgress,
} from './storage.js';
import { soundEngine } from './audio.js';
import { CosmosScene } from './three-scene.js';
import { renderDoor1Quiz } from './doors/door1-quiz.js';
import { renderDoor2Memories } from './doors/door2-memories.js';
import { renderDoor3Puzzles } from './doors/door3-puzzles.js';
import { renderDoor4Notes } from './doors/door4-notes.js';
import { renderDoor5Garden } from './doors/door5-garden.js';
import { renderMoodExperience } from './mood.js';
import { renderFinalScreen } from './final.js';
import { openCreatorAdminModal } from './admin.js';
import { mountLostGalaxy3D } from './galaxy3d/ui.js';
import { mountDuoArcade } from './duo-arcade.js';
import { mountCozyTown3D } from './cozy-town-3d.js';
import { mountSnackQuest } from './snack-quest.js';

const DOOR_META = [
  {
    num: 1,
    title: 'Get To Know Me',
    desc: '10 playful questions, funny reactions & starlight chemistry.',
    icon: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2.2-2.5 4"/><circle cx="12" cy="17" r="0.7" fill="currentColor"/>',
  },
  {
    num: 2,
    title: 'Memory Lane',
    desc: 'A glowing gallery of moments, editable captions & uploaded photos.',
    icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/>',
  },
  {
    num: 3,
    title: 'Puzzle World',
    desc: 'Celestial Memory Match & Starlight Riddles to unlock new stars.',
    icon: '<path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6L12 2z"/>',
  },
  {
    num: 4,
    title: 'Little Things',
    desc: '100 customizable appreciation notes revealed one spark at a time.',
    icon: '<path d="M12 21s-7-4.5-9-9.5C1.6 7.8 4.2 4 8 4c2.1 0 3.5 1.1 4 2.4C12.5 5.1 13.9 4 16 4c3.8 0 6.4 3.8 5 7.5C19 16.5 12 21 12 21Z"/>',
  },
  {
    num: 5,
    title: 'Secret Garden',
    desc: 'Catch drifting starlight, bloom luminous flowers & unlock the finale.',
    icon: '<circle cx="12" cy="12" r="2.5"/><path d="M12 2a3 3 0 0 1 0 6 3 3 0 0 1 0-6Zm0 14a3 3 0 0 1 0 6 3 3 0 0 1 0-6Zm10-4a3 3 0 0 1-6 0 3 3 0 0 1 6 0ZM8 12a3 3 0 0 1-6 0 3 3 0 0 1 6 0Z"/>',
  },
];

let config = loadConfig();
let progress = recomputeTotals(loadProgress());
let cosmos = null;
let activeChamberCleanup = null;
let activeMoodCleanup = null;
let activeGalaxyCleanup = null;
let activeDuoArcadeCleanup = null;
let activeCozyTownCleanup = null;
let activeSnackQuestCleanup = null;

// DOM Elements
const screens = {
  welcome: document.getElementById('screen-welcome'),
  universe: document.getElementById('screen-universe'),
  doors: document.getElementById('screen-doors'),
  doorView: document.getElementById('screen-door-view'),
  mood: document.getElementById('screen-mood'),
  final: document.getElementById('screen-final'),
  galaxy3d: document.getElementById('screen-galaxy3d'),
  duoArcade: document.getElementById('screen-duo-arcade'),
  cozyTown3D: document.getElementById('screen-cozy-town-3d'),
  snackQuest: document.getElementById('screen-snack-quest'),
};

const hudEl = document.getElementById('game-hud');
const veilEl = document.getElementById('transition-veil');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const toastRegion = document.getElementById('toast-region');

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastRegion.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, 3200);
}

function openModal(title, htmlContent) {
  modalTitle.innerHTML = title;
  modalBody.innerHTML = htmlContent;
  modalBackdrop.classList.remove('is-hidden');
}

function closeModal() {
  modalBackdrop.classList.add('is-hidden');
  modalBody.innerHTML = '';
}

function clearActiveSubCleanups() {
  if (activeChamberCleanup) {
    activeChamberCleanup();
    activeChamberCleanup = null;
  }
  if (activeMoodCleanup) {
    activeMoodCleanup();
    activeMoodCleanup = null;
  }
  if (activeGalaxyCleanup) {
    const cleanup = activeGalaxyCleanup;
    activeGalaxyCleanup = null;
    cleanup();
  }
  if (activeDuoArcadeCleanup) {
    const cleanup = activeDuoArcadeCleanup;
    activeDuoArcadeCleanup = null;
    cleanup();
  }
  if (activeCozyTownCleanup) {
    const cleanup = activeCozyTownCleanup;
    activeCozyTownCleanup = null;
    cleanup();
  }
  if (activeSnackQuestCleanup) {
    const cleanup = activeSnackQuestCleanup;
    activeSnackQuestCleanup = null;
    cleanup();
  }
}

function showScreen(key, skipVeil = false) {
  clearActiveSubCleanups();
  const switchNow = () => {
    Object.entries(screens).forEach(([k, el]) => {
      if (!el) return;
      el.classList.toggle('is-active', k === key);
    });
    // Do not persist the transient 3D canvas screen; restore the normal hub after reload.
    if (key !== 'galaxy3d' && key !== 'duoArcade' && key !== 'cozyTown3D' && key !== 'snackQuest') {
      progress.currentScreen = key;
      saveProgress(progress);
    }

    const showHud = key !== 'welcome' && key !== 'galaxy3d' && key !== 'duoArcade' && key !== 'cozyTown3D' && key !== 'snackQuest' && Boolean(progress.player.name);
    hudEl.classList.toggle('is-hidden', !showHud);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (window.gsap) {
      const target = screens[key];
      if (target) {
        window.gsap.fromTo(target, { opacity: 0.4, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
      }
    }
  };

  if (skipVeil) {
    switchNow();
    return;
  }

  veilEl.classList.add('is-active');
  window.setTimeout(() => {
    switchNow();
    veilEl.classList.remove('is-active');
  }, 240);
}

function refreshHud() {
  recomputeTotals(progress);
  const completed = countCompletedDoors(progress);
  const pct = Math.round((completed / 5) * 100);

  document.getElementById('hud-player-pill').textContent =
    progress.player.nickname || progress.player.name || 'Traveler';
  document.getElementById('hud-doors-label').textContent = `${completed} / 5 Doors`;
  document.getElementById('hud-stars-count').textContent = String(progress.stars);
  document.getElementById('hud-progress-fill').style.width = `${pct}%`;

  const musicBtn = document.getElementById('hud-music-btn');
  const musicLabel = document.getElementById('hud-music-label');
  musicBtn.setAttribute('aria-pressed', String(progress.musicEnabled));
  musicLabel.textContent = progress.musicEnabled ? 'Music On' : 'Music Off';

  const sfxBtn = document.getElementById('hud-sfx-btn');
  const sfxLabel = document.getElementById('hud-sfx-label');
  sfxBtn.setAttribute('aria-pressed', String(progress.sfxEnabled));
  sfxLabel.textContent = progress.sfxEnabled ? 'SFX On' : 'SFX Off';
}

function refreshWelcomeContent() {
  document.getElementById('welcome-heading').textContent = config.welcomeTitle;
  document.getElementById('welcome-subtitle').textContent = config.welcomeSubtitle;
}

function refreshUniverseScreen() {
  const name = progress.player.name || 'Starlight';
  document.getElementById('universe-greeting').textContent = `Hey ${name}, your universe is waiting for you.`;
}

function renderDoorsHub() {
  const grid = document.getElementById('doors-grid');
  grid.innerHTML = DOOR_META.map((meta) => {
    const state = progress.doors[meta.num];
    const unlocked = isDoorAccessible(progress, config, meta.num);
    const completed = Boolean(state?.completed);
    const stars = Number(state?.stars || 0);

    return `
      <article class="door-card ${unlocked ? '' : 'is-locked'} ${completed ? 'is-completed' : ''}" role="listitem">
        <div>
          <div class="door-top">
            <span class="door-num">DOOR 0${meta.num}</span>
            <span class="door-status-pill">${completed ? 'Completed' : unlocked ? 'Unlocked' : 'Locked'}</span>
          </div>
          <div class="door-arch">
            ${
              unlocked
                ? `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${meta.icon}</svg>`
                : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`
            }
          </div>
          <h3 class="door-title">${escapeHtml(meta.title)}</h3>
          <p class="door-desc">${escapeHtml(meta.desc)}</p>
        </div>
        <div>
          <div class="door-stars-row" aria-label="${stars} of 3 stars earned">
            ${[1, 2, 3]
              .map(
                (i) =>
                  `<svg class="${i <= stars ? 'is-earned' : ''}" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`
              )
              .join('')}
          </div>
          <button type="button" class="door-action-btn ${unlocked ? 'btn-glow btn-primary-glow' : 'btn-glass'}" data-door="${meta.num}">
            ${unlocked ? (completed ? 'Revisit Chamber' : 'Open Door') : `Complete Door 0${meta.num - 1} First`}
          </button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.door-action-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const doorNum = Number(btn.dataset.door);
      if (!isDoorAccessible(progress, config, doorNum)) {
        soundEngine.playSfx('soft');
        showToast(`Complete Door 0${doorNum - 1} to unlock Door 0${doorNum}!`);
        return;
      }
      openDoorChamber(doorNum);
    });
  });

  const finalBtn = document.getElementById('open-final-btn');
  const finalLabel = document.getElementById('open-final-label');
  const finalOpen = isFinalUnlocked(progress, config);
  finalBtn.classList.toggle('is-locked', !finalOpen);
  finalLabel.textContent = finalOpen
    ? 'Open The Secret Surprise'
    : `Complete All 5 Doors to Unlock Secret Surprise (${countCompletedDoors(progress)}/5)`;
}

function openDoorChamber(doorNum) {
  soundEngine.playSfx('unlock');
  cosmos?.triggerWarp(0.9);
  const meta = DOOR_META.find((d) => d.num === doorNum);
  document.getElementById('chamber-badge').textContent = `Door 0${doorNum} • ${meta?.title || ''}`;
  const root = document.getElementById('chamber-root');

  const ctx = {
    config,
    progress,
    openModal,
    closeModal,
    showToast,
    onCompleteDoor: (num, stars) => {
      completeDoor(progress, num, stars);
      refreshHud();
      renderDoorsHub();
    },
    onBackToHub: () => {
      soundEngine.playSfx('soft');
      renderDoorsHub();
      showScreen('doors');
    },
    onOpenFinal: () => {
      openFinalSurprise();
    },
  };

  showScreen('doorView');

  window.setTimeout(() => {
    if (doorNum === 1) renderDoor1Quiz(root, ctx);
    else if (doorNum === 2) renderDoor2Memories(root, ctx);
    else if (doorNum === 3) renderDoor3Puzzles(root, ctx);
    else if (doorNum === 4) renderDoor4Notes(root, ctx);
    else if (doorNum === 5) activeChamberCleanup = renderDoor5Garden(root, ctx);
  }, 250);
}

function openMoodSanctuary() {
  soundEngine.playSfx('soft');
  showScreen('mood');
  window.setTimeout(() => {
    const bar = document.getElementById('mood-selector-bar');
    const stage = document.getElementById('mood-stage');
    activeMoodCleanup = renderMoodExperience(bar, stage, {
      progress,
      onHudRefresh: refreshHud,
      showToast,
    });
  }, 250);
}

function openLostGalaxy3D() {
  if (!progress.player.name) {
    showToast('Enter your universe first to start The Lost Galaxy.');
    showScreen('welcome');
    return;
  }

  soundEngine.playSfx('unlock');
  const root = document.getElementById('galaxy3d-root');
  if (!root) {
    showToast('The Lost Galaxy screen is unavailable. Please reload the page.');
    return;
  }

  // A canvas created in a display:none screen can acquire a zero-sized drawing buffer.
  showScreen('galaxy3d', true);
  root.innerHTML = '';

  try {
    activeGalaxyCleanup = mountLostGalaxy3D(root, {
      player: { ...progress.player },
      showToast,
      onExitToHeartverse: () => {
        renderDoorsHub();
        showScreen('doors');
      },
    });
  } catch (error) {
    console.error('Unable to mount The Lost Galaxy:', error);
    root.innerHTML = '<div class="g3d-overlay"><div class="glass-card g3d-menu-card"><h2 class="g3d-title">The Lost Galaxy could not start</h2><p class="g3d-subtitle">Please reload and try again.</p><button id="g3d-return-fallback" class="btn-glow btn-primary-glow" type="button">Return to Heartverse</button></div></div>';
    root.querySelector('#g3d-return-fallback')?.addEventListener('click', () => {
      renderDoorsHub();
      showScreen('doors');
    });
  }
}


function openDuoArcade(initialLocation = null) {
  if (!progress.player.name) {
    showToast('Enter your universe first to visit the Playhouse.');
    showScreen('welcome');
    return;
  }

  soundEngine.playSfx('unlock');
  const root = document.getElementById('duo-arcade-root');
  if (!root) {
    showToast('The Playhouse screen is unavailable. Please reload the page.');
    return;
  }

  // Mount game UI only after its parent screen is visible.
  showScreen('duoArcade', true);
  root.innerHTML = '';

  try {
    activeDuoArcadeCleanup = mountDuoArcade(root, {
      player: { ...progress.player },
      initialLocation,
      onExplore3DTown: openCozyTown3D,
      onOpenSnackQuest: openSnackQuest,
      onExitToHeartverse: () => {
        renderDoorsHub();
        showScreen('doors');
      },
    });
  } catch (error) {
    console.error('Unable to open the Cozy Arcade:', error);
    root.innerHTML = '<div class="duo-arcade"><div class="duo-game-panel"><h2>Playhouse could not open</h2><p>Please return to the Mystery Doors and try again.</p><button id="duo-arcade-return" class="btn-glow btn-primary-glow" type="button">Back to Heartverse</button></div></div>';
    root.querySelector('#duo-arcade-return')?.addEventListener('click', () => {
      renderDoorsHub();
      showScreen('doors');
    });
  }
}



function openSnackQuest() {
  if (!progress.player.name) {
    showToast('Enter your universe first to start Snack Quest.');
    showScreen('welcome');
    return;
  }

  const root = document.getElementById('snack-quest-root');
  if (!root) {
    showToast('Snack Quest is unavailable. Please reload the page.');
    return;
  }

  showScreen('snackQuest', true);
  root.innerHTML = '';
  try {
    activeSnackQuestCleanup = mountSnackQuest(root, {
      showToast,
      onExit: () => openDuoArcade(),
    });
  } catch (error) {
    console.error('Unable to open Snack Quest:', error);
    root.innerHTML = '<div class="sq-crash-fallback"><h2>Snack Quest could not open</h2><p>Please return to the Playhouse and try again.</p><button type="button" id="sq-return-fallback">Back to Playhouse</button></div>';
    root.querySelector('#sq-return-fallback')?.addEventListener('click', () => openDuoArcade());
  }
}

function openCozyTown3D() {
  if (!progress.player.name) {
    showToast('Enter your universe first to visit Cozy Town.');
    showScreen('welcome');
    return;
  }

  soundEngine.playSfx('unlock');
  const root = document.getElementById('cozy-town-3d-root');
  if (!root) {
    showToast('The 3D town screen is unavailable. Please reload the page.');
    return;
  }

  // This canvas must be mounted after its fixed viewport is visible; otherwise
  // some browsers initialise WebGL at a zero/one-pixel size during the veil.
  showScreen('cozyTown3D', true);
  root.innerHTML = '';
  try {
    activeCozyTownCleanup = mountCozyTown3D(root, {
      player: { ...progress.player },
      showToast,
      onVisit: (location) => openDuoArcade(location),
      onExitToPlayhouse: () => openDuoArcade(),
      onExitToHeartverse: () => {
        renderDoorsHub();
        showScreen('doors');
      },
    });
  } catch (error) {
    console.error('Unable to open Cozy Town 3D:', error);
    root.innerHTML = '<div class="ct3d-fallback"><h2>Cozy Town could not start</h2><p>Please return to the Playhouse and try again.</p><button id="ct3d-return-fallback" type="button">Back to Playhouse</button></div>';
    root.querySelector('#ct3d-return-fallback')?.addEventListener('click', () => openDuoArcade());
  }
}

function openFinalSurprise() {
  soundEngine.playSfx('unlock');
  cosmos?.triggerWarp(1.2);
  showScreen('final');
  window.setTimeout(() => {
    renderFinalScreen(document.getElementById('final-root'), {
      config,
      progress,
      cosmos,
      onBackToDoors: () => {
        renderDoorsHub();
        showScreen('doors');
      },
      onReplay: () => {
        progress.finalOpened = false;
        saveProgress(progress);
        refreshUniverseScreen();
        showScreen('universe');
      },
    });
  }, 250);
}

function initWelcomeForm() {
  const form = document.getElementById('welcome-form');
  const nameInput = document.getElementById('input-name');
  const nickInput = document.getElementById('input-nickname');
  const nameError = document.getElementById('name-error');
  const colorLabel = document.getElementById('selected-color-label');
  const customColorInput = document.getElementById('input-fav-color');

  let selectedColor = progress.player.favColor || '#f4a7c1';
  let selectedColorName = progress.player.favColorName || 'Soft Rose';
  let selectedMood = progress.player.mood || 'Happy';

  const swatchBtns = document.querySelectorAll('#color-swatches .swatch-btn');
  swatchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.playSfx('soft');
      swatchBtns.forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      selectedColor = btn.dataset.color;
      selectedColorName = btn.dataset.name;
      colorLabel.textContent = `Starlight tint: ${selectedColorName}`;
      applyThemeToDom(config, { favColor: selectedColor });
      cosmos?.setAccentColor(selectedColor);
    });
  });

  customColorInput.addEventListener('input', (e) => {
    swatchBtns.forEach((b) => b.classList.remove('is-selected'));
    selectedColor = e.target.value;
    selectedColorName = 'Custom Glow';
    colorLabel.textContent = `Starlight tint: Custom (${selectedColor})`;
    applyThemeToDom(config, { favColor: selectedColor });
    cosmos?.setAccentColor(selectedColor);
  });

  const moodPills = document.querySelectorAll('#welcome-mood-pills .mood-pill');
  moodPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      soundEngine.playSfx('soft');
      moodPills.forEach((p) => p.classList.remove('is-selected'));
      pill.classList.add('is-selected');
      selectedMood = pill.dataset.mood;
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawName = nameInput.value.trim();
    if (!rawName) {
      nameError.textContent = 'Please tell me what to call you before entering.';
      nameInput.focus();
      return;
    }
    nameError.textContent = '';

    progress.player = {
      name: rawName,
      nickname: nickInput.value.trim(),
      favColor: selectedColor,
      favColorName: selectedColorName,
      mood: selectedMood,
    };
    saveProgress(progress);
    applyThemeToDom(config, progress.player);
    cosmos?.setAccentColor(config.customAccent || selectedColor);
    cosmos?.triggerWarp(1.3);
    soundEngine.playSfx('unlock');

    refreshHud();
    refreshUniverseScreen();
    showScreen('universe');
  });
}

function initGlobalListeners() {
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  // Screen 2 Portal & CTA
  const enterDoors = () => {
    soundEngine.playSfx('unlock');
    cosmos?.triggerWarp(1.2);
    renderDoorsHub();
    showScreen('doors');
  };
  document.getElementById('begin-adventure-btn').addEventListener('click', enterDoors);
  const portal = document.getElementById('magical-portal');
  portal.addEventListener('click', enterDoors);
  portal.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      enterDoors();
    }
  });

  // Navigation
  document.getElementById('back-to-doors-btn').addEventListener('click', () => {
    soundEngine.playSfx('soft');
    renderDoorsHub();
    showScreen('doors');
  });

  document.getElementById('hud-home-btn').addEventListener('click', () => {
    soundEngine.playSfx('soft');
    renderDoorsHub();
    showScreen('doors');
  });

  document.getElementById('hud-mood-btn').addEventListener('click', openMoodSanctuary);
  document.getElementById('open-mood-from-hub').addEventListener('click', openMoodSanctuary);
  document.getElementById('open-galaxy3d-btn').addEventListener('click', openLostGalaxy3D);
  document.getElementById('open-duo-arcade-btn').addEventListener('click', openDuoArcade);

  document.getElementById('mood-back-btn').addEventListener('click', () => {
    soundEngine.playSfx('soft');
    renderDoorsHub();
    showScreen('doors');
  });

  document.getElementById('open-final-btn').addEventListener('click', () => {
    if (!isFinalUnlocked(progress, config)) {
      soundEngine.playSfx('soft');
      showToast('Complete all 5 Mystery Doors to unlock The Secret Surprise!');
      return;
    }
    openFinalSurprise();
  });

  // Audio controls
  document.getElementById('hud-music-btn').addEventListener('click', () => {
    progress.musicEnabled = !progress.musicEnabled;
    soundEngine.configure({
      musicStyle: config.musicStyle,
      customAudioUrl: config.customAudioUrl,
      musicEnabled: progress.musicEnabled,
    });
    saveProgress(progress);
    refreshHud();
    showToast(progress.musicEnabled ? 'Ambient music enabled.' : 'Music paused.');
  });

  document.getElementById('hud-sfx-btn').addEventListener('click', () => {
    progress.sfxEnabled = !progress.sfxEnabled;
    soundEngine.setSfx(progress.sfxEnabled);
    saveProgress(progress);
    refreshHud();
    if (progress.sfxEnabled) soundEngine.playSfx('sparkle');
  });

  // Creator Admin Mode
  const openAdmin = () =>
    openCreatorAdminModal({
      config,
      progress,
      openModal,
      closeModal,
      showToast,
      cosmos,
      onConfigUpdated: () => {
        refreshWelcomeContent();
        renderDoorsHub();
        refreshHud();
      },
    });

  document.getElementById('hud-admin-btn').addEventListener('click', openAdmin);
  document.getElementById('welcome-admin-link').addEventListener('click', openAdmin);

  // Reset Progress
  document.getElementById('hud-reset-btn').addEventListener('click', () => {
    openModal('Reset Adventure Progress?', `
      <p style="margin-top:0;color:var(--text-secondary);">
        This will clear your collected stars, unlocked doors, and name so you can experience Heartverse fresh from the Welcome Screen.
        Your Creator customizations (photos, questions, 100 notes, and final letter) will remain untouched.
      </p>
      <div class="row-actions" style="justify-content:flex-end;margin-top:18px;">
        <button type="button" id="cancel-reset-btn" class="btn-glass">Cancel</button>
        <button type="button" id="confirm-reset-btn" class="btn-glow btn-primary-glow">Reset Game</button>
      </div>
    `);

    document.getElementById('cancel-reset-btn').addEventListener('click', closeModal);
    document.getElementById('confirm-reset-btn').addEventListener('click', () => {
      progress = resetProgressOnly();
      soundEngine.setMusic(false);
      applyThemeToDom(config, progress.player);
      cosmos?.setAccentColor(config.customAccent || '#f4a7c1');
      closeModal();
      document.getElementById('welcome-form').reset();
      refreshHud();
      showScreen('welcome');
      showToast('Heartverse reset — ready for a new journey.');
    });
  });
}

function showBootFailure(error) {
  console.error('HEARTVERSE failed to initialise:', error);
  Object.values(screens).forEach((screen) => screen?.classList.remove('is-active'));
  screens.welcome?.classList.add('is-active');
  hudEl?.classList.add('is-hidden');
  document.getElementById('boot-loader')?.classList.add('is-done');

  const main = document.getElementById('app-main');
  if (!main) return;
  main.querySelector('.hv-boot-error')?.remove();
  const card = document.createElement('section');
  card.className = 'hv-boot-error';
  card.setAttribute('role', 'alert');
  const heading = document.createElement('strong');
  heading.textContent = 'Heartverse could not finish loading';
  const detail = document.createElement('p');
  detail.textContent = error?.message || 'A startup error stopped the game from opening.';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Reload Heartverse';
  retry.addEventListener('click', () => window.location.reload());
  card.append(heading, detail, retry);
  main.appendChild(card);
}

function bootstrap() {
  try {
  applyThemeToDom(config, progress.player);
  try {
    cosmos = new CosmosScene(document.getElementById('cosmos-canvas'));
    cosmos?.setAccentColor(config.customAccent || progress.player.favColor || '#f4a7c1');
  } catch (error) {
    // The ambient background is decorative; it must never prevent the main game UI from starting.
    console.warn('HEARTVERSE background canvas unavailable; continuing without it.', error);
    cosmos = null;
  }

  soundEngine.configure({
    sfxEnabled: progress.sfxEnabled,
    musicEnabled: false, // Wait for user interaction before starting Web Audio music
    musicStyle: config.musicStyle,
    customAudioUrl: config.customAudioUrl,
  });
  progress.musicEnabled = false;

  refreshWelcomeContent();
  initWelcomeForm();
  initGlobalListeners();
  refreshHud();

  // Restore session if player already entered their name previously
  if (progress.player.name) {
    refreshUniverseScreen();
    renderDoorsHub();
    // Only restore screens that bootstrap can fully render synchronously.
    // Mood, finale, 3D worlds and mini-games need mount functions and must not
    // be restored as empty shells after a browser refresh.
    const resumeScreen = progress.currentScreen === 'universe' ? 'universe' : 'doors';
    showScreen(resumeScreen, true);
  } else {
    showScreen('welcome', true);
  }

  window.setTimeout(() => {
    const loader = document.getElementById('boot-loader');
    if (loader) loader.classList.add('is-done');
  }, 650);
  } catch (error) {
    showBootFailure(error);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
