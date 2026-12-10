/**
 * HEARTVERSE — Three.js 3D Galaxy Scene with Graceful 2D Canvas WebGL Fallback
 */

export class CosmosScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'none';
    this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.warpBoost = 0;
    this.rafId = null;
    this.accentColor = '#f4a7c1';
    this.init();
  }

  setAccentColor(hex) {
    if (!hex) return;
    this.accentColor = hex;
    if (this.mode === 'three' && this.accentPoints?.material) {
      this.accentPoints.material.color.set(hex);
    }
  }

  triggerWarp(strength = 1) {
    this.warpBoost = Math.max(this.warpBoost, strength);
  }

  init() {
    if (!this.canvas) return;
    this.bindEvents();

    if (window.THREE && this.canUseWebGL()) {
      try {
        this.initThree();
        return;
      } catch {
        // Fallback smoothly to 2D canvas
      }
    }
    this.initFallback2D();
  }

  canUseWebGL() {
    try {
      const testCanvas = document.createElement('canvas');
      return Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl'))
      );
    } catch {
      return false;
    }
  }

  bindEvents() {
    const updatePointer = (clientX, clientY) => {
      const nx = (clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      this.pointer.targetX = nx;
      this.pointer.targetY = ny;
    };

    window.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY), { passive: true });
    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches && e.touches[0]) {
          updatePointer(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: true }
    );
    window.addEventListener('resize', () => this.handleResize());
  }

  initThree() {
    const THREE = window.THREE;
    this.mode = 'three';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 12, 46);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.galaxyGroup = new THREE.Group();
    this.scene.add(this.galaxyGroup);

    // Primary starfield + spiral arms
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c1 = new THREE.Color('#c5a8f0');
    const c2 = new THREE.Color('#f4a7c1');
    const c3 = new THREE.Color('#ffffff');

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const radius = Math.pow(Math.random(), 0.72) * 58;
      const arm = (i % 4) * ((Math.PI * 2) / 4);
      const spin = radius * 0.19;
      const scatter = (Math.random() - 0.5) * (2.6 + radius * 0.08);

      positions[i3] = Math.cos(arm + spin) * radius + scatter;
      positions[i3 + 1] = (Math.random() - 0.5) * (9 + radius * 0.14);
      positions[i3 + 2] = Math.sin(arm + spin) * radius + (Math.random() - 0.5) * 4;

      const mix = Math.random();
      const chosen = mix < 0.45 ? c1 : mix < 0.8 ? c2 : c3;
      colors[i3] = chosen.r;
      colors[i3 + 1] = chosen.g;
      colors[i3 + 2] = chosen.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mainPoints = new THREE.Points(geo, mat);
    this.galaxyGroup.add(this.mainPoints);

    // Floating heart-tinted stardust halo
    const accentCount = 340;
    const aPos = new Float32Array(accentCount * 3);
    for (let i = 0; i < accentCount; i++) {
      const i3 = i * 3;
      aPos[i3] = (Math.random() - 0.5) * 85;
      aPos[i3 + 1] = (Math.random() - 0.5) * 55;
      aPos[i3 + 2] = (Math.random() - 0.5) * 65;
    }
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
    const aMat = new THREE.PointsMaterial({
      size: 0.68,
      color: new THREE.Color(this.accentColor),
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.accentPoints = new THREE.Points(aGeo, aMat);
    this.galaxyGroup.add(this.accentPoints);

    this.galaxyGroup.rotation.x = 0.24;

    const animate = () => {
      this.rafId = requestAnimationFrame(animate);
      this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.04;
      this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.04;
      this.warpBoost *= 0.94;

      const rotSpeed = 0.0009 + this.warpBoost * 0.014;
      this.galaxyGroup.rotation.y += rotSpeed;
      this.accentPoints.rotation.y -= 0.0005;

      this.camera.position.x = this.pointer.x * 5.2;
      this.camera.position.y = 12 - this.pointer.y * 3.8;
      this.camera.position.z = 46 - this.warpBoost * 10;
      this.camera.lookAt(0, 0, 0);

      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  initFallback2D() {
    this.mode = '2d';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    };
    resize();

    const stars = Array.from({ length: 180 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.9 + 0.4,
      speed: Math.random() * 0.25 + 0.06,
      phase: Math.random() * Math.PI * 2,
      tinted: Math.random() > 0.62,
    }));

    const draw = (t) => {
      this.rafId = requestAnimationFrame(draw);
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.05;
      this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.05;
      this.warpBoost *= 0.94;

      for (const s of stars) {
        s.y -= s.speed + this.warpBoost * 3.2;
        if (s.y < -4) {
          s.y = h + 4;
          s.x = Math.random() * w;
        }
        const px = s.x + this.pointer.x * 16 * (s.r * 0.6);
        const py = s.y + this.pointer.y * 12 * (s.r * 0.6);
        const alpha = 0.42 + 0.55 * Math.sin(t * 0.002 + s.phase);
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.tinted ? this.accentColor : '#f9f5ff';
        ctx.globalAlpha = Math.max(0.15, alpha);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    this.rafId = requestAnimationFrame(draw);
  }

  handleResize() {
    if (this.mode === 'three' && this.renderer && this.camera) {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    } else if (this.mode === '2d' && this.canvas) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  }
}
