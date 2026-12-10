const STORE_KEY = 'heartverse_cozy_arcade_v1';

const GAMES = [
  { id: 'memory', title: 'Memory Match', description: 'Find the matching pairs.', icon: '🧠', tag: 'Think' },
  { id: 'star-tap', title: 'Star Tap Rush', description: 'Tap as many stars as you can.', icon: '⭐', tag: 'Quick' },
  { id: 'snack-catch', title: 'Snack Catch', description: 'Catch falling treats in your basket.', icon: '🍓', tag: 'Catch' },
  { id: 'pattern', title: 'Color Beat', description: 'Repeat the glowing color pattern.', icon: '🎨', tag: 'Focus' },
  { id: 'bowling', title: 'Mini Bowling', description: 'Aim your roll and knock down pins.', icon: '🎳', tag: 'Skill' },
  { id: 'bubble-pop', title: 'Bubble Pop', description: 'Pop the floating bubbles before time runs out.', icon: '🫧', tag: 'Quick' },
  { id: 'racer', title: 'Tiny Racer', description: 'Switch lanes and dodge the soft blocks.', icon: '🏁', tag: 'Dodge' },
  { id: 'slide', title: 'Little Tile Puzzle', description: 'Slide the tiles back into order.', icon: '🧩', tag: 'Puzzle' },
  { id: 'match-meter', title: 'Duo Match Meter', description: 'Take turns choosing and see how many answers match.', icon: '💞', tag: '2 Player' },
  { id: 'who-knows', title: 'Who Knows Who?', description: 'Guess the other player’s favourite picks.', icon: '🤔', tag: '2 Player' },
  { id: 'emoji-duel', title: 'Emoji Decode Duel', description: 'Take turns solving fun emoji clues.', icon: '🔎', tag: '2 Player' },
  { id: 'tic-tac-toe', title: 'Tic-Tac-Toe Duo', description: 'A classic local two-player face-off.', icon: '⭕', tag: '2 Player' },
  { id: 'beach-volley', title: 'Beach Ball Rally', description: 'Take turns keeping the beach ball in play.', icon: '🏐', tag: '2 Player' },
];

const SYMBOLS = ['🍓', '🍋', '🍇', '🍉', '🍪', '🍩', '🧁', '🍒'];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function shuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function readArcadeSave() {
  const defaults = {
    coins: 0,
    played: 0,
    best: {},
    home: { sofa: 'Cloud Sofa', lamp: 'Star Lamp', plant: 'Moonflower', wall: 'Lavender Sky' },
    ownedOutfits: ['cozy'],
    outfit: 'cozy',
    bakedCakes: 0,
    gardenClaimDate: '',
  };
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return {
      ...defaults,
      ...parsed,
      best: parsed.best && typeof parsed.best === 'object' ? parsed.best : {},
      home: { ...defaults.home, ...(parsed.home || {}) },
      ownedOutfits: Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length
        ? parsed.ownedOutfits
        : defaults.ownedOutfits,
      outfit: typeof parsed.outfit === 'string' ? parsed.outfit : defaults.outfit,
      bakedCakes: Math.max(0, Number(parsed.bakedCakes) || 0),
      gardenClaimDate: typeof parsed.gardenClaimDate === 'string' ? parsed.gardenClaimDate : '',
    };
  } catch {
    return defaults;
  }
}

function writeArcadeSave(save) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(save));
  } catch (error) {
    console.warn('Cozy Arcade progress could not be saved:', error);
  }
}

export function addCozyTownCoins(amount = 0) {
  const save = readArcadeSave();
  const bonus = Math.max(0, Math.floor(Number(amount) || 0));
  save.coins = Math.max(0, Number(save.coins) || 0) + bonus;
  writeArcadeSave(save);
  return save.coins;
}

