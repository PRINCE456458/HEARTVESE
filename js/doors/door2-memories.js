import { compressImageFile, escapeHtml, interpolate, saveConfig, saveProgress } from '../storage.js';
import { soundEngine } from '../audio.js';

function renderPlaceholderArt(mem) {
  const [c1, c2] = mem.palette || ['#2d124d', '#f4a7c1'];
  return `
    <div class="memory-placeholder" style="background: linear-gradient(135deg, ${c1}, #0a0518 65%, ${c2}55);">
      <svg width="84" height="84" viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="40" cy="40" r="28" stroke="${c2}" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="4 4"/>
        <path d="M40 54C40 54 22 42.5 22 31C22 25.5 26.5 21 32 21C35.3 21 38.3 22.7 40 25.3C41.7 22.7 44.7 21 48 21C53.5 21 58 25.5 58 31C58 42.5 40 54 40 54Z" fill="${c2}" fill-opacity="0.28" stroke="${c2}" stroke-width="1.6"/>
        <circle cx="59" cy="20" r="2" fill="#ffffff"/>
        <circle cx="20" cy="24" r="1.4" fill="${c2}"/>
      </svg>
    </div>
  `;
}

export function renderDoor2Memories(container, ctx) {
  const { config, progress, onCompleteDoor, onBackToHub, openModal, closeModal, showToast } = ctx;
  const viewedSet = new Set(progress.doors[2].viewedIds || []);

  const markViewed = (id) => {
    viewedSet.add(id);
    progress.doors[2].viewedIds = Array.from(viewedSet);
    saveProgress(progress);
  };

  const openMemoryEditor = (existing = null) => {
    const isNew = !existing;
    const mem = existing || {
      id: 'm_' + Date.now(),
      title: '',
      date: '',
      caption: '',
      palette: ['#2d124d', '#f4a7c1'],
      image: '',
    };

    openModal(isNew ? 'Add a Memory' : 'Edit Memory', `
      <form id="memory-edit-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="mem-title">Memory Title</label>
          <input id="mem-title" type="text" required maxlength="60" value="${escapeHtml(mem.title)}" placeholder="e.g., Sunset Coffee" />
        </div>
        <div class="field-group">
          <label class="field-label" for="mem-date">Date or Chapter</label>
          <input id="mem-date" type="text" maxlength="40" value="${escapeHtml(mem.date)}" placeholder="e.g., October 14" />
        </div>
        <div class="field-group">
          <label class="field-label" for="mem-caption">Caption</label>
          <textarea id="mem-caption" rows="3" maxlength="240" placeholder="Write the story behind this moment...">${escapeHtml(mem.caption)}</textarea>
        </div>
        <div class="field-group">
          <label class="field-label" for="mem-file">Upload Photo (automatically optimized)</label>
          <input id="mem-file" type="file" accept="image/*" />
          <span class="field-hint">Or paste an image URL below. Leave blank to keep celestial placeholder artwork.</span>
        </div>
        <div class="field-group">
          <label class="field-label" for="mem-url">Photo URL (Optional)</label>
          <input id="mem-url" type="url" value="${mem.image && !mem.image.startsWith('data:') ? escapeHtml(mem.image) : ''}" placeholder="https://..." />
        </div>
        <div class="row-actions" style="justify-content:flex-end;margin-top:8px;">
          ${mem.image ? '<button type="button" id="mem-clear-photo" class="btn-glass btn-sm">Remove Photo</button>' : ''}
          <button type="submit" class="btn-glow btn-primary-glow">Save Memory</button>
        </div>
      </form>
    `);

    let uploadedDataUrl = mem.image || '';
    const fileInput = document.getElementById('mem-file');
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        uploadedDataUrl = await compressImageFile(file);
        showToast('Photo optimized and ready to save.');
      } catch (err) {
        showToast(err.message || 'Could not load image.');
      }
    });

    const clearBtn = document.getElementById('mem-clear-photo');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        uploadedDataUrl = '';
        document.getElementById('mem-url').value = '';
        showToast('Photo cleared — celestial placeholder will be shown.');
      });
    }

    document.getElementById('memory-edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('mem-title').value.trim() || 'Untitled Memory';
      const date = document.getElementById('mem-date').value.trim() || 'Timeless';
      const caption = document.getElementById('mem-caption').value.trim();
      const urlVal = document.getElementById('mem-url').value.trim();

      mem.title = title;
      mem.date = date;
      mem.caption = caption;
      mem.image = urlVal || uploadedDataUrl || '';

      if (isNew) {
        config.memories.unshift(mem);
      }
      if (!saveConfig(config)) {
        showToast('Storage quota reached — try a smaller photo.');
        return;
      }
      closeModal();
      soundEngine.playSfx('sparkle');
      showToast(isNew ? 'New memory added to Memory Lane.' : 'Memory updated.');
      renderGallery();
    });
  };

  const openLightbox = (mem) => {
    markViewed(mem.id);
    soundEngine.playSfx('soft');
    openModal(escapeHtml(mem.title), `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="border-radius:16px;overflow:hidden;max-height:360px;">
          ${mem.image ? `<img src="${escapeHtml(mem.image)}" alt="${escapeHtml(mem.title)}" style="width:100%;max-height:360px;object-fit:contain;background:#07040e;" />` : renderPlaceholderArt(mem)}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="chamber-badge">${escapeHtml(mem.date)}</span>
          <button id="lb-edit-btn" type="button" class="btn-glass btn-sm">Edit Caption / Photo</button>
        </div>
        <p style="margin:0;color:var(--text-secondary);font-size:0.98rem;">${escapeHtml(interpolate(mem.caption, progress.player))}</p>
      </div>
    `);
    document.getElementById('lb-edit-btn').addEventListener('click', () => {
      openMemoryEditor(mem);
    });
    updateCompletionBanner();
  };

  const updateCompletionBanner = () => {
    const statusEl = container.querySelector('#memory-status-text');
    const claimBtn = container.querySelector('#claim-memory-stars');
    if (!statusEl || !claimBtn) return;
    const count = viewedSet.size;
    const needed = Math.min(3, config.memories.length);
    if (progress.doors[2].completed) {
      statusEl.textContent = `Memory Lane sealed (${count} memories explored) — 3 Stars earned.`;
      claimBtn.textContent = 'Return to Mystery Doors';
    } else if (count >= needed) {
      statusEl.textContent = `You explored ${count} memories — ready to claim your stars!`;
      claimBtn.disabled = false;
      claimBtn.classList.remove('is-locked');
      claimBtn.textContent = 'Claim 3 Stars & Unlock Door 3';
    } else {
      statusEl.textContent = `Tap any ${needed - count} more memory card(s) to explore & unlock Door 3.`;
    }
  };

  const renderGallery = () => {
    const needed = Math.min(3, config.memories.length);
    const ready = viewedSet.size >= needed || progress.doors[2].completed;

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop">
        <div class="section-header compact" style="margin-bottom:14px;">
          <span class="section-kicker">DOOR 2 — MEMORY LANE</span>
          <h2 class="section-title">Moments Woven in Starlight</h2>
          <p class="section-desc">Tap any card to relive the moment, or add your own photos, captions, and dates.</p>
        </div>

        <div class="memory-toolbar">
          <span id="memory-status-text" class="field-hint"></span>
          <div class="row-actions">
            <button id="add-memory-btn" type="button" class="btn-glass btn-sm">+ Add Photo / Memory</button>
            <button id="claim-memory-stars" type="button" class="btn-glow btn-primary-glow btn-sm ${ready ? '' : 'is-locked'}" ${ready ? '' : 'disabled'}>
              ${progress.doors[2].completed ? 'Return to Mystery Doors' : 'Claim 3 Stars & Unlock Door 3'}
            </button>
          </div>
        </div>

        <div class="memory-grid" id="memory-grid">
          ${config.memories
            .map(
              (mem) => `
            <article class="memory-card" data-id="${escapeHtml(mem.id)}">
              <div class="memory-visual" role="button" tabindex="0" aria-label="View ${escapeHtml(mem.title)}">
                ${mem.image ? `<img src="${escapeHtml(mem.image)}" alt="${escapeHtml(mem.title)}" loading="lazy" />` : renderPlaceholderArt(mem)}
                <span class="memory-date-tag">${escapeHtml(mem.date)}</span>
              </div>
              <div class="memory-body">
                <h3 class="memory-title">${escapeHtml(mem.title)}</h3>
                <p class="memory-caption">${escapeHtml(interpolate(mem.caption, progress.player))}</p>
                <div class="memory-card-actions">
                  <button type="button" class="btn-glass btn-sm mem-open-btn" style="flex:1;">Open</button>
                  <button type="button" class="btn-glass btn-sm mem-edit-btn">Edit</button>
                </div>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    `;

    updateCompletionBanner();

    container.querySelector('#add-memory-btn').addEventListener('click', () => {
      soundEngine.playSfx('click');
      openMemoryEditor(null);
    });

    container.querySelector('#claim-memory-stars').addEventListener('click', () => {
      if (!progress.doors[2].completed && viewedSet.size >= needed) {
        onCompleteDoor(2, 3);
        soundEngine.playSfx('celebrate');
        showToast('Door 2 complete! Door 3 (Puzzle World) unlocked.');
      }
      onBackToHub();
    });

    container.querySelectorAll('.memory-card').forEach((card) => {
      const id = card.dataset.id;
      const mem = config.memories.find((m) => m.id === id);
      if (!mem) return;
      card.querySelector('.memory-visual').addEventListener('click', () => openLightbox(mem));
      card.querySelector('.mem-open-btn').addEventListener('click', () => openLightbox(mem));
      card.querySelector('.mem-edit-btn').addEventListener('click', () => openMemoryEditor(mem));
    });
  };

  renderGallery();
}
