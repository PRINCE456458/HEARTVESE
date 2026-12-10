import { addCozyTownCoins } from './duo-arcade.js';

const SAVE_KEY = 'heartverse_pip_mochi_3d_v1';
const ARCADE_KEY = 'heartverse_cozy_arcade_v1';

const LOCATIONS = [
  { id: 'arcade', title: 'Game Hall', sign: 'GAME HALL', icon: '🎮', x: 0, z: -12, color: 0x9a83dc, roof: 0x7359b5, radius: 4.2 },
  { id: 'bakery', title: 'Sweet Bakery', sign: 'SWEET BAKERY', icon: '🧁', x: -12, z: -5, color: 0xf3b5bd, roof: 0xd98d9f, radius: 4.2 },
  { id: 'boutique', title: 'Style Boutique', sign: 'STYLE BOUTIQUE', icon: '👒', x: 12, z: -5, color: 0xb9a8ee, roof: 0x8e78ce, radius: 4.2 },
  { id: 'home', title: 'Cozy Home', sign: 'COZY HOME', icon: '🏡', x: -12, z: 8, color: 0x9ed8bd, roof: 0x70b798, radius: 4.2 },
  { id: 'garden', title: 'Star Garden', sign: 'STAR GARDEN', icon: '🌷', x: 12, z: 8, color: 0xf0d58f, roof: 0xd5b56b, radius: 4.2 },
  { id: 'beach', title: 'Sunny Beach', sign: 'SUNNY BEACH', icon: '🏖️', x: 0, z: 15, color: 0xf4d59a, roof: 0xe6b96d, radius: 4.8 },
];

const STAR_SPOTS = [
  [-16, -13], [15, -13], [-17, 2], [17, 2], [-5, 14], [5, 8], [5, -3], [-5, -3], [0, 4],
];

function loadWorldSave() {
  const fallback = { character: 'pip', x: 0, z: 2, collected: [] };
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      character: parsed.character === 'mochi' ? 'mochi' : 'pip',
      x: Number.isFinite(Number(parsed.x)) ? Math.max(-19, Math.min(19, Number(parsed.x))) : fallback.x,
      z: Number.isFinite(Number(parsed.z)) ? Math.max(-17, Math.min(17, Number(parsed.z))) : fallback.z,
      collected: Array.isArray(parsed.collected) ? parsed.collected.filter((id) => Number.isInteger(id) && id >= 0 && id < STAR_SPOTS.length) : [],
    };
  } catch {
    return fallback;
  }
}

function saveWorld(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    console.warn('3D town progress could not be saved:', error);
  }
}

function getCoinCount() {
  try {
    const data = JSON.parse(localStorage.getItem(ARCADE_KEY) || '{}');
    return Math.max(0, Number(data.coins) || 0);
  } catch {
    return 0;
  }
}

let threeLoadPromise = null;

function loadThreeGlobal() {
  if (window.THREE?.WebGLRenderer) return Promise.resolve(window.THREE);
  if (threeLoadPromise) return threeLoadPromise;

  const sources = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
  ];

  threeLoadPromise = new Promise((resolve, reject) => {
    let sourceIndex = 0;
    const tryNext = () => {
      if (window.THREE?.WebGLRenderer) {
        resolve(window.THREE);
        return;
      }
      if (sourceIndex >= sources.length) {
        reject(new Error('The 3D library could not load. Check your internet connection and retry.'));
        return;
      }

      const script = document.createElement('script');
      script.src = sources[sourceIndex++];
      script.async = true;
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        script.onload = null;
        script.onerror = null;
        if (ok && window.THREE?.WebGLRenderer) {
          resolve(window.THREE);
          return;
        }
        script.remove();
        tryNext();
      };
      const timeoutId = window.setTimeout(() => finish(false), 7000);
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    };
    tryNext();
  }).catch((error) => {
    threeLoadPromise = null;
    throw error;
  });

  return threeLoadPromise;
}

