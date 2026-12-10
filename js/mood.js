import { MOOD_PROFILES } from './default-data.js';
import { escapeHtml, interpolate, recomputeTotals, saveProgress } from './storage.js';
import { soundEngine } from './audio.js';

export function renderMoodExperience(selectorBar, stageEl, ctx) {
  const { progress, onHudRefresh, showToast } = ctx;
  let activeCleanup = null;

  const awardMoodBonus = () => {
    if (!progress.moodBonusAwarded) {
      progress.moodBonusAwarded = true;
      recomputeTotals(progress);
      saveProgress(progress);
      onHudRefresh();
      showToast('Mood resonance bonus: +1 Starlight earned!');
    }
  };

  const renderBar = () => {
    const current = progress.player.mood || 'Happy';
    selectorBar.innerHTML = Object.keys(MOOD_PROFILES)
      .map(
        (key) => `
      <button type="button" class="mood-pill ${current === key ? 'is-selected' : ''}" data-mood="${key}" role="tab" aria-selected="${current === key}">
        ${key}
      </button>
    `
      )
      .join('');

    selectorBar.querySelectorAll('.mood-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        progress.player.mood = btn.dataset.mood;
        saveProgress(progress);
        soundEngine.playSfx('soft');
        renderBar();
        renderStage();
      });
    });
  };

  const renderStage = () => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const moodKey = progress.player.mood || 'Happy';
    const profile = MOOD_PROFILES[moodKey] || MOOD_PROFILES.Happy;

    stageEl.innerHTML = `
      <span class="chamber-badge">${escapeHtml(profile.title)}</span>
      <h3 style="font-family:var(--font-display);font-size:1.75rem;margin:2px 0;">
        ${escapeHtml(interpolate(profile.tagline, progress.player))}
      </h3>
      <p style="margin:0;max-width:560px;color:var(--text-secondary);font-size:0.93rem;">
        ${escapeHtml(interpolate(profile.message, progress.player))}
      </p>
      <div id="mood-activity-root" style="width:100%;"></div>
    `;

    const root = stageEl.querySelector('#mood-activity-root');
    switch (profile.activity) {
      case 'fireworks':
        activeCleanup = mountFireworks(root, awardMoodBonus);
        break;
      case 'breathe':
        activeCleanup = mountBreathe(root, awardMoodBonus);
        break;
      case 'constellation':
        activeCleanup = mountConstellation(root, progress.player, awardMoodBonus);
        break;
      case 'catcher':
        activeCleanup = mountCatcher(root, awardMoodBonus);
        break;
      case 'oracle':
      default:
        activeCleanup = mountOracle(root, progress.player, awardMoodBonus);
        break;
    }
  };

  renderBar();
  renderStage();

  return () => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  };
}

