import { THEME_PRESETS } from './default-data.js';
import {
  applyThemeToDom,
  compressImageFile,
  escapeHtml,
  resetConfigToDefaults,
  saveConfig,
} from './storage.js';
import { soundEngine } from './audio.js';

export function openCreatorAdminModal(ctx) {
  const { config, progress, openModal, closeModal, showToast, onConfigUpdated, cosmos } = ctx;
  let currentTab = 'general';

  function renderStudio(tab = currentTab) {
    currentTab = tab;
    openModal('Heartverse Creator Studio', `
      <div class="admin-notice">
        Changes save immediately to this browser. Use <strong>Backup / Export</strong> to save a JSON copy or bundle defaults before deploying to Vercel.
      </div>
      <div class="admin-tabs">
        ${[
          ['general', 'Welcome & PIN'],
          ['final', 'Final Surprise'],
          ['theme', 'Theme & Music'],
          ['quiz', 'Quiz (Door 1)'],
          ['memories', 'Memories (Door 2)'],
          ['notes', '100 Notes (Door 4)'],
          ['backup', 'Export / Import'],
        ]
          .map(
            ([id, label]) =>
              `<button type="button" class="btn-glass btn-sm admin-tab-btn ${tab === id ? 'is-active' : ''}" data-tab="${id}">${label}</button>`
          )
          .join('')}
      </div>
      <div id="admin-tab-body"></div>
    `);

    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => renderStudio(btn.dataset.tab));
    });

    const body = document.getElementById('admin-tab-body');
    if (tab === 'general') renderGeneralTab(body);
    else if (tab === 'final') renderFinalTab(body);
    else if (tab === 'theme') renderThemeTab(body);
    else if (tab === 'quiz') renderQuizTab(body);
    else if (tab === 'memories') renderMemoriesTab(body);
    else if (tab === 'notes') renderNotesTab(body);
    else if (tab === 'backup') renderBackupTab(body);
  }

  // Ask PIN first unless already unlocked in this session
  if (!window.__hvAdminUnlocked) {
    openModal('Creator Customization Mode', `
      <div class="admin-notice">
        <strong>Security Note:</strong> This frontend PIN is only a casual editing lock stored in browser config — it is not secure authentication and should never hold private secrets.
      </div>
      <form id="admin-pin-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="admin-pin-input">Enter Creator PIN (default: <code>2026</code>)</label>
          <input id="admin-pin-input" type="password" inputmode="numeric" maxlength="12" placeholder="Enter PIN..." required />
          <p id="admin-pin-err" class="field-error"></p>
        </div>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="submit" class="btn-glow btn-primary-glow">Unlock Studio</button>
        </div>
      </form>
    `);

    document.getElementById('admin-pin-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('admin-pin-input').value.trim();
      if (val === String(config.creatorPin || '2026')) {
        window.__hvAdminUnlocked = true;
        soundEngine.playSfx('unlock');
        renderStudio('general');
      } else {
        document.getElementById('admin-pin-err').textContent = 'Incorrect PIN. Check README.md or use your configured PIN.';
      }
    });
    return;
  }

  function renderGeneralTab(body) {
    body.innerHTML = `
      <form id="admin-gen-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="adm-w-title">Welcome Heading</label>
          <input id="adm-w-title" type="text" value="${escapeHtml(config.welcomeTitle)}" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-w-sub">Welcome Subtitle</label>
          <input id="adm-w-sub" type="text" value="${escapeHtml(config.welcomeSubtitle)}" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-creator">Creator Signature</label>
          <input id="adm-creator" type="text" value="${escapeHtml(config.creatorName)}" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-pin">Creator PIN (casual editing lock)</label>
          <input id="adm-pin" type="text" maxlength="12" value="${escapeHtml(config.creatorPin)}" required />
        </div>
        <label style="display:flex;align-items:center;gap:10px;font-size:0.9rem;cursor:pointer;">
          <input id="adm-unlock-all" type="checkbox" style="width:auto;" ${config.unlockAllDoors ? 'checked' : ''} />
          <span>Unlock all 5 Doors &amp; Final Surprise immediately (preview mode)</span>
        </label>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="submit" class="btn-glow btn-primary-glow">Save General Settings</button>
        </div>
      </form>
    `;

    body.querySelector('#admin-gen-form').addEventListener('submit', (e) => {
      e.preventDefault();
      config.welcomeTitle = document.getElementById('adm-w-title').value.trim() || 'Welcome to Heartverse';
      config.welcomeSubtitle = document.getElementById('adm-w-sub').value.trim() || 'A little universe made just for you.';
      config.creatorName = document.getElementById('adm-creator').value.trim() || 'Your Favorite Person';
      config.creatorPin = document.getElementById('adm-pin').value.trim() || '2026';
      config.unlockAllDoors = document.getElementById('adm-unlock-all').checked;
      saveConfig(config);
      onConfigUpdated();
      showToast('General settings saved.');
    });
  };

  function renderFinalTab(body) {
    body.innerHTML = `
      <form id="admin-final-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="adm-f-head">Final Heading (supports {name}, {nickname})</label>
          <input id="adm-f-head" type="text" value="${escapeHtml(config.finalHeading)}" required />
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-f-sub">Final Subheading</label>
          <input id="adm-f-sub" type="text" value="${escapeHtml(config.finalSubheading)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-f-msg">Personal Final Letter</label>
          <textarea id="adm-f-msg" rows="7" required>${escapeHtml(config.finalMessage)}</textarea>
        </div>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="submit" class="btn-glow btn-primary-glow">Save Final Surprise</button>
        </div>
      </form>
    `;

    body.querySelector('#admin-final-form').addEventListener('submit', (e) => {
      e.preventDefault();
      config.finalHeading = document.getElementById('adm-f-head').value.trim();
      config.finalSubheading = document.getElementById('adm-f-sub').value.trim();
      config.finalMessage = document.getElementById('adm-f-msg').value.trim();
      saveConfig(config);
      onConfigUpdated();
      showToast('Final Surprise message updated.');
    });
  };

  function renderThemeTab(body) {
    body.innerHTML = `
      <form id="admin-theme-form" class="welcome-form">
        <div class="field-group">
          <label class="field-label" for="adm-preset">Universe Colour Palette</label>
          <select id="adm-preset">
            ${Object.values(THEME_PRESETS)
              .map(
                (p) =>
                  `<option value="${p.id}" ${config.themePreset === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-accent">Custom Accent Override (leave blank to use visitor's favourite colour)</label>
          <div class="row-actions">
            <input id="adm-accent" type="text" value="${escapeHtml(config.customAccent || '')}" placeholder="#f4a7c1" style="flex:1;" />
            <button type="button" id="adm-clear-accent" class="btn-glass btn-sm">Clear Override</button>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-music-style">Background Music Style</label>
          <select id="adm-music-style">
            <option value="cosmic" ${config.musicStyle === 'cosmic' ? 'selected' : ''}>Dreamy Cosmic Pad (Built-in)</option>
            <option value="musicbox" ${config.musicStyle === 'musicbox' ? 'selected' : ''}>Gentle Music Box (Built-in)</option>
            <option value="custom" ${config.musicStyle === 'custom' ? 'selected' : ''}>Custom Audio URL</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="adm-audio-url">Custom Audio URL (.mp3 / .ogg — optional)</label>
          <input id="adm-audio-url" type="url" value="${escapeHtml(config.customAudioUrl || '')}" placeholder="https://example.com/song.mp3" />
        </div>
        <div class="row-actions" style="justify-content:flex-end;">
          <button type="submit" class="btn-glow btn-primary-glow">Apply Theme &amp; Music</button>
        </div>
      </form>
    `;

    body.querySelector('#adm-clear-accent').addEventListener('click', () => {
      document.getElementById('adm-accent').value = '';
    });

    body.querySelector('#admin-theme-form').addEventListener('submit', (e) => {
      e.preventDefault();
      config.themePreset = document.getElementById('adm-preset').value;
      config.customAccent = document.getElementById('adm-accent').value.trim();
      config.musicStyle = document.getElementById('adm-music-style').value;
      config.customAudioUrl = document.getElementById('adm-audio-url').value.trim();
      saveConfig(config);
      applyThemeToDom(config, progress.player);
      cosmos?.setAccentColor(config.customAccent || progress.player.favColor);
      soundEngine.configure({
        musicStyle: config.musicStyle,
        customAudioUrl: config.customAudioUrl,
      });
      onConfigUpdated();
      showToast('Theme & music settings updated.');
    });
  };

  function renderQuizTab(body) {
    body.innerHTML = `
      <div class="row-actions" style="justify-content:space-between;margin-bottom:12px;">
        <span class="field-hint">${config.quizQuestions.length} questions configured for Door 1.</span>
        <button id="adm-add-q" type="button" class="btn-glass btn-sm">+ Add Question</button>
      </div>
      <div id="adm-q-list">
        ${config.quizQuestions
          .map(
            (q, i) => `
          <div class="admin-list-item" data-qidx="${i}">
            <div class="row-actions" style="justify-content:space-between;">
              <strong>Q${i + 1}</strong>
              <button type="button" class="btn-glass btn-sm adm-del-q" data-qidx="${i}">Delete</button>
            </div>
            <input type="text" class="adm-q-text" value="${escapeHtml(q.question)}" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              ${q.options
                .map(
                  (opt, oi) =>
                    `<input type="text" class="adm-q-opt" data-oidx="${oi}" value="${escapeHtml(opt)}" placeholder="Option ${oi + 1}" />`
                )
                .join('')}
            </div>
            <div class="row-actions">
              <label style="font-size:0.8rem;">Best option (0-3):</label>
              <input type="number" class="adm-q-best" min="0" max="3" value="${Number(q.bestIndex || 0)}" style="width:74px;" />
            </div>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="row-actions" style="justify-content:flex-end;">
        <button id="adm-save-quiz" type="button" class="btn-glow btn-primary-glow">Save Quiz Questions</button>
      </div>
    `;

    body.querySelector('#adm-add-q').addEventListener('click', () => {
      config.quizQuestions.push({
        id: 'q_' + Date.now(),
        question: 'New cosmic question for {name}:',
        options: ['Option A', 'Option B', 'Option C', 'Option D'],
        bestIndex: 0,
        reactions: ['Lovely pick!', 'Great choice!', 'So true!', 'Starlight answer!'],
      });
      renderQuizTab(body);
    });

    body.querySelectorAll('.adm-del-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (config.quizQuestions.length <= 1) {
          showToast('Keep at least one question.');
          return;
        }
        config.quizQuestions.splice(Number(btn.dataset.qidx), 1);
        renderQuizTab(body);
      });
    });

    body.querySelector('#adm-save-quiz').addEventListener('click', () => {
      const items = body.querySelectorAll('.admin-list-item');
      items.forEach((item, idx) => {
        const q = config.quizQuestions[idx];
        if (!q) return;
        q.question = item.querySelector('.adm-q-text').value.trim() || q.question;
        q.options = Array.from(item.querySelectorAll('.adm-q-opt')).map((inp) => inp.value.trim() || 'Choice');
        q.bestIndex = Math.max(0, Math.min(3, Number(item.querySelector('.adm-q-best').value || 0)));
      });
      saveConfig(config);
      onConfigUpdated();
      showToast('Quiz questions saved.');
    });
  };

  function renderMemoriesTab(body) {
    body.innerHTML = `
      <div class="row-actions" style="justify-content:space-between;margin-bottom:12px;">
        <span class="field-hint">${config.memories.length} memories in Door 2.</span>
        <button id="adm-add-mem" type="button" class="btn-glass btn-sm">+ Add Memory</button>
      </div>
      <div id="adm-mem-list" style="max-height:290px;overflow-y:auto;padding-right:4px;">
        ${config.memories
          .map(
            (m, i) => `
          <div class="admin-list-item" data-midx="${i}">
            <div class="row-actions" style="justify-content:space-between;">
              <strong>Memory ${i + 1}</strong>
              <button type="button" class="btn-glass btn-sm adm-del-mem" data-midx="${i}">Delete</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input type="text" class="adm-mem-title" value="${escapeHtml(m.title)}" placeholder="Title" />
              <input type="text" class="adm-mem-date" value="${escapeHtml(m.date)}" placeholder="Date" />
            </div>
            <textarea class="adm-mem-cap" rows="2" placeholder="Caption">${escapeHtml(m.caption)}</textarea>
            <div class="row-actions">
              <input type="file" class="adm-mem-file" data-midx="${i}" accept="image/*" style="flex:1;" />
              <input type="url" class="adm-mem-url" value="${m.image && !m.image.startsWith('data:') ? escapeHtml(m.image) : ''}" placeholder="Or photo URL..." style="flex:1;" />
            </div>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="row-actions" style="justify-content:flex-end;margin-top:12px;">
        <button id="adm-save-mem" type="button" class="btn-glow btn-primary-glow">Save Memories</button>
      </div>
    `;

    body.querySelector('#adm-add-mem').addEventListener('click', () => {
      config.memories.unshift({
        id: 'm_' + Date.now(),
        title: 'New Memory',
        date: 'Special Day',
        caption: 'Write your favorite detail from this moment.',
        palette: ['#2d124d', '#f4a7c1'],
        image: '',
      });
      renderMemoriesTab(body);
    });

    body.querySelectorAll('.adm-del-mem').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (config.memories.length <= 1) {
          showToast('Keep at least one memory card.');
          return;
        }
        config.memories.splice(Number(btn.dataset.midx), 1);
        renderMemoriesTab(body);
      });
    });

    body.querySelectorAll('.adm-mem-file').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageFile(file);
          config.memories[Number(inp.dataset.midx)].image = dataUrl;
          showToast('Photo optimized — click Save Memories to apply.');
        } catch {
          showToast('Could not read image.');
        }
      });
    });

    body.querySelector('#adm-save-mem').addEventListener('click', () => {
      body.querySelectorAll('.admin-list-item').forEach((item, idx) => {
        const m = config.memories[idx];
        if (!m) return;
        m.title = item.querySelector('.adm-mem-title').value.trim() || 'Memory';
        m.date = item.querySelector('.adm-mem-date').value.trim() || 'Timeless';
        m.caption = item.querySelector('.adm-mem-cap').value.trim();
        const urlVal = item.querySelector('.adm-mem-url').value.trim();
        if (urlVal) m.image = urlVal;
      });
      if (!saveConfig(config)) {
        showToast('Storage limit reached — try smaller photos.');
        return;
      }
      onConfigUpdated();
      showToast('Memories saved.');
    });
  }

  function renderNotesTab(body) {
    body.innerHTML = `
      <div class="field-group" style="margin-bottom:12px;">
        <label class="field-label" for="adm-note-search">Filter ${config.appreciationNotes.length} Appreciation Messages</label>
        <input id="adm-note-search" type="text" placeholder="Search by keyword or #number..." />
      </div>
      <div id="adm-notes-list" style="max-height:290px;overflow-y:auto;padding-right:4px;"></div>
      <div class="row-actions" style="justify-content:flex-end;margin-top:12px;">
        <button id="adm-save-notes" type="button" class="btn-glow btn-primary-glow">Save All Notes</button>
      </div>
    `;

    const listEl = body.querySelector('#adm-notes-list');
    const drawList = (filter = '') => {
      const f = filter.trim().toLowerCase();
      listEl.innerHTML = config.appreciationNotes
        .map((txt, idx) => ({ txt, idx }))
        .filter((x) => !f || x.txt.toLowerCase().includes(f) || String(x.idx + 1).includes(f))
        .slice(0, 40)
        .map(
          ({ txt, idx }) => `
          <div class="admin-list-item">
            <label class="field-label" style="font-size:0.78rem;">Note #${idx + 1}</label>
            <input type="text" class="adm-note-input" data-nidx="${idx}" value="${escapeHtml(txt)}" />
          </div>
        `
        )
        .join('');

      listEl.querySelectorAll('.adm-note-input').forEach((inp) => {
        inp.addEventListener('input', () => {
          config.appreciationNotes[Number(inp.dataset.nidx)] = inp.value;
        });
      });
    };

    drawList();
    body.querySelector('#adm-note-search').addEventListener('input', (e) => drawList(e.target.value));
    body.querySelector('#adm-save-notes').addEventListener('click', () => {
      saveConfig(config);
      onConfigUpdated();
      showToast('Appreciation notes saved.');
    });
  };

  function renderBackupTab(body) {
    body.innerHTML = `
      <div class="welcome-form">
        <p class="field-hint">Export your entire customized Heartverse (questions, memories, 100 notes, theme, final letter) as a JSON backup file, or import one.</p>
        <div class="row-actions">
          <button id="adm-export-btn" type="button" class="btn-glow btn-primary-glow btn-sm">Download Config JSON</button>
          <label class="btn-glass btn-sm" style="cursor:pointer;">
            <span>Import Config JSON</span>
            <input id="adm-import-file" type="file" accept=".json,application/json" style="display:none;" />
          </label>
          <button id="adm-reset-defaults" type="button" class="btn-glass btn-sm">Reset Customizations to Default</button>
        </div>
      </div>
    `;

    body.querySelector('#adm-export-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'heartverse-config.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported heartverse-config.json');
    });

    body.querySelector('#adm-import-file').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        Object.assign(config, parsed);
        saveConfig(config);
        applyThemeToDom(config, progress.player);
        onConfigUpdated();
        showToast('Imported universe configuration successfully!');
        closeModal();
      } catch {
        showToast('Invalid JSON configuration file.');
      }
    });

    body.querySelector('#adm-reset-defaults').addEventListener('click', () => {
      const fresh = resetConfigToDefaults();
      Object.assign(config, fresh);
      applyThemeToDom(config, progress.player);
      onConfigUpdated();
      showToast('Customizations restored to defaults.');
      renderStudio('general');
    });
  };

  renderStudio('general');
}
