import { countCompletedDoors, escapeHtml, interpolate, saveProgress } from './storage.js';
import { soundEngine } from './audio.js';

export function renderFinalScreen(root, ctx) {
  const { config, progress, onReplay, onBackToDoors, cosmos } = ctx;
  let opened = Boolean(progress.finalOpened);

  const render = () => {
    const heading = interpolate(config.finalHeading, progress.player);
    const subheading = interpolate(config.finalSubheading, progress.player);
    const letter = interpolate(config.finalMessage, progress.player);
    const completedDoors = countCompletedDoors(progress);

    root.innerHTML = `
      <div class="glass-card final-stage-card anim-pop">
        <span class="section-kicker">THE SECRET SURPRISE</span>
        <h2 id="final-heading" class="section-title" style="margin-top:4px;">${escapeHtml(heading)}</h2>
        <p class="section-desc" style="margin:10px auto 14px;max-width:540px;">${escapeHtml(subheading)}</p>

        <button id="gift-box-btn" class="gift-box-btn ${opened ? 'is-opened' : ''}" type="button" aria-label="${opened ? 'Heart gift opened' : 'Tap to open your heart gift box'}">
          <div class="gift-aura"></div>
          <svg class="gift-svg" viewBox="0 0 140 140" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="giftBodyGrad" x1="20" y1="30" x2="120" y2="125" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#f4a7c1"/>
                <stop offset="55%" stop-color="#c5a8f0"/>
                <stop offset="100%" stop-color="#7c4dff"/>
              </linearGradient>
            </defs>
            <!-- Heart Base -->
            <path d="M70 124C70 124 18 90 18 52C18 34 32 22 49 22C59 22 66 27 70 34C74 27 81 22 91 22C108 22 122 34 122 52C122 90 70 124 70 124Z" fill="url(#giftBodyGrad)" fill-opacity="0.88" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/>
            <!-- Vertical Ribbon -->
            <rect x="64" y="31" width="12" height="90" rx="4" fill="#fff3f8" fill-opacity="0.72"/>
            <!-- Gift Lid & Bow -->
            <g class="gift-lid">
              <path d="M22 48H118" stroke="#fff3f8" stroke-width="10" stroke-linecap="round" stroke-opacity="0.78"/>
              <path d="M70 34C56 14 34 18 42 33C48 41 64 38 70 34Z" fill="#f7d08a"/>
              <path d="M70 34C84 14 106 18 98 33C92 41 76 38 70 34Z" fill="#f7d08a"/>
              <circle cx="70" cy="34" r="6" fill="#ffffff"/>
            </g>
          </svg>
        </button>

        ${
          !opened
            ? `<p class="universe-hint">Tap the glowing heart gift box to open your final message</p>`
            : `
          <div class="final-letter anim-pop">
            <div>${escapeHtml(letter)}</div>
            <div class="final-signature">— ${escapeHtml(config.creatorName)}</div>
          </div>

          <div class="row-actions" style="justify-content:center;margin-top:22px;">
            <span class="chamber-badge">Stars Collected: ${progress.stars} ★</span>
            <span class="chamber-badge">Doors Cleared: ${completedDoors} / 5</span>
            <span class="chamber-badge">Notes Discovered: ${progress.doors[4].revealedIndices.length}</span>
          </div>

          <div class="row-actions" style="justify-content:center;margin-top:24px;">
            <button id="final-explore-btn" type="button" class="btn-glass">Explore Mystery Doors</button>
            <button id="final-replay-btn" type="button" class="btn-glow btn-primary-glow">Replay Universe</button>
          </div>
        `
        }
      </div>
    `;

    root.querySelector('#gift-box-btn').addEventListener('click', () => {
      if (opened) return;
      opened = true;
      progress.finalOpened = true;
      saveProgress(progress);
      cosmos?.triggerWarp(1.4);
      soundEngine.playSfx('celebrate');
      render();
    });

    const exploreBtn = root.querySelector('#final-explore-btn');
    if (exploreBtn) exploreBtn.addEventListener('click', onBackToDoors);

    const replayBtn = root.querySelector('#final-replay-btn');
    if (replayBtn) replayBtn.addEventListener('click', onReplay);
  };

  render();
}