function mountFireworks(root, onEngage) {
  root.innerHTML = `
    <canvas id="fw-canvas" class="mood-canvas"></canvas>
    <p class="field-hint" style="margin-top:8px;">Tap or click anywhere on the sky to launch starlight bursts.</p>
  `;
  const canvas = root.querySelector('#fw-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.clientWidth || 680;
  canvas.height = canvas.clientHeight || 260;

  const sparks = [];
  const palette = ['#f4a7c1', '#c5a8f0', '#9be7ff', '#f7d08a', '#ffffff'];
  let burstsCount = 0;
  let rafId = null;

  const launch = (x, y) => {
    burstsCount++;
    if (burstsCount === 3) onEngage();
    soundEngine.playSfx('sparkle');
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 34; i++) {
      const ang = (Math.PI * 2 * i) / 34 + Math.random() * 0.2;
      const spd = 1.2 + Math.random() * 3.4;
      sparks.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1, col });
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    launch(((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height);
  });

  launch(canvas.width * 0.35, canvas.height * 0.45);
  launch(canvas.width * 0.65, canvas.height * 0.4);

  const loop = () => {
    if (!document.body.contains(canvas)) return;
    rafId = requestAnimationFrame(loop);
    ctx.fillStyle = 'rgba(7, 4, 15, 0.22)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.035;
      s.life -= 0.018;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  rafId = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(rafId);
}

function mountBreathe(root, onEngage) {
  root.innerHTML = `
    <div class="breath-orb-wrap">
      <div id="breath-orb" class="breath-orb">Breathe In</div>
    </div>
    <div style="max-width:440px;margin:0 auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
      <input id="worry-input" type="text" maxlength="90" placeholder="Type a small worry to release into the night sky..." style="flex:1;min-width:210px;" />
      <button id="release-worry-btn" type="button" class="btn-glass btn-sm">Release Lantern</button>
    </div>
    <p id="lantern-msg" class="field-hint" style="min-height:20px;margin-top:8px;"></p>
  `;

  const orb = root.querySelector('#breath-orb');
  const phases = [
    { label: 'Breathe In', scale: 'scale(1.38)', ms: 4000 },
    { label: 'Hold Softly', scale: 'scale(1.38)', ms: 3500 },
    { label: 'Breathe Out', scale: 'scale(0.92)', ms: 5000 },
  ];
  let idx = 0;
  let timer = null;

  const step = () => {
    const p = phases[idx % phases.length];
    orb.textContent = p.label;
    orb.style.transform = p.scale;
    idx++;
    timer = window.setTimeout(step, p.ms);
  };
  step();

  root.querySelector('#release-worry-btn').addEventListener('click', () => {
    const inp = root.querySelector('#worry-input');
    const msg = root.querySelector('#lantern-msg');
    const text = inp.value.trim();
    soundEngine.playSfx('soft');
    inp.value = '';
    msg.textContent = text
      ? `Your lantern carrying "${text}" drifted gently into the stars. Take it easy on yourself today.`
      : 'A warm star-lantern drifted upward into the quiet sky.';
    onEngage();
  });

  return () => clearTimeout(timer);
}

function mountConstellation(root, player, onEngage) {
  root.innerHTML = `
    <canvas id="const-canvas" class="mood-canvas"></canvas>
    <div class="row-actions" style="justify-content:center;margin-top:10px;">
      <span id="const-name" class="field-hint">Tap stars on the canvas to connect them (0 connected).</span>
      <button id="const-clear" type="button" class="btn-glass btn-sm">Clear Sky</button>
    </div>
  `;

  const canvas = root.querySelector('#const-canvas');
  const label = root.querySelector('#const-name');
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.clientWidth || 680;
  canvas.height = canvas.clientHeight || 260;

  const stars = Array.from({ length: 16 }, () => ({
    x: 42 + Math.random() * (canvas.width - 84),
    y: 34 + Math.random() * (canvas.height - 68),
  }));
  let path = [];

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (path.length > 1) {
      ctx.strokeStyle = 'rgba(244, 167, 193, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      path.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
      ctx.stroke();
    }

    stars.forEach((s) => {
      const selected = path.includes(s);
      ctx.beginPath();
      ctx.arc(s.x, s.y, selected ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = selected ? '#f7d08a' : '#e4d4ff';
      ctx.fill();
    });
  };
  draw();

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * canvas.width;
    const y = ((e.clientY - r.top) / r.height) * canvas.height;
    let nearest = null;
    let minD = 32;
    stars.forEach((s) => {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < minD) {
        minD = d;
        nearest = s;
      }
    });
    if (nearest && !path.includes(nearest)) {
      path.push(nearest);
      soundEngine.playSfx('sparkle');
      if (path.length >= 4) {
        label.textContent = `Constellation discovered: "Aurora of ${player.nickname || player.name}" (${path.length} stars)`;
        onEngage();
      } else {
        label.textContent = `${path.length} stars connected — connect ${4 - path.length} more to name it.`;
      }
      draw();
    }
  });

  root.querySelector('#const-clear').addEventListener('click', () => {
    path = [];
    label.textContent = 'Tap stars on the canvas to connect them (0 connected).';
    draw();
  });

  return () => {};
}

