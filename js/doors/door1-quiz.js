import { escapeHtml, interpolate } from '../storage.js';
import { soundEngine } from '../audio.js';

export function renderDoor1Quiz(container, ctx) {
  const { config, progress, onCompleteDoor, onBackToHub } = ctx;
  const questions = config.quizQuestions;
  let currentIndex = 0;
  let score = 0;
  let answered = false;

  const renderQuestion = () => {
    const q = questions[currentIndex];
    const pct = Math.round(((currentIndex + (answered ? 1 : 0)) / questions.length) * 100);
    const letters = ['A', 'B', 'C', 'D'];

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop">
        <div class="quiz-progress-row">
          <span>Question ${currentIndex + 1} of ${questions.length}</span>
          <span>Heart Match Score: <strong>${score}</strong></span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>

        <h2 class="quiz-question">${escapeHtml(interpolate(q.question, progress.player))}</h2>

        <div class="quiz-options" id="quiz-options">
          ${q.options
            .map(
              (opt, idx) => `
            <button type="button" class="quiz-option" data-idx="${idx}">
              <span class="quiz-letter">${letters[idx] || idx + 1}</span>
              <span>${escapeHtml(interpolate(opt, progress.player))}</span>
            </button>
          `
            )
            .join('')}
        </div>

        <div id="quiz-reaction-area"></div>
      </div>
    `;

    const optionBtns = container.querySelectorAll('.quiz-option');
    optionBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const chosenIdx = Number(btn.dataset.idx);
        const isBest = chosenIdx === Number(q.bestIndex);
        if (isBest) {
          score++;
          soundEngine.playSfx('sparkle');
        } else {
          soundEngine.playSfx('click');
        }

        optionBtns.forEach((b) => {
          b.disabled = true;
          const idx = Number(b.dataset.idx);
          if (idx === chosenIdx) b.classList.add('is-chosen');
          if (idx === Number(q.bestIndex)) b.classList.add('is-best');
        });

        const rawReaction = q.reactions?.[chosenIdx] || 'Adorable answer — noted in the stars.';
        const reactionText = interpolate(rawReaction, progress.player);
        const reactionArea = container.querySelector('#quiz-reaction-area');
        reactionArea.innerHTML = `
          <div class="quiz-reaction anim-pop">
            <strong>${isBest ? 'Starlight Resonance!' : 'Cosmic Note:'}</strong>
            ${escapeHtml(reactionText)}
          </div>
          <div class="quiz-next-wrap">
            <button id="quiz-next-btn" type="button" class="btn-glow btn-primary-glow">
              <span>${currentIndex + 1 < questions.length ? 'Next Question' : 'Reveal Quiz Result'}</span>
            </button>
          </div>
        `;

        container.querySelector('#quiz-next-btn').addEventListener('click', () => {
          soundEngine.playSfx('soft');
          if (currentIndex + 1 < questions.length) {
            currentIndex++;
            answered = false;
            renderQuestion();
          } else {
            renderSummary();
          }
        });
      });
    });
  };

  const renderSummary = () => {
    const starsEarned = score >= 7 ? 3 : 2;
    progress.doors[1].score = score;
    onCompleteDoor(1, starsEarned);
    soundEngine.playSfx('celebrate');

    const title =
      score >= 8
        ? `Pure Cosmic Sync, ${escapeHtml(progress.player.nickname || progress.player.name)}!`
        : score >= 5
        ? `Warm Starlight Chemistry!`
        : `Playful & Unpredictable!`;

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop" style="text-align:center;">
        <span class="section-kicker">DOOR 1 COMPLETE</span>
        <h2 class="section-title">${title}</h2>
        <p class="section-desc" style="margin:14px auto 22px;max-width:520px;">
          You scored <strong>${score} / ${questions.length}</strong> resonant answers and earned
          <strong>${starsEarned} Stars</strong>. Door 2 (Memory Lane) is now open!
        </p>
        <div class="row-actions" style="justify-content:center;">
          <button id="quiz-replay-btn" type="button" class="btn-glass">Play Again</button>
          <button id="quiz-done-btn" type="button" class="btn-glow btn-primary-glow">Continue to Mystery Doors</button>
        </div>
      </div>
    `;

    container.querySelector('#quiz-replay-btn').addEventListener('click', () => {
      currentIndex = 0;
      score = 0;
      answered = false;
      renderQuestion();
    });
    container.querySelector('#quiz-done-btn').addEventListener('click', () => {
      onBackToHub();
    });
  };

  renderQuestion();
}
