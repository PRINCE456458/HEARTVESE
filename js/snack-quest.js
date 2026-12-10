const SAVE_KEY = 'heartverse_snack_quest_v1';
const LEVEL_TOTAL = 32;
const VIEW_W = 1100;
const VIEW_H = 620;
const WORLD_W = 2520;
const PLAYER_W = 44;
const PLAYER_H = 58;

const ZONES = [
  { name: 'Cookie Corner', sky: '#59457b', far: '#8a6caa', ground: '#9b6848', top: '#edc28f', accent: '#ffb1c9' },
  { name: 'Berry Boardwalk', sky: '#4b607f', far: '#83a9b4', ground: '#936a60', top: '#eeb6a1', accent: '#ff9fbd' },
  { name: 'Honey Hills', sky: '#6f5a83', far: '#b49a77', ground: '#8e684a', top: '#f3d39c', accent: '#f9cb7b' },
  { name: 'Starlight Bakery', sky: '#46416f', far: '#8a80b4', ground: '#79628e', top: '#d5b9ef', accent: '#ffb8d3' },
];

function readProgress() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    const completed = Array.isArray(parsed.completed)
      ? [...new Set(parsed.completed.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= LEVEL_TOTAL))]
      : [];
    return {
      completed,
      unlocked: Math.max(1, Math.min(LEVEL_TOTAL, Number(parsed.unlocked) || 1)),
      treats: Math.max(0, Number(parsed.treats) || 0),
      best: parsed.best && typeof parsed.best === 'object' ? parsed.best : {},
    };
  } catch {
    return { completed: [], unlocked: 1, treats: 0, best: {} };
  }
}