function mountCatcher(root, onEngage) {
  root.innerHTML = `
    <div class="row-actions" style="justify-content:center;margin-bottom:10px;">
      <span class="chamber-badge" id="catch-score">Caught: 0</span>
      <span class="chamber-badge" id="catch-time">20s</span>
      <button id="catch-start" type="button" class="btn-glow btn-primary-glow btn-sm">Start 20s Burst</button>
    </div>
    <canvas id="catch-canvas" class="mood-canvas"></canvas>
  `;

  const canvas = root.querySelector('#catch-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.clientWidth || 680;
  canvas.height = canvas.clientHeight || 260;

  let running = false;
  let score = 0;
  let timeLeft = 20;
  let meteors = [];
  let rafId = null;
  let timerId = null;

  const spawnMeteor = () => {
    meteors.push({
      x: 30 + Math.random() * (canvas.width - 60),
      y: -15,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 2.3 + Math.random() * 2.2,
      r: 15,
    });
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!running) return;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * canvas.width;
    const y = ((e.clientY - r.top) / r.height) * canvas.height;
    for (let i = meteors.length - 1; i >= 0; i--) {
      if (Math.hypot(meteors[i].x - x, meteors[i].y - y) <= meteors[i].r + 20) {
        meteors.splice(i, 1);
        score++;
        root.querySelector('#catch-score').textContent = `Caught: ${score}`;
        soundEngine.playSfx('sparkle');
        if (score >= 5) onEngage();
        break;
      }
    }
  });

  const loop = () => {
    if (!document.body.contains(canvas)) return;
    rafId = requestAnimationFrame(loop);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!running) {
      ctx.fillStyle = 'rgba(242,232,255,0.65)';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press "Start 20s Burst" and tap falling shooting stars!', canvas.width / 2, canvas.height / 2);
      return;
    }
    if (Math.random() < 0.06 && meteors.length < 6) spawnMeteor();
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx;
      m.y += m.vy;
      if (m.y > canvas.height + 20) {
        meteors.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = '#f7d08a';
      ctx.fill();
    }
  };
  rafId = requestAnimationFrame(loop);

  root.querySelector('#catch-start').addEventListener('click', () => {
    score = 0;
    timeLeft = 20;
    meteors = [];
    running = true;
    root.querySelector('#catch-score').textContent = 'Caught: 0';
    root.querySelector('#catch-time').textContent = '20s';
    clearInterval(timerId);
    timerId = window.setInterval(() => {
      timeLeft--;
      const el = root.querySelector('#catch-time');
      if (el) el.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) {
        running = false;
        clearInterval(timerId);
        soundEngine.playSfx('celebrate');
      }
    }, 1000);
  });

  return () => {
    cancelAnimationFrame(rafId);
    clearInterval(timerId);
  };
}

function mountOracle(root, player, onEngage) {
  const fortunes = [
    `Curious minds like yours, ${player.nickname || player.name}, always notice the hidden warmth in small details.`,
    'Cosmic Whisper: Every single card in Door 4 can be customized — and the Secret Garden hides an aurora finale.',
    'Starlight Fortune: A remarkably good conversation and an unexpected laugh are heading your way soon.',
    'Nebula Insight: You bring more light to ordinary days than you ever pause to measure.',
    'Astrolabe Secret: Look closely at the Mystery Doors — your progress stays saved automatically in this universe.',
  ];
  let deg = 0;

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:12px 0;">
      <div id="astrolabe" class="astrolabe-wheel">
        <svg width="58" height="58" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><polygon points="12 6 14 12 12 18 10 12 12 6"/>
        </svg>
      </div>
      <button id="spin-oracle-btn" type="button" class="btn-glow btn-primary-glow btn-sm">Spin the Astrolabe</button>
      <p id="oracle-output" style="margin:0;max-width:480px;color:var(--glow-white);font-family:var(--font-display);font-size:1.35rem;"></p>
    </div>
  `;

  root.querySelector('#spin-oracle-btn').addEventListener('click', () => {
    deg += 240 + Math.floor(Math.random() * 240);
    root.querySelector('#astrolabe').style.transform = `rotate(${deg}deg)`;
    const pick = fortunes[Math.floor(Math.random() * fortunes.length)];
    root.querySelector('#oracle-output').textContent = `“${pick}”`;
    soundEngine.playSfx('sparkle');
    onEngage();
  });

  return () => {};
}
