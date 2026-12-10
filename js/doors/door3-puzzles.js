import { escapeHtml, interpolate, saveProgress } from '../storage.js';
import { soundEngine } from '../audio.js';

const MATCH_SYMBOLS = [
  { key: 'moon', label: 'Crescent', svg: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>' },
  { key: 'heart', label: 'Heart', svg: '<path d="M12 21s-7-4.5-9-9.5C1.6 7.8 4.2 4 8 4c2.1 0 3.5 1.1 4 2.4C12.5 5.1 13.9 4 16 4c3.8 0 6.4 3.8 5 7.5C19 16.5 12 21 12 21Z"/>' },
  { key: 'star', label: 'North Star', svg: '<path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6L12 2z"/>' },
  { key: 'flower', label: 'Bloom', svg: '<circle cx="12" cy="12" r="2.5"/><path d="M12 2a3 3 0 0 1 0 6 3 3 0 0 1 0-6Zm0 14a3 3 0 0 1 0 6 3 3 0 0 1 0-6Zm10-4a3 3 0 0 1-6 0 3 3 0 0 1 6 0ZM8 12a3 3 0 0 1-6 0 3 3 0 0 1 6 0Z"/>' },
  { key: 'comet', label: 'Comet', svg: '<circle cx="16" cy="8" r="3"/><path d="M13 11L4 20M11 7L3 15M17 13L9 21"/>' },
  { key: 'key', label: 'Portal Key', svg: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3"/>' },
  { key: 'crown', label: 'Aurora', svg: '<path d="M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8l-2 10Z"/>' },
  { key: 'compass', label: 'Compass', svg: '<circle cx="12" cy="12" r="9"/><polygon points="15 9 13 13 9 15 11 11 15 9"/>' },
];

export function renderDoor3Puzzles(container, ctx) {
  const { config, progress, onCompleteDoor, onBackToHub, showToast } = ctx;
  let activeTab = progress.doors[3].memoryWon && !progress.doors[3].riddlesWon ? 'riddles' : 'memory';

  // Memory Match state
  let cards = [];
  let flipped = [];
  let matchedKeys = new Set();
  let moves = 0;
  let lockBoard = false;

  // Riddles state
  let riddleIdx = 0;
  let solvedRiddles = new Set();

  const shuffleMemory = () => {
    const deck = [...MATCH_SYMBOLS, ...MATCH_SYMBOLS]
      .map((item, idx) => ({ ...item, uid: idx, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort);
    cards = deck;
    flipped = [];
    matchedKeys = new Set();
    moves = 0;
    lockBoard = false;
  };

  shuffleMemory();

  const checkOverallCompletion = () => {
    if (progress.doors[3].memoryWon && progress.doors[3].riddlesWon) {
      onCompleteDoor(3, 3);
      soundEngine.playSfx('celebrate');
      showToast('Puzzle World mastered! Door 4 (Little Things) is unlocked.');
    }
  };

  const renderShell = () => {
    const memDone = progress.doors[3].memoryWon;
    const ridDone = progress.doors[3].riddlesWon;

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop">
        <div class="section-header compact" style="margin-bottom:16px;">
          <span class="section-kicker">DOOR 3 — PUZZLE WORLD</span>
          <h2 class="section-title">Starlight Trials</h2>
          <p class="section-desc">Complete both challenges — Celestial Memory Match &amp; Starlight Riddles — to unlock Door 4.</p>
        </div>

        <div class="puzzle-tabs">
          <button id="tab-memory" type="button" class="mood-pill ${activeTab === 'memory' ? 'is-selected' : ''}">
            1. Memory Match ${memDone ? '✓' : ''}
          </button>
          <button id="tab-riddles" type="button" class="mood-pill ${activeTab === 'riddles' ? 'is-selected' : ''}">
            2. Starlight Riddles ${ridDone ? '✓' : ''}
          </button>
        </div>

        <div id="puzzle-stage"></div>
      </div>
    `;

    container.querySelector('#tab-memory').addEventListener('click', () => {
      activeTab = 'memory';
      soundEngine.playSfx('soft');
      renderShell();
    });

    container.querySelector('#tab-riddles').addEventListener('click', () => {
      activeTab = 'riddles';
      soundEngine.playSfx('soft');
      renderShell();
    });

    const stage = container.querySelector('#puzzle-stage');
    if (activeTab === 'memory') {
      renderMemoryGame(stage);
    } else {
      renderRiddlesGame(stage);
    }
  };

  const renderMemoryGame = (stage) => {
    stage.innerHTML = `
      <div style="text-align:center;">
        <div class="row-actions" style="justify-content:center;margin-bottom:8px;">
          <span class="chamber-badge">Pairs: ${matchedKeys.size} / 8</span>
          <span class="chamber-badge">Moves: ${moves}</span>
          <button id="mem-reset-btn" type="button" class="btn-glass btn-sm">Shuffle Board</button>
        </div>
        <div class="memory-board" id="memory-board">
          ${cards
            .map((c, idx) => {
              const isMatched = matchedKeys.has(c.key);
              const isFlipped = flipped.includes(idx);
              return `
                <button type="button" class="match-card ${isFlipped ? 'is-flipped' : ''} ${isMatched ? 'is-matched' : ''}" data-idx="${idx}" aria-label="Memory card ${idx + 1}">
                  <div class="match-card-inner">
                    <div class="match-face match-front">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2z"/></svg>
                    </div>
                    <div class="match-face match-back">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">${c.svg}</svg>
                      <span>${c.label}</span>
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
        ${
          progress.doors[3].memoryWon
            ? `<p class="field-hint" style="color:#f7d08a;">Memory Match complete! Switch to Starlight Riddles if you haven't solved them yet.</p>`
            : ''
        }
      </div>
    `;

    stage.querySelector('#mem-reset-btn').addEventListener('click', () => {
      soundEngine.playSfx('soft');
      shuffleMemory();
      renderMemoryGame(stage);
    });

    stage.querySelectorAll('.match-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        const card = cards[idx];
        if (lockBoard || flipped.includes(idx) || matchedKeys.has(card.key)) return;

        soundEngine.playSfx('flip');
        flipped.push(idx);
        btn.classList.add('is-flipped');

        if (flipped.length === 2) {
          moves++;
          lockBoard = true;
          const [i1, i2] = flipped;
          if (cards[i1].key === cards[i2].key) {
            matchedKeys.add(cards[i1].key);
            flipped = [];
            lockBoard = false;
            soundEngine.playSfx('sparkle');
            if (matchedKeys.size === MATCH_SYMBOLS.length) {
              progress.doors[3].memoryWon = true;
              saveProgress(progress);
              checkOverallCompletion();
            }
            renderShell();
          } else {
            window.setTimeout(() => {
              flipped = [];
              lockBoard = false;
              renderMemoryGame(stage);
            }, 680);
          }
        }
      });
    });
  };

  const renderRiddlesGame = (stage) => {
    const riddles = config.riddles;
    if (progress.doors[3].riddlesWon && solvedRiddles.size === 0) {
      riddles.forEach((r) => solvedRiddles.add(r.id));
    }

    if (solvedRiddles.size >= riddles.length) {
      stage.innerHTML = `
        <div class="riddle-box anim-pop">
          <span class="chamber-badge">All ${riddles.length} Riddles Solved</span>
          <h3 class="quiz-question">Your mind shines as brightly as the stars, ${escapeHtml(progress.player.nickname || progress.player.name)}.</h3>
          <div class="row-actions" style="justify-content:center;">
            <button id="riddles-replay" type="button" class="btn-glass">Replay Riddles</button>
            ${
              progress.doors[3].completed
                ? '<button id="puzzle-to-hub" type="button" class="btn-glow btn-primary-glow">Continue to Door 4</button>'
                : '<button id="puzzle-to-mem" type="button" class="btn-glow btn-primary-glow">Play Memory Match Next</button>'
            }
          </div>
        </div>
      `;
      stage.querySelector('#riddles-replay').addEventListener('click', () => {
        solvedRiddles.clear();
        riddleIdx = 0;
        renderRiddlesGame(stage);
      });
      const toHub = stage.querySelector('#puzzle-to-hub');
      if (toHub) toHub.addEventListener('click', onBackToHub);
      const toMem = stage.querySelector('#puzzle-to-mem');
      if (toMem) {
        toMem.addEventListener('click', () => {
          activeTab = 'memory';
          renderShell();
        });
      }
      return;
    }

    const current = riddles[riddleIdx % riddles.length];
    stage.innerHTML = `
      <div class="riddle-box anim-pop">
        <span class="chamber-badge">Riddle ${riddleIdx + 1} of ${riddles.length}</span>
        <p class="riddle-prompt">${escapeHtml(interpolate(current.prompt, progress.player))}</p>
        <div class="riddle-choices">
          ${current.choices
            .map(
              (choice) => `
            <button type="button" class="quiz-option riddle-choice-btn" data-choice="${escapeHtml(choice)}">
              <span class="quiz-letter">★</span>
              <span>${escapeHtml(choice)}</span>
            </button>
          `
            )
            .join('')}
        </div>
        <div style="margin-top:16px;">
          <button id="riddle-hint-btn" type="button" class="text-link">Need a starlight hint?</button>
          <p id="riddle-feedback" class="field-hint" style="min-height:20px;margin-top:6px;"></p>
        </div>
      </div>
    `;

    const feedback = stage.querySelector('#riddle-feedback');
    stage.querySelector('#riddle-hint-btn').addEventListener('click', () => {
      soundEngine.playSfx('soft');
      feedback.textContent = `Hint: ${current.hint}`;
    });

    stage.querySelectorAll('.riddle-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.choice;
        if (chosen.toUpperCase() === current.answer.toUpperCase()) {
          soundEngine.playSfx('sparkle');
          solvedRiddles.add(current.id);
          if (solvedRiddles.size >= riddles.length) {
            progress.doors[3].riddlesWon = true;
            saveProgress(progress);
            checkOverallCompletion();
          } else {
            riddleIdx++;
          }
          renderShell();
        } else {
          soundEngine.playSfx('click');
          feedback.textContent = 'Not quite that constellation — try another answer.';
        }
      });
    });
  };

  renderShell();
}
