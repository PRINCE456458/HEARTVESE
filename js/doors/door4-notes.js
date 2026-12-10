import { escapeHtml, interpolate, saveConfig, saveProgress } from '../storage.js';
import { soundEngine } from '../audio.js';

export function renderDoor4Notes(container, ctx) {
  const { config, progress, onCompleteDoor, onBackToHub, openModal, closeModal, showToast } = ctx;
  const notes = config.appreciationNotes;
  const revealed = new Set(progress.doors[4].revealedIndices || []);
  const favorites = new Set(progress.doors[4].favorites || []);
  const UNLOCK_GOAL = Math.min(8, notes.length);

  let activeIndex =
    revealed.size > 0 ? Array.from(revealed)[revealed.size - 1] : 0;
  if (revealed.size === 0) {
    revealed.add(0);
    progress.doors[4].revealedIndices = [0];
    saveProgress(progress);
  }

  const drawNextNote = () => {
    const unseen = [];
    for (let i = 0; i < notes.length; i++) {
      if (!revealed.has(i)) unseen.push(i);
    }
    if (unseen.length > 0) {
      activeIndex = unseen[Math.floor(Math.random() * unseen.length)];
      revealed.add(activeIndex);
    } else {
      activeIndex = (activeIndex + 1) % notes.length;
    }

    progress.doors[4].revealedIndices = Array.from(revealed);
    saveProgress(progress);
    soundEngine.playSfx('sparkle');

    if (!progress.doors[4].completed && revealed.size >= UNLOCK_GOAL) {
      onCompleteDoor(4, 3);
      soundEngine.playSfx('celebrate');
      showToast('Door 4 complete! Door 5 (Secret Garden) is now unlocked.');
    }
    render();
  };

  const openNoteEditor = (index) => {
    const currentText = notes[index] || '';
    openModal(`Edit Little Thing #${index + 1}`, `
      <form id="single-note-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="single-note-input">Message #${index + 1} (supports {name} and {nickname})</label>
          <textarea id="single-note-input" rows="4" maxlength="280" required>${escapeHtml(currentText)}</textarea>
        </div>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="submit" class="btn-glow btn-primary-glow">Save Message</button>
        </div>
      </form>
    `);

    document.getElementById('single-note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('single-note-input').value.trim();
      if (!val) return;
      notes[index] = val;
      saveConfig(config);
      closeModal();
      soundEngine.playSfx('sparkle');
      showToast(`Message #${index + 1} updated.`);
      render();
    });
  };

  const render = () => {
    const currentNote = interpolate(notes[activeIndex] || '', progress.player);
    const isFav = favorites.has(activeIndex);
    const remainingForUnlock = Math.max(0, UNLOCK_GOAL - revealed.size);
    const discoveredList = Array.from(revealed).slice(-12).reverse();

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop">
        <div class="section-header compact" style="margin-bottom:14px;">
          <span class="section-kicker">DOOR 4 — LITTLE THINGS</span>
          <h2 class="section-title">${notes.length} Reasons You Are Appreciated</h2>
          <p class="section-desc">
            ${
              progress.doors[4].completed
                ? `Unlocked! You have revealed ${revealed.size} of ${notes.length} notes — keep drawing whenever you want a smile.`
                : `Reveal ${remainingForUnlock} more little note(s) to unlock Door 5 (${revealed.size} / ${notes.length} discovered).`
            }
          </p>
        </div>

        <div class="notes-stage">
          <div class="note-card-display anim-pop" id="active-note-card">
            <span class="note-index-tag">LITTLE THING #${activeIndex + 1} OF ${notes.length}</span>
            <p class="note-quote">“${escapeHtml(currentNote)}”</p>
            <div class="row-actions">
              <button id="fav-note-btn" type="button" class="btn-glass btn-sm">
                ${isFav ? '♥ Saved to Favorites' : '♡ Save Favorite'}
              </button>
              <button id="edit-this-note-btn" type="button" class="btn-glass btn-sm">Edit This Note</button>
            </div>
          </div>

          <div class="notes-controls">
            <button id="draw-note-btn" type="button" class="btn-glow btn-primary-glow">
              <span>Reveal Another Little Thing (${revealed.size}/${notes.length})</span>
            </button>
            ${
              progress.doors[4].completed
                ? '<button id="notes-to-hub" type="button" class="btn-glass">Continue to Door 5</button>'
                : ''
            }
          </div>

          <div style="width:100%;text-align:left;">
            <span class="field-hint">Recently Discovered (${revealed.size} unlocked, ${favorites.size} favorited):</span>
            <div class="notes-discovered-grid">
              ${discoveredList
                .map(
                  (idx) => `
                <button type="button" class="mini-note-chip" data-note-idx="${idx}">
                  <strong style="color:var(--accent-pink);">#${idx + 1}${favorites.has(idx) ? ' ♥' : ''}</strong>
                  <div>${escapeHtml(interpolate(notes[idx], progress.player))}</div>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#draw-note-btn').addEventListener('click', drawNextNote);

    container.querySelector('#fav-note-btn').addEventListener('click', () => {
      if (favorites.has(activeIndex)) {
        favorites.delete(activeIndex);
        soundEngine.playSfx('soft');
      } else {
        favorites.add(activeIndex);
        soundEngine.playSfx('sparkle');
      }
      progress.doors[4].favorites = Array.from(favorites);
      saveProgress(progress);
      render();
    });

    container.querySelector('#edit-this-note-btn').addEventListener('click', () => {
      openNoteEditor(activeIndex);
    });

    const toHub = container.querySelector('#notes-to-hub');
    if (toHub) toHub.addEventListener('click', onBackToHub);

    container.querySelectorAll('.mini-note-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeIndex = Number(chip.dataset.noteIdx);
        soundEngine.playSfx('soft');
        render();
      });
    });
  };

  render();
}