function createMaterial(THREE, color, roughness = 0.82) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function addMesh(THREE, parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function createSign(THREE, text, background = '#fff7fb', foreground = '#594766') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(90,65,105,.18)';
  context.lineWidth = 8;
  context.strokeRect(4, 4, 504, 120);
  context.fillStyle = foreground;
  context.font = '800 42px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 65, 470);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.8, 0.95, 1);
  return sprite;
}

function createBuilding(THREE, scene, location) {
  const group = new THREE.Group();
  group.position.set(location.x, 0, location.z);

  const platform = createMaterial(THREE, 0xf4eadf);
  const wall = createMaterial(THREE, location.color);
  const roof = createMaterial(THREE, location.roof);
  const trim = createMaterial(THREE, 0xfff5ed);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ad9e9, roughness: 0.28, metalness: 0.08 });
  const doorMat = createMaterial(THREE, 0x8d6d79);

  addMesh(THREE, group, new THREE.BoxGeometry(6.3, 0.22, 5.7), platform, 0, 0.12, 0);
  addMesh(THREE, group, new THREE.BoxGeometry(4.8, 3.35, 4.25), wall, 0, 1.87, 0);
  const roofMesh = addMesh(THREE, group, new THREE.ConeGeometry(3.75, 1.75, 4), roof, 0, 4.42, 0);
  roofMesh.rotation.y = Math.PI / 4;

  addMesh(THREE, group, new THREE.BoxGeometry(0.9, 1.55, 0.13), doorMat, 0, 0.93, 2.19);
  addMesh(THREE, group, new THREE.BoxGeometry(0.92, 0.12, 0.18), trim, 0, 1.75, 2.2);
  for (const side of [-1, 1]) {
    addMesh(THREE, group, new THREE.BoxGeometry(0.95, 0.95, 0.12), trim, side * 1.45, 2.18, 2.18);
    addMesh(THREE, group, new THREE.BoxGeometry(0.72, 0.72, 0.08), glass, side * 1.45, 2.18, 2.26);
  }

  const sign = createSign(THREE, location.sign);
  sign.position.set(0, 5.42, 0.18);
  group.add(sign);

  if (location.id === 'bakery') {
    addMesh(THREE, group, new THREE.TorusGeometry(0.35, 0.09, 8, 18), createMaterial(THREE, 0xfff2d7), 0, 3.1, 2.27);
  } else if (location.id === 'boutique') {
    addMesh(THREE, group, new THREE.SphereGeometry(0.25, 12, 10), createMaterial(THREE, 0xffe08a), 0, 3.12, 2.27);
  } else if (location.id === 'garden') {
    for (let i = 0; i < 3; i += 1) {
      const flower = addMesh(THREE, group, new THREE.SphereGeometry(0.13, 10, 8), createMaterial(THREE, [0xffb7cf, 0xffe08a, 0xc8b5f5][i]), -0.45 + i * 0.45, 3.12, 2.3);
      flower.scale.set(1, 1.25, 0.55);
    }
  }
  scene.add(group);
  return group;
}

function addTree(THREE, scene, x, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  addMesh(THREE, group, new THREE.CylinderGeometry(0.16 * scale, 0.23 * scale, 1.25 * scale, 8),
    createMaterial(THREE, 0x9a735b), 0, 0.62 * scale, 0);
  const foliage = createMaterial(THREE, 0x82bd91);
  const crown = addMesh(THREE, group, new THREE.SphereGeometry(0.82 * scale, 12, 10), foliage, 0, 1.62 * scale, 0);
  crown.scale.set(1, 1.06, 0.95);
  addMesh(THREE, group, new THREE.SphereGeometry(0.54 * scale, 10, 8), createMaterial(THREE, 0xa2d2a0),
    -0.38 * scale, 1.78 * scale, 0.06 * scale);
  scene.add(group);
}