export function mountDuoArcade(container, ctx = {}) {
  const { player, onExitToHeartverse, onExplore3DTown, onOpenSnackQuest, initialLocation } = ctx;
  let save = readArcadeSave();
  let activeGame = null;
  let gameFinished = false;
  let timers = [];
  let listeners = [];
  let rafId = 0;
  let disposed = false;
  let lastNotice = '';
  let bakeryOrder = { base: '', frosting: '', topping: '' };
  let gardenStars = [];
  let gardenFound = 0;
  let beachRound = 0;
  let beachScores = { 1: 0, 2: 0 };
  let beachNames = { 1: 'Player 1', 2: 'Player 2' };

  const stopGame = () => {
    timers.forEach(({ id, kind }) => {
      if (kind === 'interval') window.clearInterval(id);
      else window.clearTimeout(id);
    });
    timers = [];
    listeners.forEach((remove) => remove());
    listeners = [];
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    activeGame = null;
    gameFinished = false;
  };

  const later = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers = timers.filter((item) => item.id !== id);
      if (!disposed) fn();
    }, ms);
    timers.push({ id, kind: 'timeout' });
    return id;
  };

  const every = (fn, ms) => {
    const id = window.setInterval(() => {
      if (!disposed) fn();
    }, ms);
    timers.push({ id, kind: 'interval' });
    return id;
  };

  const onGame = (target, eventName, handler, options) => {
    if (!target) return;
    target.addEventListener(eventName, handler, options);
    listeners.push(() => target.removeEventListener(eventName, handler, options));
  };

  const mascotName = escapeHtml(player?.nickname || player?.name || 'Player');
  const playerColor = escapeHtml(player?.favColor || '#f3a6bd');

  const OUTFITS = [
    { id: 'cozy', name: 'Cozy Knit', icon: '🧣', price: 0 },
    { id: 'garden', name: 'Garden Day', icon: '🌼', price: 12 },
    { id: 'starlight', name: 'Starlight Suit', icon: '✨', price: 18 },
    { id: 'beach', name: 'Beach Buddy', icon: '🕶️', price: 15 },
    { id: 'party', name: 'Party Pop', icon: '🎉', price: 22 },
  ];

  const TOWN_PLACES = [
    { id: 'arcade', icon: '🎮', title: 'Game Hall', desc: '12+ mini-games and duo challenges', tone: 'pink' },
    { id: 'bakery', icon: '🧁', title: 'Sweet Bakery', desc: 'Make a cake with your favourite toppings', tone: 'peach' },
    { id: 'beach', icon: '🏖️', title: 'Sunny Beach', desc: 'Play a two-player beach-ball rally', tone: 'blue' },
    { id: 'boutique', icon: '👒', title: 'Style Boutique', desc: 'Try outfits for Pip and Mochi', tone: 'lilac' },
    { id: 'home', icon: '🏡', title: 'Cozy Home', desc: 'Decorate your little shared room', tone: 'mint' },
    { id: 'garden', icon: '🌷', title: 'Star Garden', desc: 'Find the hidden garden stars', tone: 'gold' },
    { id: 'snack-quest', icon: '🍪', title: 'Snack Quest', desc: 'A two-player platform adventure with 32 levels', tone: 'peach' },
  ];

  const renderTown = (notice = '') => {
    if (disposed) return;
    const places = TOWN_PLACES.map((place, index) =>
      '<button type="button" class="duo-town-place place-' + place.tone + '" data-location="' + place.id + '" style="--place-index:' + index + '">' +
        '<span class="duo-town-place-icon">' + place.icon + '</span>' +
        '<span class="duo-town-place-copy"><strong>' + place.title + '</strong><small>' + place.desc + '</small></span>' +
        '<span class="duo-town-enter">Visit ↗</span>' +
      '</button>'
    ).join('');

    container.innerHTML =
      '<div class="duo-arcade duo-town-view">' +
        '<header class="duo-topbar">' +
          '<button class="duo-back-btn" type="button" data-action="exit">← Back to Heartverse</button>' +
          '<div class="duo-town-header-actions"><button class="duo-explore-3d-btn" type="button" data-action="explore-3d">✦ Explore 3D Town</button><span class="duo-save-pill">🪙 ' + save.coins + ' town coins</span></div>' +
        '</header>' +
        '<section class="duo-town-hero">' +
          '<div class="duo-town-welcome">' +
            '<span class="duo-kicker">WELCOME TO YOUR LITTLE WORLD</span>' +
            '<h1>Pip &amp; Mochi <em>Cozy Town</em></h1>' +
            '<p>Hi ' + mascotName + '! Wander around, visit your favourite places and make lovely little memories.</p>' +
            '<div class="duo-town-stats">' +
              '<span>🪙 <b>' + save.coins + '</b> coins</span>' +
              '<span>🎮 <b>' + save.played + '</b> games played</span>' +
              '<span>🧁 <b>' + save.bakedCakes + '</b> cakes made</span>' +
            '</div>' +
          '</div>' +
          '<div class="duo-town-mascots">' +
            '<div class="duo-town-cloud cloud-a"></div><div class="duo-town-cloud cloud-b"></div>' +
            '<div class="duo-town-mascot pip-town"><span>🦊</span><small>PIP</small></div>' +
            '<div class="duo-town-mascot mochi-town"><span>🐰</span><small>MOCHI</small></div>' +
            '<div class="duo-town-speech">Where shall we go?</div>' +
          '</div>' +
        '</section>' +
        (notice ? '<div class="duo-notice" role="status">' + escapeHtml(notice) + '</div>' : '') +
        '<section class="duo-town-map-section">' +
          '<div class="duo-section-head"><div><span class="duo-kicker">EXPLORE THE NEIGHBOURHOOD</span><h2>Choose a place to visit</h2></div><span class="duo-count">7 places to explore</span></div>' +
          '<div class="duo-town-map"><div class="duo-town-path path-one"></div><div class="duo-town-path path-two"></div>' +
            '<div class="duo-town-place-grid">' + places + '</div>' +
            '<span class="duo-town-map-stamp stamp-one">✦</span><span class="duo-town-map-stamp stamp-two">✿</span>' +
          '</div>' +
        '</section>' +
        '<footer class="duo-footer-note">Your coins, outfits and home decorations are saved on this device.</footer>' +
      '</div>';
  };

  const renderTownPanel = (icon, title, helper, content) => {
    container.innerHTML =
      '<div class="duo-arcade duo-town-panel-view">' +
        '<header class="duo-topbar">' +
          '<button class="duo-back-btn" type="button" data-action="town">← Back to town</button>' +
          '<div class="duo-town-header-actions"><button class="duo-explore-3d-btn" type="button" data-action="explore-3d">✦ Explore 3D Town</button><span class="duo-save-pill">🪙 ' + save.coins + ' coins</span></div>' +
        '</header>' +
        '<section class="duo-game-panel">' +
          '<div class="duo-game-heading"><span class="duo-game-heading-icon">' + icon + '</span><div><span class="duo-kicker">PIP &amp; MOCHI TOWN</span><h1>' + title + '</h1><p>' + helper + '</p></div></div>' +
          '<div class="duo-game-area">' + content + '</div>' +
        '</section>' +
      '</div>';
  };

  const renderHub = (notice = '') => {
    if (disposed) return;
    lastNotice = notice;
    const gamesMarkup = GAMES.map((game) => {
      const best = Number(save.best[game.id] || 0);
      return '<button class="duo-game-card" type="button" data-game="' + game.id + '">' +
        '<span class="duo-game-icon">' + game.icon + '</span>' +
        '<span class="duo-game-tag">' + game.tag + '</span>' +
        '<strong>' + game.title + '</strong>' +
        '<span class="duo-game-desc">' + game.description + '</span>' +
        '<span class="duo-game-best">' + (best ? 'Best: ' + best : 'Not played yet') + '</span>' +
        '<span class="duo-game-play">Play now <span aria-hidden="true">→</span></span>' +
      '</button>';
    }).join('');

    container.innerHTML =
      '<div class="duo-arcade">' +
        '<header class="duo-topbar">' +
          '<button class="duo-back-btn" type="button" data-action="town">← Back to town</button>' +
          '<span class="duo-save-pill">✦ ' + save.coins + ' play coins</span>' +
        '</header>' +
        '<section class="duo-hero">' +
          '<div class="duo-hero-copy">' +
            '<span class="duo-kicker">A LITTLE WORLD OF PLAY</span>' +
            '<h1>Pip &amp; Mochi <em>Playhouse</em></h1>' +
            '<p>Hey ' + mascotName + '! Pick a game, collect play coins and beat your own best scores.</p>' +
            '<div class="duo-stat-row">' +
              '<span>🪙 <strong>' + save.coins + '</strong> Coins</span>' +
              '<span>🎮 <strong>' + save.played + '</strong> Games played</span>' +
              '<span>⭐ <strong>' + Object.keys(save.best).length + '</strong> Best scores</span>' +
            '</div>' +
          '</div>' +
          '<div class="duo-mascot-stage" style="--duo-player-accent:' + playerColor + '">' +
            '<div class="duo-spark duo-spark-one">✦</div><div class="duo-spark duo-spark-two">✧</div>' +
            '<div class="duo-mascot duo-fox"><span>🦊</span><small>PIP</small></div>' +
            '<div class="duo-mascot duo-bunny"><span>🐰</span><small>MOCHI</small></div>' +
            '<div class="duo-play-bubble">Let’s play!</div>' +
          '</div>' +
        '</section>' +
        (notice ? '<div class="duo-notice" role="status">' + escapeHtml(notice) + '</div>' : '') +
        '<div class="duo-section-head"><div><span class="duo-kicker">THE GAME SHELF</span><h2>Choose your mini-game</h2></div><span class="duo-count">' + GAMES.length + ' little adventures</span></div>' +
        '<section class="duo-game-grid" aria-label="Mini games">' + gamesMarkup + '</section>' +
        '<footer class="duo-footer-note">Progress saves on this device. More little games can be added to the shelf.</footer>' +
      '</div>';
  };

  const renderGameFrame = (game, helper, content) => {
    container.innerHTML =
      '<div class="duo-arcade duo-game-view">' +
        '<header class="duo-topbar">' +
          '<button class="duo-back-btn" type="button" data-action="hub">← Game shelf</button>' +
          '<span class="duo-save-pill">✦ ' + save.coins + ' play coins</span>' +
        '</header>' +
        '<section class="duo-game-panel">' +
          '<div class="duo-game-heading"><span class="duo-game-heading-icon">' + game.icon + '</span><div><span class="duo-kicker">PIP &amp; MOCHI CHALLENGE</span><h1>' + game.title + '</h1><p>' + helper + '</p></div></div>' +
          '<div id="duo-game-area" class="duo-game-area">' + content + '</div>' +
        '</section>' +
      '</div>';
    return container.querySelector('#duo-game-area');
  };

  const finishGame = (id, score, message) => {
    if (disposed || gameFinished) return;
    gameFinished = true;
    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    const previous = Number(save.best[id] || 0);
    save.best[id] = Math.max(previous, safeScore);
    save.played += 1;
    const earned = Math.max(2, Math.min(25, Math.ceil(safeScore / 2) + 2));
    save.coins += earned;
    writeArcadeSave(save);
    stopGame();
    renderHub(message + ' You earned ' + earned + ' play coins!');
  };

  const startGame = (id) => {
    stopGame();
    const game = GAMES.find((item) => item.id === id);
    if (!game || disposed) return;
    activeGame = id;
    const setup = {
      memory: startMemory,
      'star-tap': startStarTap,
      'snack-catch': startSnackCatch,
      pattern: startPattern,
      bowling: startBowling,
      'bubble-pop': startBubblePop,
      racer: startRacer,
      slide: startSlidePuzzle,
      'match-meter': startMatchMeter,
      'who-knows': startWhoKnows,
      'emoji-duel': startEmojiDuel,
      'tic-tac-toe': startTicTacToe,
      'beach-volley': startBeachVolley,
    }[id];
    if (!setup) {
      renderGameFrame(game, 'This mini-game is not available right now.', '<div class="duo-game-error"><strong>Game unavailable</strong><p>Please return to the game shelf and choose another game.</p><button class="duo-back-btn" type="button" data-action="hub">Back to game shelf</button></div>');
      return;
    }
    try {
      setup(game);
    } catch (error) {
      console.error('Mini-game failed to start:', id, error);
      stopGame();
      renderGameFrame(
        game,
        'The game stopped while loading. Your saved progress is safe.',
        '<div class="duo-game-error" role="alert"><strong>Could not start ' + escapeHtml(game.title) + '</strong><p>' + escapeHtml(error?.message || 'Unexpected game startup error.') + '</p><button class="duo-back-btn" type="button" data-action="hub">Back to game shelf</button></div>'
      );
    }
  };

  const startMemory = (game) => {
    const deck = shuffle(SYMBOLS.slice(0, 6).concat(SYMBOLS.slice(0, 6)));
    let first = null;
    let locked = false;
    let matched = 0;
    let moves = 0;
    const area = renderGameFrame(game, 'Flip two cards at a time and find all six matching pairs.', 
      '<div class="duo-score-line"><span>Moves: <strong id="duo-moves">0</strong></span><span>Pairs: <strong id="duo-pairs">0 / 6</strong></span></div>' +
      '<div id="duo-memory-board" class="duo-memory-grid">' +
        deck.map((symbol, index) => '<button class="duo-memory-card" type="button" data-card="' + index + '" aria-label="Hidden card">?</button>').join('') +
      '</div><p class="duo-game-hint">Match all the snack pairs to finish.</p>');
    const board = area.querySelector('#duo-memory-board');
    onGame(board, 'click', (event) => {
      const card = event.target.closest('[data-card]');
      if (!card || locked || card.classList.contains('is-matched') || card.classList.contains('is-open')) return;
      const index = Number(card.dataset.card);
      card.textContent = deck[index];
      card.classList.add('is-open');
      card.setAttribute('aria-label', deck[index]);
      if (!first) {
        first = card;
        return;
      }
      moves += 1;
      area.querySelector('#duo-moves').textContent = String(moves);
      if (deck[Number(first.dataset.card)] === deck[index]) {
        first.classList.add('is-matched');
        card.classList.add('is-matched');
        first = null;
        matched += 1;
        area.querySelector('#duo-pairs').textContent = matched + ' / 6';
        if (matched === 6) finishGame(idFor(game), Math.max(10, 100 - moves * 4), 'All pairs found in ' + moves + ' moves!');
      } else {
        locked = true;
        const previous = first;
        first = null;
        later(() => {
          previous.textContent = '?';
          card.textContent = '?';
          previous.classList.remove('is-open');
          card.classList.remove('is-open');
          previous.setAttribute('aria-label', 'Hidden card');
          card.setAttribute('aria-label', 'Hidden card');
          locked = false;
        }, 720);
      }
    });
  };

  const idFor = (game) => game.id;

  const startStarTap = (game) => {
    let score = 0;
    let seconds = 15;
    let target = Math.floor(Math.random() * 9);
    const area = renderGameFrame(game, 'You have 15 seconds. Find the glowing star as it jumps around.',
      '<div class="duo-score-line"><span>Stars: <strong id="duo-star-score">0</strong></span><span>Time: <strong id="duo-star-time">15</strong>s</span></div>' +
      '<div id="duo-star-grid" class="duo-star-grid">' +
        Array.from({ length: 9 }, (_, i) => '<button class="duo-star-cell" type="button" data-star="' + i + '">' + (i === target ? '⭐' : '·') + '</button>').join('') +
      '</div><p class="duo-game-hint">Tap only the glowing star.</p>');
    const updateTarget = () => {
      target = Math.floor(Math.random() * 9);
      area.querySelectorAll('[data-star]').forEach((cell) => {
        cell.textContent = Number(cell.dataset.star) === target ? '⭐' : '·';
        cell.classList.toggle('is-target', Number(cell.dataset.star) === target);
      });
    };
    onGame(area.querySelector('#duo-star-grid'), 'click', (event) => {
      const cell = event.target.closest('[data-star]');
      if (!cell || Number(cell.dataset.star) !== target) return;
      score += 1;
      area.querySelector('#duo-star-score').textContent = String(score);
      updateTarget();
    });
    every(() => {
      seconds -= 1;
      area.querySelector('#duo-star-time').textContent = String(seconds);
      if (seconds <= 0) finishGame(game.id, score, 'You collected ' + score + ' stars!');
    }, 1000);
    every(updateTarget, 640);
  };

  const startBubblePop = (game) => {
    let score = 0;
    let seconds = 18;
    const area = renderGameFrame(game, 'Pop the bubbles before the 18-second timer runs out.',
      '<div class="duo-score-line"><span>Popped: <strong id="duo-bubble-score">0</strong></span><span>Time: <strong id="duo-bubble-time">18</strong>s</span></div>' +
      '<div id="duo-bubble-field" class="duo-bubble-field"></div><p class="duo-game-hint">Bubbles move each time you pop one.</p>');
    const field = area.querySelector('#duo-bubble-field');
    const addBubble = () => {
      const bubble = document.createElement('button');
      bubble.type = 'button';
      bubble.className = 'duo-bubble';
      bubble.textContent = ['○', '✿', '✧', '●'][Math.floor(Math.random() * 4)];
      bubble.style.left = (5 + Math.random() * 82) + '%';
      bubble.style.top = (5 + Math.random() * 78) + '%';
      field.appendChild(bubble);
      bubble.addEventListener('click', () => {
        if (gameFinished) return;
        score += 1;
        area.querySelector('#duo-bubble-score').textContent = String(score);
        bubble.remove();
        addBubble();
      });
    };
    for (let i = 0; i < 8; i += 1) addBubble();
    every(() => {
      seconds -= 1;
      area.querySelector('#duo-bubble-time').textContent = String(seconds);
      if (seconds <= 0) finishGame(game.id, score, 'You popped ' + score + ' bubbles!');
    }, 1000);
    every(() => {
      field.querySelectorAll('.duo-bubble').forEach((bubble) => {
        bubble.style.left = Math.max(2, Math.min(88, parseFloat(bubble.style.left) + (Math.random() - 0.5) * 12)) + '%';
        bubble.style.top = Math.max(2, Math.min(82, parseFloat(bubble.style.top) + (Math.random() - 0.5) * 12)) + '%';
      });
    }, 550);
  };

  const startPattern = (game) => {
    const colors = [
      { id: 'pink', emoji: '🌸', name: 'Pink' },
      { id: 'blue', emoji: '💧', name: 'Blue' },
      { id: 'yellow', emoji: '⭐', name: 'Yellow' },
      { id: 'green', emoji: '🍀', name: 'Green' },
    ];
    let sequence = [];
    let inputIndex = 0;
    let round = 1;
    let showing = false;
    const area = renderGameFrame(game, 'Watch the colors light up, then repeat the same order.',
      '<div class="duo-score-line"><span>Round: <strong id="duo-pattern-round">1</strong></span><span id="duo-pattern-status">Watch carefully</span></div>' +
      '<div class="duo-pattern-grid">' + colors.map((color) => '<button type="button" class="duo-pattern-btn pattern-' + color.id + '" data-color="' + color.id + '" aria-label="' + color.name + '">' + color.emoji + '</button>').join('') + '</div>' +
      '<button id="duo-pattern-start" class="duo-primary-btn" type="button">Start pattern</button>');
    const buttons = Array.from(area.querySelectorAll('[data-color]'));
    const status = area.querySelector('#duo-pattern-status');
    const flash = (id) => {
      const button = buttons.find((item) => item.dataset.color === id);
      if (!button) return;
      button.classList.add('is-flashing');
      later(() => button.classList.remove('is-flashing'), 260);
    };
    const showSequence = () => {
      showing = true;
      inputIndex = 0;
      status.textContent = 'Watch the pattern…';
      area.querySelector('#duo-pattern-start').disabled = true;
      sequence.forEach((id, index) => later(() => flash(id), 420 + index * 640));
      later(() => {
        showing = false;
        status.textContent = 'Your turn!';
        area.querySelector('#duo-pattern-start').disabled = false;
      }, 520 + sequence.length * 640);
    };
    const newRound = () => {
      sequence.push(colors[Math.floor(Math.random() * colors.length)].id);
      area.querySelector('#duo-pattern-round').textContent = String(round);
      showSequence();
    };
    onGame(area.querySelector('#duo-pattern-start'), 'click', () => {
      if (!sequence.length) {
        sequence = [colors[Math.floor(Math.random() * colors.length)].id, colors[Math.floor(Math.random() * colors.length)].id];
        showSequence();
      } else if (!showing && inputIndex >= sequence.length) {
        newRound();
      }
    });
    buttons.forEach((button) => onGame(button, 'click', () => {
      if (showing || !sequence.length || area.querySelector('#duo-pattern-start').disabled) return;
      const expected = sequence[inputIndex];
      if (button.dataset.color !== expected) {
        finishGame(game.id, round - 1, 'You reached round ' + round + '. Nice try!');
        return;
      }
      flash(expected);
      inputIndex += 1;
      if (inputIndex === sequence.length) {
        round += 1;
        status.textContent = 'Great! Ready for the next round?';
        area.querySelector('#duo-pattern-round').textContent = String(round);
        sequence.push(colors[Math.floor(Math.random() * colors.length)].id);
        later(showSequence, 620);
      }
    }));
  };

  const startSnackCatch = (game) => {
    const area = renderGameFrame(game, 'Move the basket left and right. Catch the falling fruit for 20 seconds.',
      '<div class="duo-score-line"><span>Caught: <strong id="duo-catch-score">0</strong></span><span>Time: <strong id="duo-catch-time">20</strong>s</span></div>' +
      '<canvas id="duo-catch-canvas" class="duo-game-canvas" width="640" height="320" aria-label="Snack catching game"></canvas>' +
      '<div class="duo-control-row"><button type="button" class="duo-control-btn" data-move="left">← Left</button><button type="button" class="duo-control-btn" data-move="right">Right →</button></div>');
    const canvas = area.querySelector('#duo-catch-canvas');
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) {
      finishGame(game.id, 0, 'The snack game could not start on this screen.');
      return;
    }
    let basket = 280;
    let items = [];
    let score = 0;
    let seconds = 20;
    let lastSpawn = 0;
    let lastFrame = 0;
    const move = (direction) => { basket = Math.max(28, Math.min(572, basket + direction * 32)); };
    onGame(window, 'keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') move(-1);
      if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') move(1);
    });
    area.querySelectorAll('[data-move]').forEach((button) => onGame(button, 'pointerdown', () => move(button.dataset.move === 'left' ? -1 : 1)));
    every(() => {
      seconds -= 1;
      area.querySelector('#duo-catch-time').textContent = String(seconds);
      if (seconds <= 0) finishGame(game.id, score, 'You caught ' + score + ' snacks!');
    }, 1000);
    const draw = (now) => {
      if (disposed || activeGame !== game.id) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - (lastFrame || now)) / 1000));
      lastFrame = now;
      if (now - lastSpawn > 650) {
        items.push({ x: 25 + Math.random() * 590, y: -18, speed: 90 + Math.random() * 85, emoji: ['🍓', '🍋', '🍪', '🍒'][Math.floor(Math.random() * 4)] });
        lastSpawn = now;
      }
      ctx2d.clearRect(0, 0, 640, 320);
      ctx2d.fillStyle = 'rgba(255,255,255,.34)';
      ctx2d.fillRect(12, 12, 616, 296);
      ctx2d.font = '30px system-ui';
      items.forEach((item) => { item.y += item.speed * dt; ctx2d.fillText(item.emoji, item.x, item.y); });
      const basketY = 282;
      ctx2d.font = '48px system-ui';
      ctx2d.fillText('🧺', basket - 25, basketY + 12);
      items = items.filter((item) => {
        if (item.y > 246 && item.y < 300 && Math.abs(item.x - basket) < 44) {
          score += 1;
          area.querySelector('#duo-catch-score').textContent = String(score);
          return false;
        }
        return item.y < 330;
      });
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);
  };

  const startRacer = (game) => {
    const area = renderGameFrame(game, 'Use the left and right buttons to dodge the soft blocks. Stay on the track!',
      '<div class="duo-score-line"><span>Dodged: <strong id="duo-race-score">0</strong></span><span>Time: <strong id="duo-race-time">25</strong>s</span></div>' +
      '<canvas id="duo-race-canvas" class="duo-game-canvas" width="640" height="320" aria-label="Tiny racer game"></canvas>' +
      '<div class="duo-control-row"><button type="button" class="duo-control-btn" data-lane="left">← Left</button><button type="button" class="duo-control-btn" data-lane="right">Right →</button></div>');
    const canvas = area.querySelector('#duo-race-canvas');
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) {
      finishGame(game.id, 0, 'The racer could not start on this screen.');
      return;
    }
    const laneX = [160, 320, 480];
    let lane = 1;
    let obstacles = [];
    let score = 0;
    let seconds = 25;
    let lastSpawn = 0;
    let lastFrame = 0;
    const changeLane = (direction) => { lane = Math.max(0, Math.min(2, lane + direction)); };
    onGame(window, 'keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') changeLane(-1);
      if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') changeLane(1);
    });
    area.querySelectorAll('[data-lane]').forEach((button) => onGame(button, 'pointerdown', () => changeLane(button.dataset.lane === 'left' ? -1 : 1)));
    every(() => {
      seconds -= 1;
      area.querySelector('#duo-race-time').textContent = String(seconds);
      if (seconds <= 0) finishGame(game.id, score, 'You finished the tiny race!');
    }, 1000);
    const draw = (now) => {
      if (disposed || activeGame !== game.id) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - (lastFrame || now)) / 1000));
      lastFrame = now;
      if (now - lastSpawn > 820) {
        obstacles.push({ lane: Math.floor(Math.random() * 3), y: -35 });
        lastSpawn = now;
      }
      ctx2d.clearRect(0, 0, 640, 320);
      ctx2d.fillStyle = '#e6f3ee';
      ctx2d.fillRect(0, 0, 640, 320);
      ctx2d.fillStyle = '#c8dfd6';
      ctx2d.fillRect(85, 0, 470, 320);
      ctx2d.strokeStyle = 'rgba(255,255,255,.8)';
      ctx2d.lineWidth = 5;
      ctx2d.setLineDash([18, 16]);
      ctx2d.beginPath(); ctx2d.moveTo(240, 0); ctx2d.lineTo(240, 320); ctx2d.moveTo(400, 0); ctx2d.lineTo(400, 320); ctx2d.stroke();
      ctx2d.setLineDash([]);
      obstacles.forEach((obstacle) => { obstacle.y += 175 * dt; });
      const hit = obstacles.some((obstacle) => obstacle.lane === lane && obstacle.y > 245 && obstacle.y < 302);
      if (hit) {
        finishGame(game.id, score, 'Race over! You dodged ' + score + ' blocks.');
        return;
      }
      obstacles = obstacles.filter((obstacle) => {
        if (obstacle.y > 330) { score += 1; area.querySelector('#duo-race-score').textContent = String(score); return false; }
        ctx2d.font = '36px system-ui';
        ctx2d.fillText('🧊', laneX[obstacle.lane] - 18, obstacle.y);
        return true;
      });
      ctx2d.font = '48px system-ui';
      ctx2d.fillText('🦊', laneX[lane] - 24, 292);
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);
  };

  const startBowling = (game) => {
    let total = 0;
    let rolls = 0;
    const area = renderGameFrame(game, 'Choose your aim and power, then roll three times. Center aim and steady power work best.',
      '<div class="duo-score-line"><span>Pins: <strong id="duo-bowl-score">0</strong></span><span>Roll: <strong id="duo-bowl-roll">0 / 3</strong></span></div>' +
      '<div class="duo-bowling-lane"><div id="duo-bowling-pins" class="duo-pins">🎳　🎳　🎳　🎳　🎳</div><div class="duo-bowling-ball">🔵</div></div>' +
      '<label class="duo-slider-label">Aim <strong id="duo-aim-value">0°</strong><input id="duo-aim" type="range" min="-30" max="30" value="0"></label>' +
      '<label class="duo-slider-label">Power <strong id="duo-power-value">76%</strong><input id="duo-power" type="range" min="20" max="100" value="76"></label>' +
      '<button id="duo-bowl-btn" class="duo-primary-btn" type="button">Roll the ball</button>');
    const aim = area.querySelector('#duo-aim');
    const power = area.querySelector('#duo-power');
    const ball = area.querySelector('.duo-bowling-ball');
    const updateSlider = () => {
      area.querySelector('#duo-aim-value').textContent = aim.value + '°';
      area.querySelector('#duo-power-value').textContent = power.value + '%';
    };
    onGame(aim, 'input', updateSlider);
    onGame(power, 'input', updateSlider);
    onGame(area.querySelector('#duo-bowl-btn'), 'click', () => {
      if (rolls >= 3) return;
      const angleAccuracy = 1 - Math.min(1, Math.abs(Number(aim.value)) / 30);
      const powerAccuracy = 1 - Math.min(1, Math.abs(Number(power.value) - 76) / 56);
      const pins = Math.max(0, Math.min(10, Math.round(angleAccuracy * 7 + powerAccuracy * 3)));
      total += pins;
      rolls += 1;
      area.querySelector('#duo-bowl-score').textContent = String(total);
      area.querySelector('#duo-bowl-roll').textContent = rolls + ' / 3';
      area.querySelector('#duo-bowling-pins').textContent = '🎳 '.repeat(Math.max(0, 10 - pins)).trim() || '✨';
      ball.style.transform = 'translate(-50%, -160px) scale(.7)';
      area.querySelector('#duo-bowl-btn').disabled = rolls >= 3;
      if (rolls >= 3) {
        later(() => finishGame(game.id, total, 'You knocked down ' + total + ' pins in three rolls!'), 520);
      } else {
        later(() => { ball.style.transform = 'translate(-50%, 0) scale(1)'; }, 420);
      }
    });
  };

  const startSlidePuzzle = (game) => {
    let tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let moves = 0;
    for (let i = 0; i < 100; i += 1) {
      const blank = tiles.indexOf(0);
      const options = [blank - 3, blank + 3];
      if (blank % 3 > 0) options.push(blank - 1);
      if (blank % 3 < 2) options.push(blank + 1);
      const valid = options.filter((index) => index >= 0 && index < 9 && Math.abs((index % 3) - (blank % 3)) + Math.abs(Math.floor(index / 3) - Math.floor(blank / 3)) === 1);
      const swap = valid[Math.floor(Math.random() * valid.length)];
      [tiles[blank], tiles[swap]] = [tiles[swap], tiles[blank]];
    }
    const area = renderGameFrame(game, 'Tap a tile next to the empty space. Put the numbers in order from 1 to 8.',
      '<div class="duo-score-line"><span>Moves: <strong id="duo-slide-moves">0</strong></span><span>Goal: <strong>1 → 8</strong></span></div>' +
      '<div id="duo-slide-board" class="duo-slide-grid"></div><p class="duo-game-hint">The empty tile belongs at the bottom-right.</p>');
    const board = area.querySelector('#duo-slide-board');
    const render = () => {
      board.innerHTML = tiles.map((tile, index) => tile
        ? '<button type="button" class="duo-slide-tile" data-tile="' + index + '">' + tile + '</button>'
        : '<span class="duo-slide-empty" aria-label="Empty space"></span>').join('');
    };
    const solved = () => tiles.every((tile, index) => tile === (index === 8 ? 0 : index + 1));
    render();
    onGame(board, 'click', (event) => {
      const target = event.target.closest('[data-tile]');
      if (!target) return;
      const index = Number(target.dataset.tile);
      const blank = tiles.indexOf(0);
      const adjacent = Math.abs((index % 3) - (blank % 3)) + Math.abs(Math.floor(index / 3) - Math.floor(blank / 3)) === 1;
      if (!adjacent) return;
      [tiles[index], tiles[blank]] = [tiles[blank], tiles[index]];
      moves += 1;
      area.querySelector('#duo-slide-moves').textContent = String(moves);
      render();
      if (solved()) finishGame(game.id, Math.max(10, 120 - moves), 'Puzzle solved in ' + moves + ' moves!');
    });
  };


  const PAIR_QUESTIONS = [
    { prompt: 'Which snack would they pick?', options: ['🍕 Pizza', '🍟 Fries', '🍦 Ice cream', '🍿 Popcorn'] },
    { prompt: 'Choose their perfect free day.', options: ['🎮 Gaming', '🌳 Outdoors', '🎬 Movie day', '🎨 Making art'] },
    { prompt: 'Which pet would they choose?', options: ['🐱 Cat', '🐶 Dog', '🐰 Bunny', '🐢 Turtle'] },
    { prompt: 'Pick their favourite weather.', options: ['☀️ Sunny', '🌧️ Rainy', '❄️ Snowy', '🌈 Breezy'] },
    { prompt: 'Which superpower would they want?', options: ['🦸 Flying', '🫥 Invisibility', '⏳ Time travel', '🧠 Mind reading'] },
    { prompt: 'Pick their game-night choice.', options: ['🧩 Puzzles', '🏎️ Racing', '🎯 Challenges', '🎲 Board games'] },
  ];

  const pairSetupMarkup = () =>
    '<div class="duo-pair-setup">' +
      '<label>Player 1 name<input id="duo-p1-name" maxlength="18" value="Player 1" autocomplete="off"></label>' +
      '<label>Player 2 name<input id="duo-p2-name" maxlength="18" value="Player 2" autocomplete="off"></label>' +
      '<button type="button" class="duo-primary-btn" data-pair-start>Start 2-player game</button>' +
    '</div>';

  const readPairNames = (area) => ({
    one: (area.querySelector('#duo-p1-name')?.value || 'Player 1').trim().slice(0, 18) || 'Player 1',
    two: (area.querySelector('#duo-p2-name')?.value || 'Player 2').trim().slice(0, 18) || 'Player 2',
  });

  const renderPairQuestion = (area, names, playerIndex, questionIndex, title, helper) => {
    const name = playerIndex === 1 ? names.one : names.two;
    const question = PAIR_QUESTIONS[questionIndex];
    area.innerHTML =
      '<div class="duo-pair-progress">Question ' + (questionIndex + 1) + ' of ' + PAIR_QUESTIONS.length + '</div>' +
      '<div class="duo-pair-turn"><span class="duo-kicker">' + title + '</span><strong>' + escapeHtml(name) + '</strong><p>' + helper + '</p></div>' +
      '<h2 class="duo-pair-question">' + question.prompt + '</h2>' +
      '<div class="duo-pair-options">' +
        question.options.map((option, index) =>
          '<button type="button" class="duo-pair-option" data-pair-choice="' + index + '">' + option + '</button>'
        ).join('') +
      '</div>';
  };

  const startMatchMeter = (game) => {
    const area = renderGameFrame(game, 'Both players answer the same fun questions. Compare your picks at the end.', pairSetupMarkup());
    let names = null;
    let selections = { 1: [], 2: [] };
    let questionIndex = 0;
    let phase = 0;

    const showPhase = () => {
      if (questionIndex >= PAIR_QUESTIONS.length) {
        if (phase === 0) {
          phase = 1;
          questionIndex = 0;
          area.innerHTML =
            '<div class="duo-pair-pass"><span class="duo-kicker">PASS THE DEVICE</span>' +
            '<h2>Now it’s ' + escapeHtml(names.two) + '’s turn</h2>' +
            '<p>Player 1 is done. Let Player 2 answer privately.</p>' +
            '<button type="button" class="duo-primary-btn" data-pair-next>Ready</button></div>';
          return;
        }
        const matches = selections[1].filter((answer, index) => answer === selections[2][index]).length;
        area.innerHTML =
          '<div class="duo-pair-result"><span class="duo-kicker">YOUR DUO RESULT</span>' +
          '<div class="duo-pair-big-score">' + matches + ' / ' + PAIR_QUESTIONS.length + '</div>' +
          '<h2>' + (matches >= 5 ? 'Same-brain level: unlocked!' : matches >= 3 ? 'You have a few things in common!' : 'Opposites make a fun team!') + '</h2>' +
          '<p>' + escapeHtml(names.one) + ' and ' + escapeHtml(names.two) + ' matched on ' + matches + ' answers.</p>' +
          '<button type="button" class="duo-primary-btn" data-pair-finish>Save result</button></div>';
        return;
      }
      renderPairQuestion(area, names, phase + 1, questionIndex, 'PRIVATE PICKS', 'Choose what you really like. The other player will answer separately.');
    };

    onGame(area, 'click', (event) => {
      if (event.target.closest('[data-pair-start]')) {
        names = readPairNames(area);
        questionIndex = 0;
        phase = 0;
        showPhase();
        return;
      }
      if (event.target.closest('[data-pair-next]')) {
        showPhase();
        return;
      }
      const choice = event.target.closest('[data-pair-choice]');
      if (choice && names) {
        selections[phase + 1].push(Number(choice.dataset.pairChoice));
        questionIndex += 1;
        showPhase();
        return;
      }
      if (event.target.closest('[data-pair-finish]')) {
        const matches = selections[1].filter((answer, index) => answer === selections[2][index]).length;
        finishGame(game.id, matches * 20, 'Your duo matched ' + matches + ' of ' + PAIR_QUESTIONS.length + ' picks!');
      }
    });
  };

  const startWhoKnows = (game) => {
    const area = renderGameFrame(game, 'One player sets their answers, the other guesses. Then swap roles.', pairSetupMarkup());
    let names = null;
    let ownerAnswers = { 1: [], 2: [] };
    let scores = { 1: 0, 2: 0 };
    let phase = 'owner1';
    let questionIndex = 0;

    const phaseDetails = () => {
      if (phase === 'owner1') return { player: 1, title: 'SET YOUR SECRET PICKS', helper: 'Choose your own answers. Keep them secret!' };
      if (phase === 'guess2') return { player: 2, title: 'GUESS THEIR PICKS', helper: 'Guess what ' + names.one + ' selected.' };
      if (phase === 'owner2') return { player: 2, title: 'SET YOUR SECRET PICKS', helper: 'Now choose your own answers. Keep them secret!' };
      return { player: 1, title: 'GUESS THEIR PICKS', helper: 'Guess what ' + names.two + ' selected.' };
    };

    const movePhase = () => {
      if (phase === 'owner1') phase = 'guess2';
      else if (phase === 'guess2') phase = 'owner2';
      else if (phase === 'owner2') phase = 'guess1';
      else phase = 'result';
      questionIndex = 0;

      if (phase === 'owner2' || phase === 'guess1') {
        area.innerHTML =
          '<div class="duo-pair-pass"><span class="duo-kicker">PASS THE DEVICE</span>' +
          '<h2>Now it’s ' + escapeHtml(phase === 'owner2' ? names.two : names.one) + '’s turn</h2>' +
          '<p>' + (phase === 'owner2' ? 'Player 2 sets their secret answers.' : 'Player 1 guesses Player 2’s answers.') + '</p>' +
          '<button type="button" class="duo-primary-btn" data-who-next>Ready</button></div>';
        return;
      }
      renderWhoQuestion();
    };

    const renderWhoQuestion = () => {
      if (phase === 'result') {
        area.innerHTML =
          '<div class="duo-pair-result"><span class="duo-kicker">WHO KNOWS WHO?</span>' +
          '<h2>Final scores</h2><div class="duo-pair-score-row"><span>' + escapeHtml(names.one) + '</span><strong>' + scores[1] + ' / ' + PAIR_QUESTIONS.length + '</strong></div>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(names.two) + '</span><strong>' + scores[2] + ' / ' + PAIR_QUESTIONS.length + '</strong></div>' +
          '<p>' + (scores[1] === scores[2] ? 'It’s a tie! Great teamwork.' : escapeHtml(scores[1] > scores[2] ? names.one : names.two) + ' knows the other player’s picks best!') + '</p>' +
          '<button type="button" class="duo-primary-btn" data-who-finish>Save scores</button></div>';
        return;
      }
      const details = phaseDetails();
      const question = PAIR_QUESTIONS[questionIndex];
      const isOwner = phase === 'owner1' || phase === 'owner2';
      area.innerHTML =
        '<div class="duo-pair-progress">Question ' + (questionIndex + 1) + ' of ' + PAIR_QUESTIONS.length + '</div>' +
        '<div class="duo-pair-turn"><span class="duo-kicker">' + details.title + '</span><strong>' + escapeHtml(details.player === 1 ? names.one : names.two) + '</strong><p>' + escapeHtml(details.helper) + '</p></div>' +
        '<h2 class="duo-pair-question">' + question.prompt + '</h2>' +
        '<div class="duo-pair-options">' + question.options.map((option, index) =>
          '<button type="button" class="duo-pair-option" data-who-choice="' + index + '">' + option + '</button>'
        ).join('') + '</div>';
      area.dataset.phaseRole = isOwner ? 'owner' : 'guess';
    };

    onGame(area, 'click', (event) => {
      if (event.target.closest('[data-pair-start]')) {
        names = readPairNames(area);
        scores = { 1: 0, 2: 0 };
        ownerAnswers = { 1: [], 2: [] };
        phase = 'owner1';
        questionIndex = 0;
        renderWhoQuestion();
        return;
      }
      if (event.target.closest('[data-who-next]')) {
        renderWhoQuestion();
        return;
      }
      const choice = event.target.closest('[data-who-choice]');
      if (choice && names) {
        const selected = Number(choice.dataset.whoChoice);
        const owner = phase === 'owner1' ? 1 : phase === 'owner2' ? 2 : phase === 'guess2' ? 1 : 2;
        if (phase === 'owner1' || phase === 'owner2') {
          ownerAnswers[owner].push(selected);
        } else {
          const guesser = phase === 'guess2' ? 2 : 1;
          if (ownerAnswers[owner][questionIndex] === selected) scores[guesser] += 1;
        }
        questionIndex += 1;
        if (questionIndex >= PAIR_QUESTIONS.length) movePhase();
        else renderWhoQuestion();
        return;
      }
      if (event.target.closest('[data-who-finish]')) {
        const best = Math.max(scores[1], scores[2]);
        finishGame(game.id, best * 20, names.one + ': ' + scores[1] + '/' + PAIR_QUESTIONS.length + ', ' + names.two + ': ' + scores[2] + '/' + PAIR_QUESTIONS.length + '.');
      }
    });
  };

  const startEmojiDuel = (game) => {
    const rounds = [
      { clue: '⭐ + 🐟', answer: 0, options: ['Starfish', 'Space fish', 'Goldfish'] },
      { clue: '🌧️ + 🌈', answer: 1, options: ['Storm cloud', 'Rainbow', 'Rain boots'] },
      { clue: '🐝 + 🍯', answer: 2, options: ['Bee dance', 'Honey cake', 'Honeybee'] },
      { clue: '🌙 + 💡', answer: 0, options: ['Moonlight', 'Night lamp', 'Sunrise'] },
      { clue: '🍎 + 🥧', answer: 1, options: ['Fruit bowl', 'Apple pie', 'Red cake'] },
      { clue: '❄️ + 👨', answer: 2, options: ['Snow day', 'Ice cream', 'Snowman'] },
      { clue: '🐱 + 🐟', answer: 0, options: ['Catfish', 'Pet shop', 'Kitten meal'] },
      { clue: '🌻 + 🌞', answer: 1, options: ['Flower pot', 'Sunflower', 'Sunny day'] },
    ];
    const names = { one: 'Player 1', two: 'Player 2' };
    let scores = { 1: 0, 2: 0 };
    let roundIndex = 0;
    const area = renderGameFrame(game, 'Take turns solving emoji clues. Each correct answer earns one point.',
      '<div class="duo-pair-setup"><label>Player 1 name<input id="duo-emoji-p1" maxlength="18" value="Player 1"></label><label>Player 2 name<input id="duo-emoji-p2" maxlength="18" value="Player 2"></label><button type="button" class="duo-primary-btn" data-emoji-start>Start emoji duel</button></div>');
    let playerNames = names;
    const showRound = () => {
      if (roundIndex >= rounds.length) {
        area.innerHTML =
          '<div class="duo-pair-result"><span class="duo-kicker">EMOJI DUEL COMPLETE</span><h2>Final scores</h2>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(playerNames.one) + '</span><strong>' + scores[1] + '</strong></div>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(playerNames.two) + '</span><strong>' + scores[2] + '</strong></div>' +
          '<p>' + (scores[1] === scores[2] ? 'A friendly tie!' : escapeHtml(scores[1] > scores[2] ? playerNames.one : playerNames.two) + ' wins this round!') + '</p>' +
          '<button type="button" class="duo-primary-btn" data-emoji-finish>Save scores</button></div>';
        return;
      }
      const round = rounds[roundIndex];
      const player = roundIndex % 2 === 0 ? 1 : 2;
      area.innerHTML =
        '<div class="duo-pair-progress">Clue ' + (roundIndex + 1) + ' of ' + rounds.length + '</div>' +
        '<div class="duo-pair-turn"><span class="duo-kicker">PLAYER ' + player + '’S TURN</span><strong>' + escapeHtml(player === 1 ? playerNames.one : playerNames.two) + '</strong><p>Choose the correct emoji meaning.</p></div>' +
        '<div class="duo-emoji-clue">' + round.clue + '</div><div class="duo-pair-options">' +
        round.options.map((option, index) => '<button type="button" class="duo-pair-option" data-emoji-choice="' + index + '">' + option + '</button>').join('') +
        '</div>';
    };
    onGame(area, 'click', (event) => {
      if (event.target.closest('[data-emoji-start]')) {
        playerNames = {
          one: area.querySelector('#duo-emoji-p1').value.trim().slice(0, 18) || 'Player 1',
          two: area.querySelector('#duo-emoji-p2').value.trim().slice(0, 18) || 'Player 2',
        };
        roundIndex = 0;
        scores = { 1: 0, 2: 0 };
        showRound();
        return;
      }
      const choice = event.target.closest('[data-emoji-choice]');
      if (choice) {
        const player = roundIndex % 2 === 0 ? 1 : 2;
        if (Number(choice.dataset.emojiChoice) === rounds[roundIndex].answer) scores[player] += 1;
        roundIndex += 1;
        showRound();
        return;
      }
      if (event.target.closest('[data-emoji-finish]')) {
        const best = Math.max(scores[1], scores[2]);
        finishGame(game.id, best * 20, playerNames.one + ': ' + scores[1] + ', ' + playerNames.two + ': ' + scores[2] + '.');
      }
    });
  };

  const startTicTacToe = (game) => {
    const area = renderGameFrame(game, 'Two players, one screen. Take turns placing X and O. First line wins.',
      '<div class="duo-pair-setup"><label>Player X name<input id="duo-ttt-x" maxlength="18" value="Player 1"></label><label>Player O name<input id="duo-ttt-o" maxlength="18" value="Player 2"></label><button type="button" class="duo-primary-btn" data-ttt-start>Start match</button></div>');
    const winLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let names = { X: 'Player 1', O: 'Player 2' };
    let board = Array(9).fill('');
    let turn = 'X';
    let ended = false;

    const renderBoard = (message = '') => {
      const cells = board.map((mark, index) =>
        '<button type="button" class="duo-ttt-cell ' + (mark ? 'is-' + mark.toLowerCase() : '') + '" data-ttt-cell="' + index + '" ' + (mark || ended ? 'disabled' : '') + '>' + (mark || '') + '</button>'
      ).join('');
      area.innerHTML =
        '<div class="duo-pair-score-row"><span>' + escapeHtml(names.X) + ' · X</span><strong>' + escapeHtml(names.O) + ' · O</strong></div>' +
        '<div class="duo-ttt-turn">' + (message || (escapeHtml(names[turn]) + '’s turn (' + turn + ')')) + '</div>' +
        '<div class="duo-ttt-board">' + cells + '</div>' +
        (ended ? '<button type="button" class="duo-primary-btn" data-ttt-restart>Play another round</button>' : '');
    };

    const resetBoard = () => {
      board = Array(9).fill('');
      turn = 'X';
      ended = false;
      renderBoard();
    };

    onGame(area, 'click', (event) => {
      if (event.target.closest('[data-ttt-start]')) {
        names = {
          X: area.querySelector('#duo-ttt-x').value.trim().slice(0,18) || 'Player 1',
          O: area.querySelector('#duo-ttt-o').value.trim().slice(0,18) || 'Player 2',
        };
        resetBoard();
        return;
      }
      if (event.target.closest('[data-ttt-restart]')) {
        resetBoard();
        return;
      }
      const cell = event.target.closest('[data-ttt-cell]');
      if (!cell || ended) return;
      const index = Number(cell.dataset.tttCell);
      if (board[index]) return;
      board[index] = turn;
      const winningLine = winLines.find((line) => line.every((slot) => board[slot] === turn));
      if (winningLine) {
        ended = true;
        const winner = names[turn];
        renderBoard(escapeHtml(winner) + ' wins! 🎉');
        later(() => {
          if (!disposed && activeGame === game.id) finishGame(game.id, 100, winner + ' won the tic-tac-toe round!');
        }, 1800);
        return;
      }
      if (board.every(Boolean)) {
        ended = true;
        renderBoard('It’s a draw! Good game.');
        later(() => {
          if (!disposed && activeGame === game.id) finishGame(game.id, 50, 'The tic-tac-toe match was a draw!');
        }, 1800);
        return;
      }
      turn = turn === 'X' ? 'O' : 'X';
      renderBoard();
    });
  };


  const openBakery = () => {
    bakeryOrder = { base: '', frosting: '', topping: '' };
    const steps = [
      { key: 'base', title: 'Choose your cake', options: ['🍓 Strawberry', '🍫 Chocolate', '🍋 Lemon'] },
      { key: 'frosting', title: 'Add some frosting', options: ['🌸 Pink cream', '🍦 Vanilla', '🍇 Berry swirl'] },
      { key: 'topping', title: 'Finish with a topping', options: ['🍒 Cherries', '🌈 Sprinkles', '🍪 Cookie crumbs'] },
    ];
    let step = 0;
    const renderStep = () => {
      const current = steps[step];
      renderTownPanel('🧁', 'Sweet Bakery', 'Build a little cake, one choice at a time.',
        '<div class="duo-bakery-progress">Step ' + (step + 1) + ' of 3</div>' +
        '<h2 class="duo-pair-question">' + current.title + '</h2>' +
        '<div class="duo-bakery-options">' + current.options.map((option, index) =>
          '<button type="button" class="duo-bakery-choice" data-bakery-choice="' + index + '">' + option + '</button>'
        ).join('') + '</div>' +
        '<p class="duo-game-hint">Choose whichever looks yummiest!</p>');
    };
    const finishCake = () => {
      save.bakedCakes += 1;
      save.coins += 5;
      writeArcadeSave(save);
      renderTownPanel('🎂', 'Your cake is ready!', 'A fresh little creation from Pip & Mochi Bakery.',
        '<div class="duo-cake-preview"><span>' + bakeryOrder.base.split(' ')[0] + '</span><span>' + bakeryOrder.frosting.split(' ')[0] + '</span><span>' + bakeryOrder.topping.split(' ')[0] + '</span><strong>Made with care!</strong></div>' +
        '<p class="duo-town-message">You earned 5 town coins. Cakes made: ' + save.bakedCakes + '.</p>' +
        '<button type="button" class="duo-primary-btn" data-action="bakery-again">Bake another cake</button>');
    };
    renderStep();
    const bakeryHandler = (event) => {
      const choice = event.target.closest('[data-bakery-choice]');
      if (!choice) return;
      const option = steps[step].options[Number(choice.dataset.bakeryChoice)];
      bakeryOrder[steps[step].key] = option;
      step += 1;
      if (step < steps.length) renderStep();
      else finishCake();
    };
    container.addEventListener('click', bakeryHandler);
    listeners.push(() => container.removeEventListener('click', bakeryHandler));
  };

  const openHome = () => {
    const decor = [
      { key: 'sofa', title: 'Sofa', options: ['Cloud Sofa', 'Peach Loveseat', 'Mint Beanbag'], icons: ['🛋️', '🛋️', '🪑'] },
      { key: 'lamp', title: 'Lamp', options: ['Star Lamp', 'Moon Lamp', 'Rainbow Lamp'], icons: ['🌟', '🌙', '🌈'] },
      { key: 'plant', title: 'Plant', options: ['Moonflower', 'Tiny Cactus', 'Sunflower'], icons: ['🌷', '🌵', '🌻'] },
      { key: 'wall', title: 'Wall', options: ['Lavender Sky', 'Peach Sunset', 'Mint Meadow'], icons: ['💜', '🌅', '🌿'] },
    ];
    const render = () => {
      renderTownPanel('🏡', 'Cozy Home', 'Give your little home a look that feels just right.',
        '<div class="duo-home-room">' +
          '<div class="duo-home-window">☁️　☀️　☁️</div>' +
          '<div class="duo-home-friends">🦊　🐰</div>' +
          '<div class="duo-home-furniture">' + escapeHtml(save.home.sofa) + ' · ' + escapeHtml(save.home.lamp) + '</div>' +
          '<div class="duo-home-plant">' + escapeHtml(save.home.plant) + '</div>' +
        '</div>' +
        decor.map((group) =>
          '<div class="duo-decor-group"><h3>' + group.title + '</h3><div class="duo-decor-options">' +
          group.options.map((option, index) =>
            '<button type="button" class="duo-decor-option ' + (save.home[group.key] === option ? 'is-selected' : '') + '" data-decor-key="' + group.key + '" data-decor-value="' + option + '">' +
              '<span>' + group.icons[index] + '</span><small>' + option + '</small>' +
            '</button>'
          ).join('') + '</div></div>'
        ).join('') +
        '<p class="duo-game-hint">Decorations are free to rearrange. Your room saves automatically.</p>');
    };
    render();
    const homeHandler = (event) => {
      const button = event.target.closest('[data-decor-key]');
      if (!button) return;
      const key = button.dataset.decorKey;
      if (!Object.prototype.hasOwnProperty.call(save.home, key)) return;
      save.home[key] = button.dataset.decorValue;
      writeArcadeSave(save);
      render();
    };
    container.addEventListener('click', homeHandler);
    listeners.push(() => container.removeEventListener('click', homeHandler));
  };

  const openBoutique = () => {
    const render = (notice = '') => {
      renderTownPanel('👒', 'Style Boutique', 'Collect a new look using coins you earn from games.',
        (notice ? '<div class="duo-notice">' + escapeHtml(notice) + '</div>' : '') +
        '<div class="duo-outfit-stage"><span>🦊</span><span>🐰</span><small>Current style: ' + escapeHtml(OUTFITS.find((outfit) => outfit.id === save.outfit)?.name || 'Cozy Knit') + '</small></div>' +
        '<div class="duo-outfit-grid">' + OUTFITS.map((outfit) => {
          const owned = save.ownedOutfits.includes(outfit.id);
          const selected = save.outfit === outfit.id;
          return '<div class="duo-outfit-card ' + (selected ? 'is-selected' : '') + '">' +
            '<span class="duo-outfit-icon">' + outfit.icon + '</span><strong>' + outfit.name + '</strong>' +
            '<small>' + (owned ? (selected ? 'Currently wearing' : 'Owned') : '🪙 ' + outfit.price + ' coins') + '</small>' +
            '<button type="button" class="duo-primary-btn" data-outfit="' + outfit.id + '">' + (selected ? 'Wearing' : owned ? 'Wear this' : 'Unlock outfit') + '</button>' +
          '</div>';
        }).join('') + '</div>');
    };
    render();
    const boutiqueHandler = (event) => {
      const button = event.target.closest('[data-outfit]');
      if (!button) return;
      const outfit = OUTFITS.find((item) => item.id === button.dataset.outfit);
      if (!outfit) return;
      if (!save.ownedOutfits.includes(outfit.id)) {
        if (save.coins < outfit.price) {
          render('You need ' + (outfit.price - save.coins) + ' more coins for this outfit.');
          return;
        }
        save.coins -= outfit.price;
        save.ownedOutfits.push(outfit.id);
      }
      save.outfit = outfit.id;
      writeArcadeSave(save);
      render('Pip and Mochi are ready for a new adventure!');
    };
    container.addEventListener('click', boutiqueHandler);
    listeners.push(() => container.removeEventListener('click', boutiqueHandler));
  };

  const openGarden = () => {
    const now = new Date();
    const todayKey = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const claimedToday = () => save.gardenClaimDate === todayKey;
    gardenStars = shuffle(Array.from({ length: 12 }, (_, index) => index));
    gardenFound = 0;
    const targetSlots = new Set(gardenStars.slice(0, 5));
    const opened = new Set();
    const render = () => {
      renderTownPanel('🌷', 'Star Garden', claimedToday()
        ? 'The garden is blooming. You have already collected today’s little star gift.'
        : 'Find the five hidden stars among the flower pots.',
        (claimedToday() ? '' : '<div class="duo-score-line"><span>Stars found: <strong id="duo-garden-count">' + gardenFound + ' / 5</strong></span><span>🌼 Garden hunt</span></div>') +
        (claimedToday() ? '<div class="duo-garden-celebration">🌷 ⭐ 🌼</div>' : '<div class="duo-garden-grid">' + Array.from({ length: 12 }, (_, index) => {
          const isOpen = opened.has(index);
          const found = isOpen && targetSlots.has(index);
          return '<button type="button" class="duo-garden-pot ' + (found ? 'is-found' : isOpen ? 'is-empty' : '') + '" data-garden-pot="' + index + '" ' + (isOpen ? 'disabled' : '') + '>' + (found ? '⭐' : isOpen ? '🌱' : '🪴') + '</button>';
        }).join('') + '</div>') +
        (claimedToday() ? '<p class="duo-game-hint">Come back tomorrow for another garden surprise.</p>' : '<p class="duo-game-hint">Tap a pot to check beneath it.</p>'));
    };
    render();
    const gardenHandler = (event) => {
      const button = event.target.closest('[data-garden-pot]');
      if (!button || claimedToday()) return;
      const index = Number(button.dataset.gardenPot);
      if (opened.has(index)) return;
      opened.add(index);
      if (targetSlots.has(index)) gardenFound += 1;
      if (gardenFound >= 5) {
        save.gardenClaimDate = todayKey;
        save.coins += 10;
        writeArcadeSave(save);
        renderTownPanel('🌟', 'Garden treasure found!', 'You found every hidden star. The garden says thank you!',
          '<div class="duo-garden-celebration">🌷 ⭐ 🌼 ⭐ 🌷</div><p class="duo-town-message">You earned 10 town coins.</p><button type="button" class="duo-primary-btn" data-action="town">Back to town</button>');
      } else {
        render();
      }
    };
    container.addEventListener('click', gardenHandler);
    listeners.push(() => container.removeEventListener('click', gardenHandler));
  };

  const startBeachVolley = (game) => {
    beachRound = 0;
    beachScores = { 1: 0, 2: 0 };
    beachNames = { 1: 'Player 1', 2: 'Player 2' };
    let side = 0;
    let currentTurn = 1;
    const winds = ['← Left', '↑ Centre', '→ Right'];
    let target = Math.floor(Math.random() * 3);
    const render = () => {
      const done = beachRound >= 10;
      const status = done
        ? '<div class="duo-pair-result"><span class="duo-kicker">BEACH RALLY COMPLETE</span><h2>' + (beachScores[1] === beachScores[2] ? 'A sunny tie!' : escapeHtml(beachScores[1] > beachScores[2] ? beachNames[1] : beachNames[2]) + ' wins the rally!') + '</h2>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(beachNames[1]) + '</span><strong>' + beachScores[1] + '</strong></div>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(beachNames[2]) + '</span><strong>' + beachScores[2] + '</strong></div>' +
          '<button type="button" class="duo-primary-btn" data-beach-finish>Save match</button></div>'
        : '<div class="duo-score-line"><span>Rally: <strong>' + (beachRound + 1) + ' / 10</strong></span><span>' + escapeHtml(beachNames[1]) + ': ' + beachScores[1] + ' · ' + escapeHtml(beachNames[2]) + ': ' + beachScores[2] + '</span></div>' +
          '<div class="duo-beach-scene"><div class="duo-beach-sun">☀️</div><div class="duo-beach-ball">🏐</div><div class="duo-beach-net"></div></div>' +
          '<div class="duo-pair-turn"><span class="duo-kicker">PLAYER ' + currentTurn + '’S TURN</span><strong>' + escapeHtml(beachNames[currentTurn]) + '</strong><p>Wind direction: ' + winds[target] + '. Choose the matching direction to keep the ball in play.</p></div>' +
          '<div class="duo-beach-actions">' + winds.map((label, index) => '<button type="button" class="duo-pair-option" data-beach-hit="' + index + '">' + label + '</button>').join('') + '</div>';
      renderTownPanel('🏐', 'Beach Ball Rally', 'A friendly two-player challenge on the sunny boardwalk.',
        done ? status :
          '<div class="duo-pair-setup"><label>Player 1<input id="duo-beach-p1" maxlength="18" value="' + escapeHtml(beachNames[1]) + '"></label><label>Player 2<input id="duo-beach-p2" maxlength="18" value="' + escapeHtml(beachNames[2]) + '"></label><button type="button" class="duo-primary-btn" data-beach-start>Start rally</button></div>');
      if (!done && beachRound > 0) {
        container.querySelector('.duo-game-area').innerHTML = status;
      }
    };
    render();
    const beachHandler = (event) => {
      if (event.target.closest('[data-beach-start]')) {
        beachNames = {
          1: container.querySelector('#duo-beach-p1').value.trim().slice(0, 18) || 'Player 1',
          2: container.querySelector('#duo-beach-p2').value.trim().slice(0, 18) || 'Player 2',
        };
        beachRound = 0;
        currentTurn = 1;
        target = Math.floor(Math.random() * 3);
        render();
        const area = container.querySelector('.duo-game-area');
        area.innerHTML = '<div class="duo-score-line"><span>Rally: <strong>1 / 10</strong></span><span>' + escapeHtml(beachNames[1]) + ': 0 · ' + escapeHtml(beachNames[2]) + ': 0</span></div>' +
          '<div class="duo-beach-scene"><div class="duo-beach-sun">☀️</div><div class="duo-beach-ball">🏐</div><div class="duo-beach-net"></div></div>' +
          '<div class="duo-pair-turn"><span class="duo-kicker">PLAYER 1’S TURN</span><strong>' + escapeHtml(beachNames[1]) + '</strong><p>Wind direction: ' + winds[target] + '. Choose the matching direction.</p></div>' +
          '<div class="duo-beach-actions">' + winds.map((label, index) => '<button type="button" class="duo-pair-option" data-beach-hit="' + index + '">' + label + '</button>').join('') + '</div>';
        return;
      }
      if (event.target.closest('[data-beach-finish]')) {
        finishGame(game.id, Math.max(beachScores[1], beachScores[2]) * 20, beachNames[1] + ': ' + beachScores[1] + ', ' + beachNames[2] + ': ' + beachScores[2] + '.');
        return;
      }
      const hit = event.target.closest('[data-beach-hit]');
      if (!hit || beachRound >= 10) return;
      if (Number(hit.dataset.beachHit) === target) beachScores[currentTurn] += 1;
      beachRound += 1;
      if (beachRound < 10) {
        currentTurn = currentTurn === 1 ? 2 : 1;
        target = Math.floor(Math.random() * 3);
      }
      const area = container.querySelector('.duo-game-area');
      if (beachRound >= 10) {
        area.innerHTML =
          '<div class="duo-pair-result"><span class="duo-kicker">BEACH RALLY COMPLETE</span><h2>' + (beachScores[1] === beachScores[2] ? 'A sunny tie!' : escapeHtml(beachScores[1] > beachScores[2] ? beachNames[1] : beachNames[2]) + ' wins the rally!') + '</h2>' +
          '<div class="duo-pair-score-row"><span>' + escapeHtml(beachNames[1]) + '</span><strong>' + beachScores[1] + '</strong></div><div class="duo-pair-score-row"><span>' + escapeHtml(beachNames[2]) + '</span><strong>' + beachScores[2] + '</strong></div>' +
          '<button type="button" class="duo-primary-btn" data-beach-finish>Save match</button></div>';
        return;
      }
      area.innerHTML =
        '<div class="duo-score-line"><span>Rally: <strong>' + (beachRound + 1) + ' / 10</strong></span><span>' + escapeHtml(beachNames[1]) + ': ' + beachScores[1] + ' · ' + escapeHtml(beachNames[2]) + ': ' + beachScores[2] + '</span></div>' +
        '<div class="duo-beach-scene"><div class="duo-beach-sun">☀️</div><div class="duo-beach-ball">🏐</div><div class="duo-beach-net"></div></div>' +
        '<div class="duo-pair-turn"><span class="duo-kicker">PLAYER ' + currentTurn + '’S TURN</span><strong>' + escapeHtml(beachNames[currentTurn]) + '</strong><p>Wind direction: ' + winds[target] + '. Choose the matching direction.</p></div>' +
        '<div class="duo-beach-actions">' + winds.map((label, index) => '<button type="button" class="duo-pair-option" data-beach-hit="' + index + '">' + label + '</button>').join('') + '</div>';
    };
    container.addEventListener('click', beachHandler);
    listeners.push(() => container.removeEventListener('click', beachHandler));
  };

  const openLocation = (location) => {
    if (location === 'arcade') renderHub();
    else if (location === 'bakery') openBakery();
    else if (location === 'home') openHome();
    else if (location === 'boutique') openBoutique();
    else if (location === 'garden') openGarden();
    else if (location === 'beach') startGame('beach-volley');
    else if (location === 'snack-quest' && typeof onOpenSnackQuest === 'function') onOpenSnackQuest();
  };

  const handleRootClick = (event) => {
    const button = event.target.closest('button');
    if (!button || !container.contains(button)) return;
    if (button.dataset.location) {
      stopGame();
      openLocation(button.dataset.location);
      return;
    }
    if (button.dataset.game) {
      startGame(button.dataset.game);
      return;
    }
    if (button.dataset.action === 'explore-3d') {
      stopGame();
      if (typeof onExplore3DTown === 'function') onExplore3DTown();
    } else if (button.dataset.action === 'town') {
      stopGame();
      renderTown();
    } else if (button.dataset.action === 'hub') {
      stopGame();
      renderHub();
    } else if (button.dataset.action === 'bakery-again') {
      openBakery();
    } else if (button.dataset.action === 'exit') {
      stopGame();
      if (typeof onExitToHeartverse === 'function') onExitToHeartverse();
    }
  };

  container.addEventListener('click', handleRootClick);
  if (initialLocation) openLocation(initialLocation);
  else renderTown();

  return () => {
    if (disposed) return;
    disposed = true;
    stopGame();
    container.removeEventListener('click', handleRootClick);
    container.innerHTML = '';
  };
}
