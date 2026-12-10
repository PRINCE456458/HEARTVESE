import { escapeHtml, saveProgress } from '../storage.js';
import { soundEngine } from '../audio.js';

export function renderDoor5Garden(container, ctx) {
  const { config, progress, onCompleteDoor, onOpenFinal, showToast } = ctx;
  const flowers = config.gardenFlowers;
  const bloomedSet = new Set(progress.doors[5].bloomedIds || []);
  let gardenStars = Number(progress.doors[5].gardenStars || 0);
  let rafId = null;

  const renderLayout = () => {
    const allBloomed = bloomedSet.size >= flowers.length;

    container.innerHTML = `
      <div class="glass-card chamber-card anim-pop">
        <div class="section-header compact" style="margin-bottom:14px;">
          <span class="section-kicker">DOOR 5 — SECRET GARDEN</span>
          <h2 class="section-title">The Starlight Conservatory</h2>
          <p class="section-desc">Tap drifting starlight orbs in the night garden to gather dew, then awaken all 6 celestial flowers.</p>
        </div>

        <div class="garden-hud">
          <span class="stars-badge" style="font-size:0.95rem;">
            ★ Garden Starlight: <strong id="garden-star-count">${gardenStars}</strong>
          </span>
          <span class="chamber-badge" id="garden-bloom-count">Bloomed: ${bloomedSet.size} / ${flowers.length}</span>
        </div>

        <div class="garden-canvas-wrap">
          <canvas id="garden-canvas"></canvas>
        </div>

        <div id="garden-surprise-box" class="${allBloomed ? '' : 'is-hidden'}" style="margin-top:18px;padding:18px;border-radius:16px;background:linear-gradient(135deg,rgba(244,167,193,0.2),rgba(197,168,240,0.16));border:1px solid rgba(244,167,193,0.45);text-align:center;">
          <span class="section-kicker">SECRET GARDEN SURPRISE UNLOCKED</span>
          <h3 style="font-family:var(--font-display);font-size:1.65rem;margin:4px 0 8px;">Every Bloom Shines for ${escapeHtml(progress.player.nickname || progress.player.name)}</h3>
          <p style="margin:0 0 14px;color:var(--text-secondary);font-size:0.92rem;">
            The Secret Garden is in full aurora bloom! All five Mystery Doors are now complete — your final surprise awaits.
          </p>
          <button id="garden-final-btn" type="button" class="btn-glow btn-primary-glow">Open The Final Secret Surprise</button>
        </div>

        <div class="garden-flowers-grid" id="garden-flowers-grid">
          ${flowers
            .map((fl) => {
              const isBloomed = bloomedSet.has(fl.id);
              const canAfford = gardenStars >= fl.cost;
              return `
                <div class="flower-slot ${isBloomed ? 'is-bloomed' : ''}">
                  <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
                    <circle cx="20" cy="11" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.14)'}"/>
                    <circle cx="29" cy="18" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
                    <circle cx="25" cy="28" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
                    <circle cx="15" cy="28" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
                    <circle cx="11" cy="18" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.14)'}"/>
                    <circle cx="20" cy="21" r="4.5" fill="${isBloomed ? fl.glow : '#4b3b66'}"/>
                  </svg>
                  <strong style="font-size:0.88rem;">${escapeHtml(fl.name)}</strong>
                  ${
                    isBloomed
                      ? `<p class="flower-whisper">${escapeHtml(fl.whisper)}</p>`
                      : `<button type="button" class="btn-glass btn-sm bloom-btn" data-id="${fl.id}" ${canAfford ? '' : 'disabled'}>
                          Bloom (${fl.cost} ★)
                        </button>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const finalBtn = container.querySelector('#garden-final-btn');
    if (finalBtn) {
      finalBtn.addEventListener('click', () => {
        soundEngine.playSfx('unlock');
        onOpenFinal();
      });
    }

    container.querySelectorAll('.bloom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fl = flowers.find((f) => f.id === btn.dataset.id);
        if (!fl || bloomedSet.has(fl.id) || gardenStars < fl.cost) return;
        gardenStars -= fl.cost;
        bloomedSet.add(fl.id);
        progress.doors[5].gardenStars = gardenStars;
        progress.doors[5].bloomedIds = Array.from(bloomedSet);
        saveProgress(progress);
        soundEngine.playSfx('sparkle');

        if (bloomedSet.size >= flowers.length) {
          onCompleteDoor(5, 3);
          soundEngine.playSfx('celebrate');
          showToast('Secret Garden in full bloom! Final Secret Surprise unlocked!');
        }
        updateFlowerGridAndHud();
      });
    });

    startGardenCanvas();
  };

  const updateFlowerGridAndHud = () => {
    const countEl = container.querySelector('#garden-star-count');
    if (countEl) countEl.textContent = String(gardenStars);
    const bloomEl = container.querySelector('#garden-bloom-count');
    if (bloomEl) bloomEl.textContent = `Bloomed: ${bloomedSet.size} / ${flowers.length}`;

    if (bloomedSet.size >= flowers.length) {
      const box = container.querySelector('#garden-surprise-box');
      if (box) box.classList.remove('is-hidden');
    }

    const grid = container.querySelector('#garden-flowers-grid');
    if (!grid) return;
    grid.innerHTML = flowers
      .map((fl) => {
        const isBloomed = bloomedSet.has(fl.id);
        const canAfford = gardenStars >= fl.cost;
        return `
          <div class="flower-slot ${isBloomed ? 'is-bloomed' : ''}">
            <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="11" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.14)'}"/>
              <circle cx="29" cy="18" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
              <circle cx="25" cy="28" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
              <circle cx="15" cy="28" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.12)'}"/>
              <circle cx="11" cy="18" r="6" fill="${isBloomed ? fl.color : 'rgba(255,255,255,0.14)'}"/>
              <circle cx="20" cy="21" r="4.5" fill="${isBloomed ? fl.glow : '#4b3b66'}"/>
            </svg>
            <strong style="font-size:0.88rem;">${escapeHtml(fl.name)}</strong>
            ${
              isBloomed
                ? `<p class="flower-whisper">${escapeHtml(fl.whisper)}</p>`
                : `<button type="button" class="btn-glass btn-sm bloom-btn" data-id="${fl.id}" ${canAfford ? '' : 'disabled'}>
                    Bloom (${fl.cost} ★)
                  </button>`
            }
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('.bloom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fl = flowers.find((f) => f.id === btn.dataset.id);
        if (!fl || bloomedSet.has(fl.id) || gardenStars < fl.cost) return;
        gardenStars -= fl.cost;
        bloomedSet.add(fl.id);
        progress.doors[5].gardenStars = gardenStars;
        progress.doors[5].bloomedIds = Array.from(bloomedSet);
        saveProgress(progress);
        soundEngine.playSfx('sparkle');
        if (bloomedSet.size >= flowers.length) {
          onCompleteDoor(5, 3);
          soundEngine.playSfx('celebrate');
          showToast('Secret Garden in full bloom! Final Secret Surprise unlocked!');
        }
        updateFlowerGridAndHud();
      });
    });
  };

  const startGardenCanvas = () => {
    const canvas = container.querySelector('#garden-canvas');
    if (!canvas) return;
    const c2d = canvas.getContext('2d');
    const resize = () => {
      canvas.width = canvas.clientWidth || 640;
      canvas.height = canvas.clientHeight || 360;
    };
    resize();

    const orbs = [];
    const bursts = [];
    const fireflies = Array.from({ length: 24 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
    }));

    const spawnOrb = () => {
      orbs.push({
        x: 34 + Math.random() * Math.max(100, canvas.width - 68),
        y: -18,
        vy: 0.7 + Math.random() * 0.85,
        r: 13 + Math.random() * 5,
        sway: Math.random() * Math.PI * 2,
      });
    };

    for (let i = 0; i < 4; i++) {
      spawnOrb();
      orbs[i].y = 40 + i * 55;
    }

    const catchAt = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * canvas.width;
      const y = ((clientY - rect.top) / rect.height) * canvas.height;

      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        const dist = Math.hypot(x - o.x, y - o.y);
        if (dist <= o.r + 22) {
          orbs.splice(i, 1);
          gardenStars += 1;
          progress.doors[5].gardenStars = gardenStars;
          saveProgress(progress);
          soundEngine.playSfx('sparkle');
          for (let p = 0; p < 12; p++) {
            const ang = (Math.PI * 2 * p) / 12;
            bursts.push({
              x: o.x,
              y: o.y,
              vx: Math.cos(ang) * (1.5 + Math.random() * 2),
              vy: Math.sin(ang) * (1.5 + Math.random() * 2),
              life: 1,
            });
          }
          updateFlowerGridAndHud();
          return;
        }
      }
    };

    canvas.addEventListener('pointerdown', (e) => catchAt(e.clientX, e.clientY));

    let tick = 0;
    const loop = () => {
      if (!document.body.contains(canvas)) return;
      rafId = requestAnimationFrame(loop);
      tick++;

      if (tick % 65 === 0 && orbs.length < 7) {
        spawnOrb();
      }

      const w = canvas.width;
      const h = canvas.height;
      c2d.clearRect(0, 0, w, h);

      // Aurora glow when all flowers bloom
      if (bloomedSet.size >= flowers.length) {
        const grad = c2d.createLinearGradient(0, 0, w, h * 0.65);
        grad.addColorStop(0, 'rgba(244, 167, 193, 0.22)');
        grad.addColorStop(0.5, 'rgba(197, 168, 240, 0.18)');
        grad.addColorStop(1, 'rgba(155, 231, 255, 0.16)');
        c2d.fillStyle = grad;
        c2d.fillRect(0, 0, w, h);
      }

      // Draw bloomed flowers along the garden floor
      flowers.forEach((fl, idx) => {
        if (!bloomedSet.has(fl.id)) return;
        const fx = ((idx + 1) / (flowers.length + 1)) * w;
        const fy = h - 42;
        const sway = Math.sin(tick * 0.03 + idx) * 3;
        c2d.strokeStyle = 'rgba(165, 243, 208, 0.55)';
        c2d.lineWidth = 2;
        c2d.beginPath();
        c2d.moveTo(fx, h);
        c2d.quadraticCurveTo(fx + sway, fy + 22, fx + sway, fy);
        c2d.stroke();

        for (let p = 0; p < 5; p++) {
          const ang = (Math.PI * 2 * p) / 5 + tick * 0.006;
          c2d.beginPath();
          c2d.arc(fx + sway + Math.cos(ang) * 9, fy + Math.sin(ang) * 9, 6.5, 0, Math.PI * 2);
          c2d.fillStyle = fl.color;
          c2d.globalAlpha = 0.85;
          c2d.fill();
        }
        c2d.globalAlpha = 1;
        c2d.beginPath();
        c2d.arc(fx + sway, fy, 4.5, 0, Math.PI * 2);
        c2d.fillStyle = fl.glow;
        c2d.fill();
      });

      // Fireflies
      for (const ff of fireflies) {
        ff.x += ff.vx;
        ff.y += ff.vy;
        if (ff.x < 0 || ff.x > w) ff.vx *= -1;
        if (ff.y < 0 || ff.y > h) ff.vy *= -1;
        const alpha = 0.3 + 0.55 * Math.sin(tick * 0.05 + ff.phase);
        c2d.beginPath();
        c2d.arc(ff.x, ff.y, 2, 0, Math.PI * 2);
        c2d.fillStyle = `rgba(247, 208, 138, ${Math.max(0.1, alpha)})`;
        c2d.fill();
      }

      // Catchable starlight orbs
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        o.y += o.vy;
        o.x += Math.sin(tick * 0.04 + o.sway) * 0.5;
        if (o.y > h + 24) {
          orbs.splice(i, 1);
          continue;
        }
        const g = c2d.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r * 1.4);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, '#f7d08a');
        g.addColorStop(1, 'rgba(247, 208, 138, 0)');
        c2d.fillStyle = g;
        c2d.beginPath();
        c2d.arc(o.x, o.y, o.r * 1.4, 0, Math.PI * 2);
        c2d.fill();
      }

      // Catch bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life -= 0.04;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        c2d.beginPath();
        c2d.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        c2d.fillStyle = `rgba(247, 208, 138, ${b.life})`;
        c2d.fill();
      }
    };
    rafId = requestAnimationFrame(loop);
  };

  renderLayout();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
  };
}