function createMascot(THREE, kind, outfit = 'cozy') {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  const fox = kind === 'pip';
  const mainColor = createMaterial(THREE, fox ? 0xe99a58 : 0xf4f0f2);
  const lightColor = createMaterial(THREE, fox ? 0xffe4c7 : 0xffffff);
  const innerEar = createMaterial(THREE, fox ? 0xf4a2a7 : 0xf3a9c4);
  const dark = createMaterial(THREE, 0x443747, 0.45);
  const nose = createMaterial(THREE, fox ? 0x5e4036 : 0xd58b9e);
  const outfitColors = {
    cozy: 0x9d84ca,
    garden: 0x74b99a,
    starlight: 0x7d9fe0,
    beach: 0xe9b66d,
    party: 0xe78eaf,
  };
  const scarf = createMaterial(THREE, outfitColors[outfit] || outfitColors.cozy);

  const sphere = (material, x, y, z, sx, sy, sz, parent = bob) => {
    const mesh = addMesh(THREE, parent, new THREE.SphereGeometry(1, 18, 14), material, x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };

  sphere(mainColor, 0, 0.62, 0, 0.43, 0.53, 0.34);
  sphere(scarf, 0, 0.97, 0.08, 0.39, 0.13, 0.32);
  sphere(mainColor, 0, 1.37, 0.02, fox ? 0.46 : 0.43, 0.42, 0.39);

  if (fox) {
    const earL = addMesh(THREE, bob, new THREE.ConeGeometry(0.19, 0.58, 6), mainColor, -0.26, 1.83, 0.01);
    const earR = addMesh(THREE, bob, new THREE.ConeGeometry(0.19, 0.58, 6), mainColor, 0.26, 1.83, 0.01);
    earL.rotation.z = -0.16;
    earR.rotation.z = 0.16;
    sphere(innerEar, -0.26, 1.8, 0.14, 0.09, 0.22, 0.04);
    sphere(innerEar, 0.26, 1.8, 0.14, 0.09, 0.22, 0.04);
    const tail = sphere(mainColor, 0, 0.56, -0.48, 0.25, 0.26, 0.53, bob);
    tail.rotation.x = -0.35;
    sphere(lightColor, 0, 0.54, -0.86, 0.17, 0.18, 0.2);
  } else {
    const earL = sphere(mainColor, -0.23, 1.82, -0.01, 0.14, 0.48, 0.13);
    const earR = sphere(mainColor, 0.23, 1.82, -0.01, 0.14, 0.48, 0.13);
    earL.rotation.z = -0.13;
    earR.rotation.z = 0.13;
    sphere(innerEar, -0.23, 1.83, 0.105, 0.07, 0.34, 0.035);
    sphere(innerEar, 0.23, 1.83, 0.105, 0.07, 0.34, 0.035);
    sphere(lightColor, 0, 0.42, -0.38, 0.2, 0.2, 0.2);
  }

  sphere(lightColor, 0, 1.22, 0.34, 0.24, 0.17, 0.13);
  sphere(nose, 0, 1.28, 0.465, 0.07, 0.055, 0.04);
  for (const side of [-1, 1]) {
    sphere(dark, side * 0.16, 1.43, 0.355, 0.055, 0.075, 0.045);
    sphere(createMaterial(THREE, 0xffffff), side * 0.175, 1.46, 0.394, 0.018, 0.023, 0.015);
    sphere(mainColor, side * 0.25, 0.2, 0.04, 0.15, 0.2, 0.16);
  }

  const label = createSign(THREE, fox ? 'PIP' : 'MOCHI', fox ? '#fff0dc' : '#f0edff', '#594766');
  label.scale.set(1.3, 0.36, 1);
  label.position.set(0, 2.48, 0);
  bob.add(label);
  return { group: root, bob };
}

function buildWorld(THREE, scene) {
  const grass = createMaterial(THREE, 0xa8d7a6);
  const path = createMaterial(THREE, 0xe8ddcf);
  const pathEdge = createMaterial(THREE, 0xd7c7b8);
  const sand = createMaterial(THREE, 0xf2dca8);
  const water = new THREE.MeshStandardMaterial({ color: 0x8ccddd, roughness: 0.45, metalness: 0.02 });

  addMesh(THREE, scene, new THREE.PlaneGeometry(48, 44), grass, 0, -0.18, 0).rotation.x = -Math.PI / 2;
  addMesh(THREE, scene, new THREE.PlaneGeometry(52, 10), sand, 0, -0.12, 18).rotation.x = -Math.PI / 2;
  addMesh(THREE, scene, new THREE.PlaneGeometry(60, 18), water, 0, -0.16, 28).rotation.x = -Math.PI / 2;

  const addPath = (width, length, x, z, rotation = 0) => {
    const edge = addMesh(THREE, scene, new THREE.BoxGeometry(width + 0.32, 0.09, length + 0.32), pathEdge, x, -0.08, z);
    const surface = addMesh(THREE, scene, new THREE.BoxGeometry(width, 0.1, length), path, x, -0.025, z);
    edge.rotation.y = rotation;
    surface.rotation.y = rotation;
  };
  addPath(4.2, 38, 0, 0);
  addPath(42, 4.2, 0, -1.2);
  addPath(3.4, 13, -7.5, -6.3);
  addPath(3.4, 13, 7.5, -6.3);
  addPath(3.4, 13, -7.5, 7);
  addPath(3.4, 13, 7.5, 7);
  addPath(8, 3.2, 0, 15.5);

  const parkRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.14, 8, 48),
    createMaterial(THREE, 0xf4eee1)
  );
  parkRing.rotation.x = Math.PI / 2;
  parkRing.position.set(0, 0.04, 4);
  scene.add(parkRing);
  addMesh(THREE, scene, new THREE.CylinderGeometry(1.05, 1.2, 0.32, 24),
    createMaterial(THREE, 0x9dcfd0), 0, 0.15, 4);
  addMesh(THREE, scene, new THREE.SphereGeometry(0.55, 16, 12),
    createMaterial(THREE, 0xb8e5e4), 0, 0.6, 4);

  LOCATIONS.forEach((location) => {
    if (location.id === 'beach') {
      const kiosk = new THREE.Group();
      kiosk.position.set(location.x, 0, location.z);
      addMesh(THREE, kiosk, new THREE.BoxGeometry(3.7, 1.8, 2.4), createMaterial(THREE, 0xffd7a0), 0, 0.9, 0);
      addMesh(THREE, kiosk, new THREE.ConeGeometry(2.5, 0.85, 8), createMaterial(THREE, 0xf09b9e), 0, 2.15, 0);
      const sign = createSign(THREE, 'BEACH CLUB', '#fff2d7', '#7d5e65');
      sign.scale.set(2.7, 0.7, 1);
      sign.position.set(0, 3.05, 0.1);
      kiosk.add(sign);
      scene.add(kiosk);
      return;
    }
    createBuilding(THREE, scene, location);
  });

  const treeSpots = [
    [-20, -17], [-17, -10], [18, -16], [20, -8], [-20, 8], [-18, 15],
    [19, 12], [20, 17], [-5, -18], [6, -18], [-5, 12], [6, 11],
  ];
  treeSpots.forEach((spot, index) => addTree(THREE, scene, spot[0], spot[1], index % 3 === 0 ? 1.12 : 0.88));

  const flowerColors = [0xffb5ca, 0xffe18d, 0xc8b7f3, 0xffffff];
  for (let i = 0; i < 34; i += 1) {
    const x = -18 + Math.random() * 36;
    const z = -16 + Math.random() * 31;
    const tooNear = LOCATIONS.some((loc) => Math.hypot(x - loc.x, z - loc.z) < 4.1);
    if (tooNear || Math.abs(x) < 2.8 || Math.abs(z + 1.2) < 2.8) continue;
    const flower = addMesh(THREE, scene, new THREE.SphereGeometry(0.12, 8, 7),
      createMaterial(THREE, flowerColors[i % flowerColors.length]), x, 0.14, z);
    flower.scale.set(1, 1.25, 1);
  }

  for (let i = 0; i < 4; i += 1) {
    const umbrella = new THREE.Group();
    umbrella.position.set(-7 + i * 4.6, 0, 18 + (i % 2) * 1.1);
    addMesh(THREE, umbrella, new THREE.CylinderGeometry(0.045, 0.045, 2.2, 8),
      createMaterial(THREE, 0xfff5e7), 0, 1.1, 0);
    const canopy = addMesh(THREE, umbrella, new THREE.ConeGeometry(1.25, 0.48, 12),
      createMaterial(THREE, [0xf29bb2, 0x9f92dc, 0xf3cf83, 0x8ecbb3][i]), 0, 2.25, 0);
    canopy.rotation.x = Math.PI;
    scene.add(umbrella);
  }

  return STAR_SPOTS.map((spot, id) => {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd66e, emissive: 0x805318, emissiveIntensity: 0.42, roughness: 0.35 })
    );
    star.position.set(spot[0], 0.95, spot[1]);
    star.rotation.set(0.2, 0.3, 0.1);
    star.userData.starId = id;
    scene.add(star);
    return star;
  });
}