function writeProgress(progress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn('Snack Quest progress could not be saved:', error);
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function zoneForLevel(level) {
  return ZONES[Math.min(ZONES.length - 1, Math.floor((level - 1) / 8))];
}

function levelName(level) {
  const names = [
    'First Little Steps', 'Cookie Hop', 'Strawberry Bridge', 'Marshmallow Trail',
    'The Sprinkle Steps', 'Honey Jar Hill', 'Berry Basket Run', 'Sweet House Door',
    'Blueberry Boardwalk', 'Bubblegum Bridge', 'Peachy Platforms', 'The Jelly Jump',
    'Lemon Drop Lane', 'Pudding Peaks', 'Cocoa Crossing', 'Berry Boardwalk Gate',
    'Honey Hill Start', 'Waffle Ridge', 'Golden Spoon Path', 'Caramel Clouds',
    'Toffee Tower', 'Pancake Pass', 'The Honeycomb Hop', 'Honey Hill Gate',
    'Mooncake Meadow', 'Comet Cookie Road', 'Star Sprinkle Steps', 'Cream Puff Climb',
    'The Sugar Ring', 'Twinkle Tart Trail', 'Dream Donut Dash', 'The Grand Snack Gate',
  ];
  return names[level - 1] || 'Little Adventure';
}

function levelData(level) {
  const zone = zoneForLevel(level);
  const platforms = [{ x: 0, y: 520, w: WORLD_W, h: 120, ground: true }];
  const snacks = [];
  const offset = level % 3;
  for (let i = 0; i < 9; i += 1) {
    const x = 285 + i * 240;
    const y = 405 - ((i + offset) % 3) * 38;
    const width = 132 + ((i + level) % 2) * 28;
    platforms.push({ x, y, w: width, h: 19 });
    snacks.push({ id: i, x: x + width / 2, y: y - 43, kind: i % 4 });
    snacks.push({ id: i + 9, x: x + width + 44, y: y - 6 - ((i + level) % 2) * 24, kind: (i + 2) % 4 });
  }
  snacks.push({ id: 18, x: 150, y: 438, kind: 0 });
  snacks.push({ id: 19, x: 2380, y: 432, kind: 2 });
  return {
    level,
    name: levelName(level),
    zone,
    platforms,
    snacks,
    goalX: WORLD_W - 105,
    required: Math.min(8, 5 + Math.floor((level - 1) / 8)),
  };
}

function mascotSvg(kind, size = 180) {
  const isFox = kind === 'pip';
  const fur = isFox ? '#e89a59' : '#fffdfb';
  const inner = isFox ? '#f3b2a2' : '#efb1c8';
  const body = isFox ? '#f5c08e' : '#f7f1f5';
  const scarf = isFox ? '#a786d3' : '#ee91b5';
  const ears = isFox
    ? '<path d="M34 66 42 10Q45 1 54 13L73 62Z" fill="' + fur + '" stroke="#553e42" stroke-width="5"/><path d="m47 49 4-26 11 26Z" fill="' + inner + '"/><path d="m107 61 19-49q7-12 13 2l-2 57Z" fill="' + fur + '" stroke="#553e42" stroke-width="5"/><path d="m119 48 12-25-1 30Z" fill="' + inner + '"/>'
    : '<path d="M47 66Q31 17 53 7Q77 1 75 61Z" fill="' + fur + '" stroke="#553e42" stroke-width="5"/><path d="M54 48Q47 16 57 16Q68 17 68 51Z" fill="' + inner + '"/><path d="M101 61Q96 8 121 7Q144 10 128 68Z" fill="' + fur + '" stroke="#553e42" stroke-width="5"/><path d="M109 49Q108 18 120 17Q132 18 123 52Z" fill="' + inner + '"/>';
  return '<svg viewBox="0 0 180 210" width="' + size + '" height="' + Math.round(size * 210 / 180) + '" aria-hidden="true">' +
    '<ellipse cx="90" cy="196" rx="57" ry="9" fill="#4b304b" opacity=".18"/>' +
    '<ellipse cx="90" cy="153" rx="45" ry="42" fill="' + body + '" stroke="#553e42" stroke-width="5"/>' +
    ears +
    '<path d="M49 88Q50 53 90 51Q131 51 132 91L126 138Q116 154 90 154Q62 154 51 137Z" fill="' + fur + '" stroke="#553e42" stroke-width="5"/>' +
    '<ellipse cx="91" cy="128" rx="28" ry="18" fill="' + body + '"/>' +
    '<path d="M49 151Q90 169 132 151L126 166Q89 184 54 166Z" fill="' + scarf + '" stroke="#553e42" stroke-width="4"/>' +
    '<ellipse cx="72" cy="105" rx="5" ry="7" fill="#332b35"/><ellipse cx="108" cy="105" rx="5" ry="7" fill="#332b35"/>' +
    '<path d="M84 117Q90 124 96 117" fill="none" stroke="#332b35" stroke-width="3" stroke-linecap="round"/>' +
    '<ellipse cx="57" cy="122" rx="9" ry="5" fill="' + inner + '" opacity=".9"/><ellipse cx="123" cy="122" rx="9" ry="5" fill="' + inner + '" opacity=".9"/>' +
    '<ellipse cx="66" cy="188" rx="15" ry="8" fill="' + fur + '" stroke="#553e42" stroke-width="4"/><ellipse cx="114" cy="188" rx="15" ry="8" fill="' + fur + '" stroke="#553e42" stroke-width="4"/>' +
    '</svg>';
}

function rounded(ctx, x, y, width, height, radius, fill, stroke, lineWidth = 1) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

function drawMascot(ctx, player, xOffset, time) {
  const isFox = player.kind === 'pip';
  const x = Math.round(player.x - xOffset);
  const y = Math.round(player.y + Math.sin(time * 0.008 + (isFox ? 0 : 1.2)) * (player.grounded ? 1.6 : 0));
  const fur = isFox ? '#e89a59' : '#fffdfb';
  const belly = isFox ? '#f5c08e' : '#f5edf2';
  const ear = isFox ? '#f2b09e' : '#efaec5';
  const scarf = isFox ? '#a786d3' : '#ee91b5';

  ctx.save();
  ctx.translate(x, y);
  if (player.facing < 0) ctx.scale(-1, 1);

  ctx.fillStyle = 'rgba(55,35,50,.20)';
  ctx.beginPath();
  ctx.ellipse(0, PLAYER_H - 1, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs animate independently so the pair feels alive even while running.
  const stride = player.grounded ? Math.sin(time * 0.02 + (isFox ? 0 : 1)) * Math.min(4, Math.abs(player.vx) / 45) : 0;
  ctx.fillStyle = fur;
  rounded(ctx, -15, 43 + stride, 13, 14, 6, fur, '#563d42', 2);
  rounded(ctx, 3, 43 - stride, 13, 14, 6, fur, '#563d42', 2);

  // Main body and tummy.
  rounded(ctx, -18, 24, 36, 31, 13, belly, '#563d42', 2.5);
  ctx.beginPath();
  ctx.ellipse(0, 37, 11, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = isFox ? '#ffdfbd' : '#fff';
  ctx.fill();

  // Ears and head.
  if (isFox) {
    ctx.beginPath();
    ctx.moveTo(-16, 11); ctx.lineTo(-13, -9); ctx.lineTo(-2, 8);
    ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = '#563d42'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 8); ctx.lineTo(16, -9); ctx.lineTo(18, 12);
    ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
    ctx.fillStyle = ear; ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(-11, -2); ctx.lineTo(-6, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 7); ctx.lineTo(14, -2); ctx.lineTo(14, 8); ctx.fill();
  } else {
    ctx.save();
    ctx.rotate(-0.12);
    rounded(ctx, -15, -15, 11, 28, 7, fur, '#563d42', 2.2);
    ctx.restore();
    ctx.save();
    ctx.translate(10, -2);
    ctx.rotate(0.12);
    rounded(ctx, 0, -16, 11, 29, 7, fur, '#563d42', 2.2);
    ctx.restore();
    rounded(ctx, -12, -11, 4, 16, 3, ear);
    rounded(ctx, 13, -12, 4, 16, 3, ear);
  }
  ctx.beginPath();
  ctx.ellipse(0, 10, 22, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = '#563d42'; ctx.lineWidth = 2.5; ctx.stroke();

  // Face.
  ctx.fillStyle = '#302a35';
  ctx.beginPath(); ctx.ellipse(-8, 9, 2.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, 9, 2.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 16, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#302a35'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(-3, 20); ctx.moveTo(0, 18); ctx.lineTo(3, 20); ctx.stroke();
  ctx.fillStyle = ear; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.ellipse(-16, 17, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(16, 17, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  // Scarf at the neck.
  ctx.fillStyle = scarf;
  ctx.beginPath(); ctx.moveTo(-17, 26); ctx.quadraticCurveTo(0, 34, 17, 26); ctx.lineTo(13, 33); ctx.quadraticCurveTo(0, 40, -13, 33); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, 32); ctx.lineTo(15, 47); ctx.lineTo(5, 43); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function makeSnackPath(index) {
  return ['cookie', 'berry', 'cupcake', 'star'][index % 4];
}

function makeMapCoords() {
  const positions = [];
  for (let row = 0; row < 8; row += 1) {
    const cols = row % 2 === 0 ? [13, 37, 63, 87] : [87, 63, 37, 13];
    cols.forEach((x) => positions.push({ x, y: 6 + row * 12.1 }));
  }
  return positions;
}

export function mountSnackQuest(container, ctx = {}) {
  const { onExit = () => {}, showToast = () => {} } = ctx;
  let progress = readProgress();
  let view = 'menu';
  let activeLevel = 1;
  let game = null;
  let frameId = 0;
  let resizeObserver = null;
  let cleaned = false;
  let animationTime = 0;
  const listeners = [];
  const held = new Set();
  const mapPositions = makeMapCoords();

  const listen = (target, event, callback, options) => {
    if (!target) return;
    target.addEventListener(event, callback, options);
    listeners.push(() => target.removeEventListener(event, callback, options));
  };

  const stopGame = () => {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    if (game?.keyDown) window.removeEventListener('keydown', game.keyDown);
    if (game?.keyUp) window.removeEventListener('keyup', game.keyUp);
    if (game?.blur) window.removeEventListener('blur', game.blur);
    if (game?.observer) game.observer.disconnect();
    if (game?.cleanupButtons) game.cleanupButtons.forEach((fn) => fn());
    game = null;
    held.clear();
  };

  const showMenu = () => {
    stopGame();
    view = 'menu';
    const done = progress.completed.length;
    container.innerHTML =
      '<div class="sq-screen sq-menu">' +
        '<div class="sq-sky-dots" aria-hidden="true"></div>' +
        '<header class="sq-menu-top"><span class="sq-mini-pill">✦ HEARTVERSE ORIGINAL</span><button class="sq-round-btn" data-action="back-home" type="button" aria-label="Back to Playhouse">⌂</button></header>' +
        '<div class="sq-garlands" aria-hidden="true"><i>✦</i><i>●</i><i>✦</i><i>●</i><i>✦</i><i>●</i><i>✦</i><i>●</i><i>✦</i></div>' +
        '<div class="sq-title-wrap"><span class="sq-title-kicker">TWO LITTLE FRIENDS · ONE BIG ADVENTURE</span><h1>Pip <em>&amp;</em> Mochi</h1><p class="sq-subtitle">SNACK QUEST</p><span class="sq-level-tag">32 LITTLE LEVELS</span></div>' +
        '<div class="sq-menu-actions">' +
          '<button class="sq-btn sq-btn-primary" data-action="play" type="button"><span>▶</span> Play</button>' +
          '<button class="sq-btn" data-action="online" type="button"><span>♡</span> Play online <small>BETA</small></button>' +
          '<button class="sq-btn" data-action="how" type="button"><span>?</span> How to play</button>' +
        '</div>' +
        '<div class="sq-main-stage" aria-label="Pip and Mochi mascots">' +
          '<div class="sq-decoration sq-window">☾<span>✦</span></div><div class="sq-decoration sq-balloon">♡</div>' +
          '<div class="sq-mascot-card sq-pip-card">' + mascotSvg('pip', 198) + '<b>PIP</b></div>' +
          '<div class="sq-mascot-card sq-mochi-card">' + mascotSvg('mochi', 198) + '<b>MOCHI</b></div>' +
          '<div class="sq-floor"><span>🍪</span><span>🍓</span><span>🧁</span><span>⭐</span><span>🍩</span></div>' +
        '</div>' +
        '<div class="sq-menu-footer"><span>WASD · PIP</span><span>ARROW KEYS · MOCHI</span><span>' + done + ' / ' + LEVEL_TOTAL + ' LEVELS COMPLETE</span></div>' +
      '</div>';
  };

  const showHowToPlay = () => {
    stopGame();
    view = 'how';
    container.innerHTML =
      '<div class="sq-screen sq-panel-screen">' +
        '<header class="sq-panel-top"><button class="sq-btn sq-btn-small" data-action="menu" type="button">← Back</button><span class="sq-mini-pill">HOW TO PLAY</span></header>' +
        '<section class="sq-paper sq-how-card"><span class="sq-title-kicker">TEAMWORK MAKES THE DREAM WORK</span><h2>Two friends, one goal.</h2>' +
          '<div class="sq-how-players"><div class="sq-how-player">' + mascotSvg('pip', 98) + '<strong>Pip</strong><p><kbd>A</kbd> <kbd>D</kbd> move · <kbd>W</kbd> jump</p></div>' +
          '<div class="sq-how-player">' + mascotSvg('mochi', 98) + '<strong>Mochi</strong><p><kbd>←</kbd> <kbd>→</kbd> move · <kbd>↑</kbd> jump</p></div></div>' +
          '<ol><li>Move both friends across the platforms.</li><li>Collect at least 6 tasty treats in each level.</li><li>Bring both friends to the glowing exit gate.</li><li>Complete a level to unlock the next one.</li></ol>' +
          '<button class="sq-btn sq-btn-primary" data-action="play" type="button">Let’s play →</button></section></div>';
  };

  const showOnline = () => {
    stopGame();
    view = 'online';
    container.innerHTML =
      '<div class="sq-screen sq-online-screen">' +
        '<header class="sq-menu-top"><button class="sq-round-btn" data-action="menu" type="button" aria-label="Back to title">←</button><span class="sq-mini-pill">BETA · ONLINE MODE</span></header>' +
        '<div class="sq-online-hearts">♡　♡　♡　♡　♡</div>' +
        '<section class="sq-online-card"><span class="sq-title-kicker">PLAY TOGETHER, FROM ANYWHERE</span><h1>Play online</h1><p>Invite a friend to join your snack adventure.</p>' +
          '<div class="sq-online-actions"><button class="sq-btn" data-action="online-info" type="button">⚡ Quick match</button><button class="sq-btn" data-action="online-info" type="button">Create room</button><button class="sq-btn" data-action="online-info" type="button">Join with code</button><button class="sq-btn sq-btn-pink" data-action="menu" type="button">← Back</button></div>' +
          '<div class="sq-online-note" role="status">Online rooms need a multiplayer server. Local two-player mode is ready now.</div>' +
        '</section><div class="sq-online-friends"><div>' + mascotSvg('pip', 160) + '</div><div>' + mascotSvg('mochi', 160) + '</div></div>' +
      '</div>';
  };

  const showMap = (selected = 1) => {
    stopGame();
    view = 'map';
    const unlocked = Math.max(progress.unlocked, 1);
    const route = mapPositions.map((pos, index) => (index ? 'L ' + pos.x + ' ' + pos.y : 'M ' + pos.x + ' ' + pos.y)).join(' ');
    const nodes = mapPositions.map((pos, index) => {
      const level = index + 1;
      const done = progress.completed.includes(level);
      const open = level <= unlocked;
      const active = level === selected;
      const marker = done ? '✓' : open ? String(level) : '🔒';
      const cls = 'sq-map-node' + (done ? ' is-done' : '') + (open ? ' is-open' : ' is-locked') + (active ? ' is-selected' : '');
      return '<button type="button" class="' + cls + '" data-level="' + level + '" style="left:' + pos.x + '%;top:' + pos.y + '%" ' +
        (open ? 'aria-label="Level ' + level + ': ' + escapeHtml(levelName(level)) + '"' : 'aria-label="Level ' + level + ' locked"') + '>' +
        '<span>' + marker + '</span><small>' + String(level).padStart(2, '0') + '</small></button>';
    }).join('');
    const percent = Math.round((progress.completed.length / LEVEL_TOTAL) * 100);
    const zone = zoneForLevel(selected);
    container.innerHTML =
      '<div class="sq-screen sq-map-screen">' +
        '<header class="sq-map-header"><button class="sq-btn sq-btn-small" data-action="menu" type="button">← Back</button>' +
          '<div class="sq-map-name"><small>WORLD 01 · ' + escapeHtml(zone.name.toUpperCase()) + '</small><h1>Snack Trail</h1></div>' +
          '<div class="sq-map-stats"><span>Done <b>' + progress.completed.length + '/' + LEVEL_TOTAL + '</b></span><span>🍪 <b>' + progress.treats + '</b></span></div>' +
        '</header>' +
        '<div class="sq-map-scroll"><div class="sq-map-board"><div class="sq-map-texture"></div>' +
          '<div class="sq-map-label sq-label-one">🍓 Berry picnic</div><div class="sq-map-label sq-label-two">🧁 Cupcake stop</div><div class="sq-map-label sq-label-three">🍯 Honey hills</div>' +
          '<svg class="sq-map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M' + mapPositions.map((p) => p.x + ' ' + p.y).join(' L ') + '" fill="none" stroke="#4d302c" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 6 Q2 12 13 18 M87 30 Q98 36 87 42 M13 54 Q2 60 13 66" fill="none" stroke="#4d302c" stroke-width=".8" stroke-linecap="round"/></svg>' +
          nodes + '<div class="sq-map-start-badge">Pip &amp; Mochi<br/><strong>START HERE</strong></div></div></div>' +
        '<footer class="sq-map-footer"><div><small>YOUR ADVENTURE</small><strong>' + percent + '% complete</strong><div class="sq-progress"><span style="width:' + percent + '%"></span></div></div>' +
          '<div class="sq-selected-level"><span>LEVEL ' + String(selected).padStart(2, '0') + '</span><strong>' + escapeHtml(levelName(selected)) + '</strong>' +
            '<button class="sq-btn sq-btn-primary" data-action="start-level" data-selected="' + selected + '" type="button" ' + (selected <= unlocked ? '' : 'disabled') + '>Play →</button></div></footer>' +
      '</div>';
  };

  const showGame = (level) => {
    if (level > progress.unlocked) {
      showToast('Complete the previous level to unlock this one.');
      return;
    }
    stopGame();
    view = 'game';
    activeLevel = level;
    const data = levelData(level);
    container.innerHTML =
      '<div class="sq-screen sq-game-screen">' +
        '<header class="sq-game-hud"><button class="sq-game-back" data-action="map" type="button">Ⅱ Map</button>' +
          '<div class="sq-game-level"><small>' + escapeHtml(data.zone.name.toUpperCase()) + '</small><strong>' + escapeHtml(data.name) + '</strong></div>' +
          '<div class="sq-game-count"><span>🍪 <b id="sq-treat-count">0</b>/' + data.snacks.length + '</span><span>⭐ <b id="sq-star-count">0</b></span></div></header>' +
        '<div class="sq-canvas-wrap"><canvas id="sq-game-canvas" aria-label="Pip and Mochi two player platform game"></canvas>' +
          '<div class="sq-game-objective" id="sq-objective">Collect ' + data.required + ' treats and bring both friends to the exit!</div>' +
          '<div class="sq-mobile-controls">' +
            '<div class="sq-pad sq-pad-pip"><small>PIP · WASD</small><button data-pad="pip-left">◀</button><button data-pad="pip-right">▶</button><button data-pad="pip-jump">↑</button></div>' +
            '<div class="sq-pad sq-pad-mochi"><small>MOCHI · ARROWS</small><button data-pad="mochi-left">◀</button><button data-pad="mochi-right">▶</button><button data-pad="mochi-jump">↑</button></div>' +
          '</div>' +
        '</div><div class="sq-game-controls"><span>PIP: A / D move · W jump</span><span>MOCHI: ← / → move · ↑ jump</span><span>Both reach the glowing door together!</span></div>' +
      '</div>';
    startGameLoop(data);
  };

  const finishLevel = (data, collected) => {
    if (!game || game.finished) return;
    game.finished = true;
    progress.treats += collected;
    if (!progress.completed.includes(data.level)) progress.completed.push(data.level);
    progress.unlocked = Math.min(LEVEL_TOTAL, Math.max(progress.unlocked, data.level + 1));
    const best = Number(progress.best[data.level] || 0);
    progress.best[data.level] = Math.max(best, collected);
    writeProgress(progress);
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    const next = Math.min(LEVEL_TOTAL, data.level + 1);
    const completedAll = progress.completed.length === LEVEL_TOTAL;
    const overlay = document.createElement('div');
    overlay.className = 'sq-result-overlay';
    overlay.innerHTML =
      '<div class="sq-result-card"><span class="sq-result-stars">✦　★　✦</span><small>LEVEL ' + String(data.level).padStart(2, '0') + ' COMPLETE</small>' +
        '<h2>' + (completedAll ? 'Snack Quest Champion!' : 'Teamwork tastes sweet!') + '</h2><p>You collected ' + collected + ' treats and brought both friends home.</p>' +
        '<div class="sq-result-actions"><button class="sq-btn" data-action="map" type="button">Level map</button>' +
        (completedAll ? '' : '<button class="sq-btn sq-btn-primary" data-action="next-level" data-next="' + next + '" type="button">Next level →</button>') + '</div></div>';
    container.querySelector('.sq-canvas-wrap')?.appendChild(overlay);
  };

  const startGameLoop = (data) => {
    const canvas = container.querySelector('#sq-game-canvas');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      showToast('This browser could not start the game canvas.');
      showMap(data.level);
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, rect.width || window.innerWidth);
      const height = Math.max(260, rect.height || window.innerHeight - 160);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      scale = Math.min(width / VIEW_W, height / VIEW_H);
      offsetX = (width - VIEW_W * scale) / 2;
      offsetY = (height - VIEW_H * scale) / 2;
    };
    fit();

    const players = [
      { kind: 'pip', x: 74, y: 520 - PLAYER_H, vx: 0, vy: 0, grounded: true, facing: 1 },
      { kind: 'mochi', x: 132, y: 520 - PLAYER_H, vx: 0, vy: 0, grounded: true, facing: 1 },
    ];
    const collected = new Set();
    const stars = data.snacks.map((snack) => ({ ...snack, collected: false }));
    const goal = data.goalX;
    const localKeys = new Set();
    const mobileKeys = new Set();
    const gameState = {
      finished: false,
      players,
      keyDown: null,
      keyUp: null,
      blur: null,
      observer: null,
      cleanupButtons: [],
      localKeys,
      mobileKeys,
      cameraX: 0,
      elapsed: 0,
    };
    game = gameState;
    const pipMap = { a: 'left', d: 'right', w: 'jump' };
    const mochiMap = { arrowleft: 'left', arrowright: 'right', arrowup: 'jump' };
    const press = (key) => { localKeys.add(key); };
    const release = (key) => { localKeys.delete(key); };
    gameState.keyDown = (event) => {
      const key = event.key.toLowerCase();
      if (['a', 'd', 'w', 'arrowleft', 'arrowright', 'arrowup'].includes(key)) event.preventDefault();
      if (key === 'escape') { showMap(data.level); return; }
      press(key);
    };
    gameState.keyUp = (event) => release(event.key.toLowerCase());
    gameState.blur = () => localKeys.clear();
    window.addEventListener('keydown', gameState.keyDown);
    window.addEventListener('keyup', gameState.keyUp);
    window.addEventListener('blur', gameState.blur);
    if (typeof ResizeObserver !== 'undefined') {
      gameState.observer = new ResizeObserver(fit);
      gameState.observer.observe(canvas);
    }
    const updateCounter = () => {
      const count = stars.filter((snack) => snack.collected).length;
      const countEl = container.querySelector('#sq-treat-count');
      const starEl = container.querySelector('#sq-star-count');
      if (countEl) countEl.textContent = String(count);
      if (starEl) starEl.textContent = String(Math.floor(count / 4));
      return count;
    };

    const buttonKey = (kind, action) => kind === 'pip'
      ? (action === 'left' ? 'a' : action === 'right' ? 'd' : 'w')
      : (action === 'left' ? 'arrowleft' : action === 'right' ? 'arrowright' : 'arrowup');
    container.querySelectorAll('[data-pad]').forEach((button) => {
      const [kind, action] = button.dataset.pad.split('-');
      const key = buttonKey(kind, action);
      const down = (event) => { event.preventDefault(); mobileKeys.add(key); button.classList.add('is-pressed'); };
      const up = (event) => { event.preventDefault(); mobileKeys.delete(key); button.classList.remove('is-pressed'); };
      button.addEventListener('pointerdown', down);
      button.addEventListener('pointerup', up);
      button.addEventListener('pointercancel', up);
      button.addEventListener('lostpointercapture', up);
      gameState.cleanupButtons.push(() => {
        button.removeEventListener('pointerdown', down);
        button.removeEventListener('pointerup', up);
        button.removeEventListener('pointercancel', up);
        button.removeEventListener('lostpointercapture', up);
      });
    });

    const drawBackground = (cameraX, time) => {
      const zone = data.zone;
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, zone.sky);
      sky.addColorStop(0.72, '#f5b9d4');
      sky.addColorStop(1, '#f8d6bb');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Soft vertical candy stripes and layered hills.
      ctx.globalAlpha = 0.12;
      for (let x = -40; x < VIEW_W + 80; x += 78) {
        ctx.fillStyle = x % 156 ? '#fff' : '#34264f';
        ctx.fillRect(x, 0, 36, VIEW_H);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(-cameraX * 0.22, 0);
      for (let i = -1; i < 8; i += 1) {
        const x = i * 390;
        ctx.fillStyle = zone.far;
        ctx.beginPath();
        ctx.ellipse(x + 120, 450, 260, 150, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.beginPath(); ctx.ellipse(x + 80, 390, 42, 15, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(-cameraX * 0.45, 0);
      for (let i = 0; i < 30; i += 1) {
        const x = (i * 191) % (WORLD_W + 120);
        const y = 65 + ((i * 73) % 260);
        const twinkle = 0.45 + Math.sin(time * 0.003 + i) * 0.25;
        ctx.fillStyle = 'rgba(255,255,255,' + twinkle + ')';
        ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };

    const drawTerrain = (cameraX) => {
      ctx.save();
      ctx.translate(-cameraX, 0);
      const groundY = 520;
      ctx.fillStyle = data.zone.ground;
      ctx.fillRect(0, groundY, WORLD_W, VIEW_H - groundY);
      ctx.fillStyle = data.zone.top;
      ctx.fillRect(0, groundY, WORLD_W, 15);
      ctx.fillStyle = 'rgba(255,255,255,.46)';
      for (let x = 0; x < WORLD_W; x += 62) {
        rounded(ctx, x + 4, groundY + 5, 28, 3, 2, 'rgba(255,255,255,.36)');
      }
      for (let i = 0; i < 130; i += 1) {
        const x = (i * 97) % WORLD_W;
        const y = 545 + ((i * 41) % 68);
        ctx.fillStyle = i % 3 ? 'rgba(57,39,40,.18)' : 'rgba(255,236,210,.2)';
        ctx.beginPath(); ctx.ellipse(x, y, 3 + (i % 3), 2, 0, 0, Math.PI * 2); ctx.fill();
      }
      data.platforms.slice(1).forEach((platform, index) => {
        rounded(ctx, platform.x, platform.y, platform.w, platform.h + 6, 8, '#684638', '#49343b', 3);
        rounded(ctx, platform.x + 2, platform.y, platform.w - 4, 9, 5, data.zone.top);
        for (let i = 0; i < 4; i += 1) {
          ctx.fillStyle = 'rgba(69,46,47,.2)';
          ctx.beginPath(); ctx.arc(platform.x + 15 + i * 28, platform.y + 15, 2 + (i % 2), 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.restore();
    };

    const drawSnacks = (cameraX, time) => {
      ctx.save();
      ctx.translate(-cameraX, 0);
      stars.forEach((snack) => {
        if (snack.collected) return;
        const bob = Math.sin(time * 0.004 + snack.id) * 4;
        const x = snack.x;
        const y = snack.y + bob;
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = 'rgba(255,236,170,.8)';
        ctx.shadowBlur = 15;
        if (makeSnackPath(snack.kind) === 'cookie') {
          ctx.fillStyle = '#edbd75'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#8b553e';
          [[-5,-4],[5,-5],[3,5],[-5,5]].forEach(([dx,dy]) => { ctx.beginPath(); ctx.arc(dx,dy,2,0,Math.PI*2); ctx.fill(); });
        } else if (makeSnackPath(snack.kind) === 'berry') {
          ctx.fillStyle = '#ed7699'; ctx.beginPath(); ctx.arc(-3,-2,9,0,Math.PI*2); ctx.arc(5,1,8,0,Math.PI*2); ctx.fill();
          ctx.fillStyle = '#70ac79'; ctx.beginPath(); ctx.ellipse(0,-11,6,3,-.3,0,Math.PI*2); ctx.fill();
        } else if (makeSnackPath(snack.kind) === 'cupcake') {
          ctx.fillStyle = '#e9a2bb'; ctx.beginPath(); ctx.moveTo(-10,2); ctx.lineTo(10,2); ctx.lineTo(7,12); ctx.lineTo(-7,12); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff0de'; ctx.beginPath(); ctx.arc(0,-3,11,Math.PI,0); ctx.fill();
          ctx.fillStyle = '#e5ad69'; ctx.beginPath(); ctx.arc(0,-14,3,0,Math.PI*2); ctx.fill();
        } else {
          ctx.fillStyle = '#ffe077'; ctx.beginPath();
          for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5;const r=i%2?6:13;const px=Math.cos(a)*r;const py=Math.sin(a)*r;i===0?ctx.moveTo(px,py):ctx.lineTo(px,py);}
          ctx.closePath();ctx.fill();
        }
        ctx.restore();
      });
      ctx.restore();
    };

    const drawGoal = (cameraX, time) => {
      ctx.save();
      ctx.translate(-cameraX, 0);
      const pulse = 1 + Math.sin(time * 0.004) * 0.06;
      ctx.save();
      ctx.translate(goal, 465);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#ffe69a';
      ctx.shadowBlur = 25;
      ctx.strokeStyle = '#ffe7a2';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.ellipse(0, 0, 39, 57, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,244,200,.28)';
      ctx.beginPath(); ctx.ellipse(0, 0, 29, 48, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      rounded(ctx, goal - 56, 386, 112, 28, 13, '#fff6dc', '#76523e', 3);
      ctx.fillStyle = '#714e3b'; ctx.font = '900 13px Arial'; ctx.textAlign = 'center'; ctx.fillText('HOME GATE', goal, 405);
      ctx.restore();
    };

    const updatePlayer = (player, direction, jump, dt) => {
      const speed = 260;
      player.vx = direction * speed;
      if (direction) player.facing = Math.sign(direction);
      if (jump && player.grounded) {
        player.vy = -690;
        player.grounded = false;
      }
      const oldBottom = player.y + PLAYER_H;
      player.x = Math.max(0, Math.min(WORLD_W - PLAYER_W, player.x + player.vx * dt));
      player.vy = Math.min(950, player.vy + 1780 * dt);
      player.y += player.vy * dt;
      player.grounded = false;

      if (player.vy >= 0) {
        for (const platform of data.platforms) {
          const newBottom = player.y + PLAYER_H;
          const overlaps = player.x + PLAYER_W - 7 > platform.x && player.x + 7 < platform.x + platform.w;
          if (overlaps && oldBottom <= platform.y + 9 && newBottom >= platform.y && newBottom - platform.y < 28) {
            player.y = platform.y - PLAYER_H;
            player.vy = 0;
            player.grounded = true;
          }
        }
      }
      if (player.y > VIEW_H + 150) {
        player.x = Math.max(40, player.x - 100);
        player.y = 520 - PLAYER_H;
        player.vy = 0;
        player.grounded = true;
      }
    };

    const renderFrame = (time) => {
      if (cleaned || game !== gameState || gameState.finished) return;
      frameId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min(0.035, Math.max(0.001, (time - (gameState.lastTime || time)) / 1000));
      gameState.lastTime = time;
      gameState.elapsed += dt;
      animationTime = time;

      const input = (key) => localKeys.has(key) || mobileKeys.has(key);
      const pipDirection = (input('a') ? -1 : 0) + (input('d') ? 1 : 0);
      const mochiDirection = (input('arrowleft') ? -1 : 0) + (input('arrowright') ? 1 : 0);
      updatePlayer(players[0], pipDirection, input('w'), dt);
      updatePlayer(players[1], mochiDirection, input('arrowup'), dt);

      stars.forEach((snack) => {
        if (snack.collected) return;
        for (const player of players) {
          const dx = player.x + PLAYER_W / 2 - snack.x;
          const dy = player.y + PLAYER_H / 2 - snack.y;
          if (Math.hypot(dx, dy) < 34) {
            snack.collected = true;
            collected.add(snack.id);
            break;
          }
        }
      });
      const count = updateCounter();
      const bothAtGate = players.every((player) => player.x + PLAYER_W > goal - 40);
      if (bothAtGate && count >= data.required) {
        finishLevel(data, count);
        return;
      }
      if (bothAtGate && count < data.required && Math.floor(gameState.elapsed * 2) % 3 === 0) {
        const objective = container.querySelector('#sq-objective');
        if (objective) objective.textContent = 'Need ' + (data.required - count) + ' more treats before the gate opens!';
      }

      gameState.cameraX = Math.max(0, Math.min(WORLD_W - VIEW_W, ((players[0].x + players[1].x) / 2) - VIEW_W * 0.42));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
      drawBackground(gameState.cameraX, time);
      drawTerrain(gameState.cameraX);
      drawGoal(gameState.cameraX, time);
      drawSnacks(gameState.cameraX, time);
      ctx.save();
      ctx.translate(-gameState.cameraX, 0);
      players.forEach((player) => drawMascot(ctx, player, 0, time));
      ctx.restore();
    };
    gameState.lastTime = 0;
    frameId = window.requestAnimationFrame(renderFrame);
  };

  const handleRootClick = (event) => {
    const button = event.target.closest('button');
    if (!button || !container.contains(button)) return;
    if (button.dataset.action === 'back-home') {
      stopGame(); onExit();
    } else if (button.dataset.action === 'play') {
      showMap(progress.unlocked);
    } else if (button.dataset.action === 'menu') {
      showMenu();
    } else if (button.dataset.action === 'how') {
      showHowToPlay();
    } else if (button.dataset.action === 'online') {
      showOnline();
    } else if (button.dataset.action === 'online-info') {
      showToast('Online multiplayer server is not connected yet. Local co-op is ready.');
    } else if (button.dataset.action === 'start-level') {
      showGame(Number(button.dataset.selected) || 1);
    } else if (button.dataset.action === 'next-level') {
      showGame(Number(button.dataset.next) || 1);
    } else if (button.dataset.action === 'map') {
      showMap(activeLevel);
    }
    if (button.dataset.level) {
      const level = Number(button.dataset.level);
      if (level <= progress.unlocked) {
        showMap(level);
        container.querySelector('[data-action="start-level"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        showToast('That level is locked. Finish the level before it first.');
      }
    }
  };

  listen(container, 'click', handleRootClick);
  showMenu();

  return () => {
    if (cleaned) return;
    cleaned = true;
    stopGame();
    listeners.forEach((remove) => remove());
    container.innerHTML = '';
  };
}
