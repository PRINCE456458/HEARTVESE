import { DEFAULT_CONFIG, THEME_PRESETS } from './default-data.js';

const PROGRESS_KEY = 'heartverse_progress_v1';
const CONFIG_KEY = 'heartverse_config_v1';

export function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function getDefaultProgress() {
  return {
    player: {
      name: '',
      nickname: '',
      favColor: '#f4a7c1',
      favColorName: 'Soft Rose',
      mood: 'Happy',
    },
    currentScreen: 'welcome',
    stars: 0,
    sfxEnabled: true,
    musicEnabled: false,
    doors: {
      1: { unlocked: true, completed: false, stars: 0, score: 0 },
      2: { unlocked: false, completed: false, stars: 0, viewedIds: [] },
      3: { unlocked: false, completed: false, stars: 0, memoryWon: false, riddlesWon: false },
      4: { unlocked: false, completed: false, stars: 0, revealedIndices: [], favorites: [] },
      5: { unlocked: false, completed: false, stars: 0, bloomedIds: [], gardenStars: 0 },
    },
    moodBonusAwarded: false,
    finalOpened: false,
  };
}

export function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return cloneDeep(DEFAULT_CONFIG);
    const parsed = JSON.parse(raw);
    const merged = { ...cloneDeep(DEFAULT_CONFIG), ...parsed };
    if (!Array.isArray(merged.quizQuestions) || merged.quizQuestions.length === 0) {
      merged.quizQuestions = cloneDeep(DEFAULT_CONFIG.quizQuestions);
    }
    if (!Array.isArray(merged.memories) || merged.memories.length === 0) {
      merged.memories = cloneDeep(DEFAULT_CONFIG.memories);
    }
    if (!Array.isArray(merged.appreciationNotes) || merged.appreciationNotes.length === 0) {
      merged.appreciationNotes = cloneDeep(DEFAULT_CONFIG.appreciationNotes);
    }
    if (!Array.isArray(merged.riddles) || merged.riddles.length === 0) {
      merged.riddles = cloneDeep(DEFAULT_CONFIG.riddles);
    }
    if (!Array.isArray(merged.gardenFlowers) || merged.gardenFlowers.length === 0) {
      merged.gardenFlowers = cloneDeep(DEFAULT_CONFIG.gardenFlowers);
    }
    return merged;
  } catch {
    return cloneDeep(DEFAULT_CONFIG);
  }
}

export function saveConfig(config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function resetConfigToDefaults() {
  const fresh = cloneDeep(DEFAULT_CONFIG);
  saveConfig(fresh);
  return fresh;
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw);
    const def = getDefaultProgress();
    return {
      ...def,
      ...parsed,
      player: { ...def.player, ...(parsed.player || {}) },
      doors: {
        1: { ...def.doors[1], ...(parsed.doors?.[1] || {}) },
        2: { ...def.doors[2], ...(parsed.doors?.[2] || {}) },
        3: { ...def.doors[3], ...(parsed.doors?.[3] || {}) },
        4: { ...def.doors[4], ...(parsed.doors?.[4] || {}) },
        5: { ...def.doors[5], ...(parsed.doors?.[5] || {}) },
      },
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function resetProgressOnly() {
  const fresh = getDefaultProgress();
  saveProgress(fresh);
  return fresh;
}

export function recomputeTotals(progress) {
  let totalStars = 0;
  for (let i = 1; i <= 5; i++) {
    totalStars += Number(progress.doors[i]?.stars || 0);
  }
  if (progress.moodBonusAwarded) {
    totalStars += 1;
  }
  progress.stars = totalStars;
  return progress;
}

export function completeDoor(progress, doorNum, starsEarned) {
  const num = Number(doorNum);
  const door = progress.doors[num];
  if (!door) return progress;
  door.completed = true;
  door.stars = Math.max(door.stars || 0, starsEarned);
  if (num < 5 && progress.doors[num + 1]) {
    progress.doors[num + 1].unlocked = true;
  }
  recomputeTotals(progress);
  saveProgress(progress);
  return progress;
}

export function countCompletedDoors(progress) {
  let count = 0;
  for (let i = 1; i <= 5; i++) {
    if (progress.doors[i]?.completed) count++;
  }
  return count;
}

export function isDoorAccessible(progress, config, doorNum) {
  if (config.unlockAllDoors) return true;
  return Boolean(progress.doors[doorNum]?.unlocked);
}

export function isFinalUnlocked(progress, config) {
  if (config.unlockAllDoors) return true;
  return countCompletedDoors(progress) >= 5;
}

export function interpolate(text, player) {
  if (!text) return '';
  const name = (player?.name || 'Starlight').trim();
  const nick = (player?.nickname || '').trim() || name;
  return String(text)
    .replace(/\{name\}/gi, name)
    .replace(/\{nickname\}/gi, nick);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function applyThemeToDom(config, player) {
  const preset = THEME_PRESETS[config.themePreset] || THEME_PRESETS.cosmicRose;
  const root = document.documentElement;
  root.style.setProperty('--bg-deep-purple', preset.deepPurple);
  root.style.setProperty('--bg-midnight', preset.midnight);
  root.style.setProperty('--accent-pink', preset.softPink);
  root.style.setProperty('--accent-lavender', preset.lavender);
  root.style.setProperty('--glow-white', preset.glowWhite);
  const accent = config.customAccent || player?.favColor || preset.softPink;
  root.style.setProperty('--user-accent', accent);
}

export function compressImageFile(file, maxDim = 920, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
