/**
 * HEARTVERSE: The Lost Galaxy — Desktop & Mobile Controls
 * Supports WASD/Arrows, Space, Shift, E, Mouse Drag/Wheel, Virtual Joystick, and Touch Buttons.
 */

export class GalaxyControls {
  constructor({ canvas, joystickZone, joystickKnob, jumpBtn, runBtn, interactBtn, onInteract, onPause }) {
    this.canvas = canvas;
    this.joystickZone = joystickZone;
    this.joystickKnob = joystickKnob;
    this.jumpBtn = jumpBtn;
    this.runBtn = runBtn;
    this.interactBtn = interactBtn;
    this.onInteract = onInteract;
    this.onPause = onPause;

    this.keys = new Set();
    this.jumpQueued = false;
    this.touchRun = false;
    this.joy = { x: 0, y: 0, pointerId: null };

    this.camYaw = 0;
    this.camPitch = 0.42;
    this.camDist = 10.5;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.dragPointerId = null;
    this.lastDrag = { x: 0, y: 0 };
    this.cleanups = [];

    this.bind();
  }

  setSettings({ sensitivity, invertY }) {
    if (typeof sensitivity === 'number') this.sensitivity = sensitivity;
    if (typeof invertY === 'boolean') this.invertY = invertY;
  }

  on(target, evt, fn, opts) {
    if (!target) return;
    target.addEventListener(evt, fn, opts);
    this.cleanups.push(() => target.removeEventListener(evt, fn, opts));
  }

  bind() {
    this.on(window, 'keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'Space') {
        this.jumpQueued = true;
        e.preventDefault();
      } else if (code === 'KeyE') {
        this.onInteract?.();
      } else if (code === 'Escape') {
        this.onPause?.();
      }
    });

    this.on(window, 'keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Camera mouse/touch drag on canvas
    this.on(this.canvas, 'pointerdown', (e) => {
      this.dragPointerId = e.pointerId;
      this.lastDrag = { x: e.clientX, y: e.clientY };
    });

    this.on(window, 'pointermove', (e) => {
      if (this.dragPointerId !== e.pointerId) return;
      const dx = e.clientX - this.lastDrag.x;
      const dy = e.clientY - this.lastDrag.y;
      this.lastDrag = { x: e.clientX, y: e.clientY };

      const sens = 0.0055 * this.sensitivity;
      this.camYaw -= dx * sens;
      const ySign = this.invertY ? -1 : 1;
      this.camPitch = Math.max(0.12, Math.min(1.15, this.camPitch + dy * sens * ySign));
    });

    const releaseDrag = (e) => {
      if (this.dragPointerId === e.pointerId) this.dragPointerId = null;
    };
    this.on(window, 'pointerup', releaseDrag);
    this.on(window, 'pointercancel', releaseDrag);

    this.on(
      this.canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        this.camDist = Math.max(6, Math.min(16, this.camDist + e.deltaY * 0.008));
      },
      { passive: false }
    );

    // Virtual Joystick
    if (this.joystickZone) {
      const maxR = 38;
      const updateJoy = (clientX, clientY) => {
        const rect = this.joystickZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        this.joy.x = dx / maxR;
        this.joy.y = dy / maxR;
        if (this.joystickKnob) {
          this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        }
      };

      this.on(this.joystickZone, 'pointerdown', (e) => {
        e.stopPropagation();
        this.joy.pointerId = e.pointerId;
        updateJoy(e.clientX, e.clientY);
      });

      this.on(window, 'pointermove', (e) => {
        if (this.joy.pointerId === e.pointerId) {
          updateJoy(e.clientX, e.clientY);
        }
      });

      const resetJoy = (e) => {
        if (this.joy.pointerId !== e.pointerId) return;
        this.joy.pointerId = null;
        this.joy.x = 0;
        this.joy.y = 0;
        if (this.joystickKnob) {
          this.joystickKnob.style.transform = 'translate(0px, 0px)';
        }
      };
      this.on(window, 'pointerup', resetJoy);
      this.on(window, 'pointercancel', resetJoy);
    }

    // Mobile action buttons
    if (this.jumpBtn) {
      this.on(this.jumpBtn, 'pointerdown', (e) => {
        e.stopPropagation();
        this.jumpQueued = true;
      });
    }
    if (this.runBtn) {
      this.on(this.runBtn, 'pointerdown', (e) => {
        e.stopPropagation();
        this.touchRun = !this.touchRun;
        this.runBtn.classList.toggle('is-active', this.touchRun);
      });
    }
    if (this.interactBtn) {
      this.on(this.interactBtn, 'pointerdown', (e) => {
        e.stopPropagation();
        this.onInteract?.();
      });
    }
  }

  getMovementInput() {
    let moveX = this.joy.x;
    let moveZ = this.joy.y;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const running =
      this.touchRun || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const jump = this.jumpQueued;
    this.jumpQueued = false;

    return { moveX, moveZ, running, jump };
  }

  dispose() {
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
  }
}