export function mountCozyTown3D(container, ctx = {}) {
  const {
    player = {},
    onVisit = () => {},
    onExitToPlayhouse = () => {},
    onExitToHeartverse = () => {},
    showToast = () => {},
  } = ctx;

  const save = loadWorldSave();
  let disposed = false;
  let renderer = null;
  let scene = null;
  let camera = null;
  let frameId = 0;
  let resizeObserver = null;
  let lastFrame = 0;
  let playerModel = null;
  let companionModel = null;
  let pipModel = null;
  let mochiModel = null;
  let stars = [];
  let nearbyLocation = null;
  let runHeld = false;
  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  const removers = [];

  container.innerHTML =
    '<div class="ct3d-shell">' +
      '<canvas id="ct3d-canvas" aria-label="Pip and Mochi three-dimensional town"></canvas>' +
      '<div class="ct3d-hud">' +
        '<div class="ct3d-topbar">' +
          '<div class="ct3d-brand-panel">' +
            '<button id="ct3d-back" class="ct3d-nav-btn" type="button">← Playhouse</button>' +
            '<div><strong>Cozy Town 3D</strong><small>Walk around with your little companion</small></div>' +
          '</div>' +
          '<div class="ct3d-right-panel">' +
            '<div class="ct3d-coins">🪙 <span id="ct3d-coins-count">' + getCoinCount() + '</span> coins</div>' +
            '<button id="ct3d-home" class="ct3d-nav-btn ct3d-home-btn" type="button">Heartverse</button>' +
          '</div>' +
        '</div>' +
        '<div class="ct3d-character-picker" aria-label="Choose your character">' +
          '<span>Play as</span>' +
          '<button type="button" data-character="pip">🦊 Pip</button>' +
          '<button type="button" data-character="mochi">🐰 Mochi</button>' +
        '</div>' +
        '<div id="ct3d-visit-prompt" class="ct3d-visit-prompt is-hidden">' +
          '<span id="ct3d-visit-label">Visit place</span>' +
          '<button id="ct3d-visit" type="button">Visit ↗ <kbd>E</kbd></button>' +
        '</div>' +
        '<div class="ct3d-controls-hint">WASD / Arrows · Shift to run · E to visit · Collect the golden stars</div>' +
        '<div class="ct3d-mobile-controls">' +
          '<div id="ct3d-joystick" class="ct3d-joystick" aria-label="Move joystick"><span id="ct3d-joystick-knob"></span></div>' +
          '<div class="ct3d-mobile-actions">' +
            '<button id="ct3d-run" type="button">RUN</button>' +
            '<button id="ct3d-mobile-visit" type="button">VISIT</button>' +
          '</div>' +
        '</div>' +
        '<div id="ct3d-status" class="ct3d-status" aria-live="polite">A little town is waking up…</div>' +
      '</div>' +
      '<div id="ct3d-loading" class="ct3d-loading"><div class="ct3d-loader-orb">✦</div><strong>Building your little world…</strong><span>Preparing the town, shops and tiny friends</span></div>' +
    '</div>';

  const canvas = container.querySelector('#ct3d-canvas');
  const loading = container.querySelector('#ct3d-loading');
  const status = container.querySelector('#ct3d-status');
  const prompt = container.querySelector('#ct3d-visit-prompt');
  const visitLabel = container.querySelector('#ct3d-visit-label');
  const coinsCount = container.querySelector('#ct3d-coins-count');
  const knob = container.querySelector('#ct3d-joystick-knob');
  const joystickZone = container.querySelector('#ct3d-joystick');

  const listen = (target, type, handler, options) => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    removers.push(() => target.removeEventListener(type, handler, options));
  };

  const announce = (message) => {
    if (status) status.textContent = message;
  };

  const visitCurrent = () => {
    if (!nearbyLocation || disposed) return;
    const location = nearbyLocation;
    saveWorld({ ...save, x: playerModel?.group.position.x ?? save.x, z: playerModel?.group.position.z ?? save.z });
    onVisit(location.id);
  };

  listen(container.querySelector('#ct3d-back'), 'click', onExitToPlayhouse);
  listen(container.querySelector('#ct3d-home'), 'click', onExitToHeartverse);
  listen(container.querySelector('#ct3d-visit'), 'click', visitCurrent);
  listen(container.querySelector('#ct3d-mobile-visit'), 'click', visitCurrent);
  listen(container.querySelector('#ct3d-run'), 'click', () => {
    runHeld = !runHeld;
    container.querySelector('#ct3d-run')?.classList.toggle('is-active', runHeld);
  });

  container.querySelectorAll('[data-character]').forEach((button) => {
    listen(button, 'click', () => {
      if (!pipModel || !mochiModel) return;
      save.character = button.dataset.character === 'mochi' ? 'mochi' : 'pip';
      playerModel = save.character === 'pip' ? pipModel : mochiModel;
      companionModel = save.character === 'pip' ? mochiModel : pipModel;
      container.querySelectorAll('[data-character]').forEach((item) => {
        item.classList.toggle('is-selected', item.dataset.character === save.character);
      });
      saveWorld(save);
      announce((save.character === 'pip' ? 'Pip' : 'Mochi') + ' is leading the little adventure.');
    });
  });

  let joystickPointer = null;
  const resetJoystick = () => {
    joystick.x = 0;
    joystick.y = 0;
    joystickPointer = null;
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
  };
  const moveJoystick = (event) => {
    if (joystickPointer !== event.pointerId || !joystickZone) return;
    const rect = joystickZone.getBoundingClientRect();
    const radius = Math.max(20, rect.width * 0.34);
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, radius / length);
    const px = dx * scale;
    const py = dy * scale;
    joystick.x = px / radius;
    joystick.y = py / radius;
    if (knob) knob.style.transform = 'translate(calc(-50% + ' + px + 'px), calc(-50% + ' + py + 'px))';
  };
  listen(joystickZone, 'pointerdown', (event) => {
    joystickPointer = event.pointerId;
    joystickZone.setPointerCapture?.(event.pointerId);
    moveJoystick(event);
  });
  listen(joystickZone, 'pointermove', moveJoystick);
  listen(joystickZone, 'pointerup', resetJoystick);
  listen(joystickZone, 'pointercancel', resetJoystick);
  listen(joystickZone, 'lostpointercapture', resetJoystick);

  const handleKeyDown = (event) => {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'shift', 'e', 'escape'].includes(key)) {
      event.preventDefault();
    }
    keys.add(key);
    if (key === 'e') visitCurrent();
    if (key === 'escape') onExitToPlayhouse();
  };
  const handleKeyUp = (event) => keys.delete(event.key.toLowerCase());
  listen(window, 'keydown', handleKeyDown);
  listen(window, 'keyup', handleKeyUp);
  listen(window, 'blur', () => { keys.clear(); resetJoystick(); runHeld = false; });

  const showFailure = (message) => {
    if (disposed) return;
    loading.classList.add('is-error');
    loading.innerHTML =
      '<div class="ct3d-loader-orb">!</div><strong>3D town could not start</strong><span id="ct3d-error-message"></span>' +
      '<div class="ct3d-error-actions"><button id="ct3d-retry" type="button">Retry</button><button id="ct3d-error-back" type="button">Back to Playhouse</button></div>';
    const errorMessage = loading.querySelector('#ct3d-error-message');
    if (errorMessage) errorMessage.textContent = String(message || 'The graphics engine is unavailable.');
    const retry = loading.querySelector('#ct3d-retry');
    const back = loading.querySelector('#ct3d-error-back');
    listen(retry, 'click', () => {
      loading.classList.remove('is-error');
      loading.innerHTML = '<div class="ct3d-loader-orb">✦</div><strong>Building your little world…</strong><span>Preparing the town, shops and tiny friends</span>';
      loadThreeGlobal().then(startWorld).catch(showFailure);
    });
    listen(back, 'click', onExitToPlayhouse);
  };

  const startWorld = (THREE) => {
    if (disposed) return;
    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xb8dce9);
      scene.fog = new THREE.Fog(0xb8dce9, 28, 66);
      camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
      camera.position.set(0, 7, 11);

      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.setClearColor(0xb8dce9, 1);

      scene.add(new THREE.HemisphereLight(0xfff9ee, 0x789778, 1.22));
      const sun = new THREE.DirectionalLight(0xfff1d8, 1.05);
      sun.position.set(-12, 22, 12);
      scene.add(sun);

      stars = buildWorld(THREE, scene);
      stars.forEach((star, index) => { if (save.collected.includes(index)) star.visible = false; });
      pipModel = createMascot(THREE, 'pip');
      mochiModel = createMascot(THREE, 'mochi');
      scene.add(pipModel.group, mochiModel.group);

      const startX = Number(save.x) || 0;
      const startZ = Number(save.z) || 2;
      pipModel.group.position.set(startX - 0.72, 0, startZ);
      mochiModel.group.position.set(startX + 0.72, 0, startZ + 0.25);
      playerModel = save.character === 'mochi' ? mochiModel : pipModel;
      companionModel = save.character === 'mochi' ? pipModel : mochiModel;
      container.querySelectorAll('[data-character]').forEach((item) => {
        item.classList.toggle('is-selected', item.dataset.character === save.character);
      });

      const resize = () => {
        if (!renderer || !camera || disposed) return;
        const rect = container.getBoundingClientRect();
        const width = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
        const height = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      // Resize once after the browser has committed the visible screen layout.
      resize();
      window.requestAnimationFrame(() => {
        if (!disposed) resize();
      });
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);
      }
      // Keep the canvas fitted after viewport changes on both desktop and mobile.
      listen(window, 'resize', resize);

      const cameraTarget = new THREE.Vector3();
      const cameraDesired = new THREE.Vector3();
      const move = new THREE.Vector3();
      const starPositions = stars.map((star) => star.position.clone());
      const animate = (time) => {
        if (disposed || !renderer) return;
        frameId = window.requestAnimationFrame(animate);
        const dt = Math.min(0.045, Math.max(0.001, (time - (lastFrame || time)) / 1000));
        lastFrame = time;

        let x = 0;
        let z = 0;
        if (keys.has('a') || keys.has('arrowleft')) x -= 1;
        if (keys.has('d') || keys.has('arrowright')) x += 1;
        if (keys.has('w') || keys.has('arrowup')) z -= 1;
        if (keys.has('s') || keys.has('arrowdown')) z += 1;
        x += joystick.x;
        z += joystick.y;
        move.set(x, 0, z);
        const moving = move.lengthSq() > 0.025;
        if (moving) {
          move.normalize();
          const sprint = runHeld || keys.has('shift');
          const speed = sprint ? 6.2 : 3.7;
          playerModel.group.position.x = THREE.MathUtils.clamp(playerModel.group.position.x + move.x * speed * dt, -20, 20);
          playerModel.group.position.z = THREE.MathUtils.clamp(playerModel.group.position.z + move.z * speed * dt, -18, 18);
          playerModel.group.rotation.y = Math.atan2(move.x, move.z);
          playerModel.bob.position.y = 0.045 + Math.abs(Math.sin(time * (sprint ? 0.014 : 0.01))) * 0.085;
        } else {
          playerModel.bob.position.y = 0.035 + Math.sin(time * 0.0022) * 0.025;
        }

        const facing = playerModel.group.rotation.y;
        const followX = playerModel.group.position.x - Math.sin(facing) * 1.55;
        const followZ = playerModel.group.position.z - Math.cos(facing) * 1.55;
        companionModel.group.position.x += (followX - companionModel.group.position.x) * Math.min(1, dt * 4.2);
        companionModel.group.position.z += (followZ - companionModel.group.position.z) * Math.min(1, dt * 4.2);
        companionModel.group.rotation.y = Math.atan2(
          playerModel.group.position.x - companionModel.group.position.x,
          playerModel.group.position.z - companionModel.group.position.z
        );
        companionModel.bob.position.y = 0.035 + Math.sin(time * 0.002 + 1.2) * 0.035;

        nearbyLocation = null;
        let nearest = Infinity;
        LOCATIONS.forEach((location) => {
          const distance = Math.hypot(playerModel.group.position.x - location.x, playerModel.group.position.z - location.z);
          if (distance < location.radius && distance < nearest) {
            nearbyLocation = location;
            nearest = distance;
          }
        });
        if (nearbyLocation) {
          prompt.classList.remove('is-hidden');
          visitLabel.textContent = nearbyLocation.icon + ' ' + nearbyLocation.title;
        } else {
          prompt.classList.add('is-hidden');
        }

        stars.forEach((star, index) => {
          if (!star.visible) return;
          star.rotation.y += dt * 1.2;
          star.position.y = 0.95 + Math.sin(time * 0.002 + index) * 0.12;
          if (Math.hypot(playerModel.group.position.x - starPositions[index].x, playerModel.group.position.z - starPositions[index].z) < 0.95) {
            star.visible = false;
            save.collected.push(index);
            const total = addCozyTownCoins(3);
            coinsCount.textContent = String(total);
            saveWorld(save);
            announce('Golden star collected! +3 town coins');
            showToast('Golden star collected · +3 town coins');
          }
        });

        cameraDesired.set(playerModel.group.position.x, 6.8, playerModel.group.position.z + 8.8);
        camera.position.lerp(cameraDesired, Math.min(1, dt * 2.8));
        cameraTarget.set(playerModel.group.position.x, 0.9, playerModel.group.position.z - 0.5);
        camera.lookAt(cameraTarget);
        renderer.render(scene, camera);
      };

      loading.classList.add('is-hidden');
      announce('Welcome ' + (player.nickname || player.name || 'traveller') + '! Follow the path and explore.');
      frameId = window.requestAnimationFrame(animate);
    } catch (error) {
      console.error('3D town initialisation failed:', error);
      showFailure(error?.message || 'The browser could not create a 3D graphics context.');
    }
  };

  loadThreeGlobal().then(startWorld).catch((error) => showFailure(error?.message));

  return () => {
    if (disposed) return;
    disposed = true;
    if (frameId) window.cancelAnimationFrame(frameId);
    if (resizeObserver) resizeObserver.disconnect();
    removers.forEach((remove) => remove());
    if (renderer) {
      if (scene) {
        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose?.();
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => {
              if (material.map) material.map.dispose?.();
              material.dispose?.();
            });
          }
        });
      }
      renderer.dispose();
      renderer.forceContextLoss?.();
    }
    save.x = playerModel?.group.position.x ?? save.x;
    save.z = playerModel?.group.position.z ?? save.z;
    saveWorld(save);
    container.innerHTML = '';
  };
}
