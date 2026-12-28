/**
 * InputManager.js
 * Unified input layer supporting:
 *  - Desktop: WASD/Arrows, Mouse look (pointer lock or drag fallback), Shift sprint,
 *    Ctrl/C crouch, E interact, F flashlight, Space vault/flare, Tab/I journal, Esc pause.
 *  - Mobile: Simultaneous multi-touch virtual joystick, swipe camera look, sprint,
 *    crouch, interact, flashlight, flare/emergency action, inventory, pause.
 */

import { eventBus } from './EventBus.js';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();

    // Movement vector (-1..1 in screen space: x right, y forward)
    this.moveX = 0;
    this.moveY = 0;

    // Touch override values
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchCrouchToggle = false;

    // Pending camera look deltas consumed each frame
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    this.mouseDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.pointerLocked = false;
    this.active = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    window.addEventListener('blur', this._onBlur);
  }

  setActive(flag) {
    this.active = flag;
    if (!flag) {
      this.keys.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchSprint = false;
      this.lookDeltaX = 0;
      this.lookDeltaY = 0;
      this.mouseDragging = false;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
  }

  _onKeyDown(e) {
    const code = e.code;
    if (!this.active) {
      if (code === 'Escape') eventBus.emit('input:escape');
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      this.keys.add(code);
      if (code === 'KeyE') eventBus.emit('input:interact');
      if (code === 'KeyF') eventBus.emit('input:flashlight');
      if (code === 'Space') eventBus.emit('input:emergency');
      if (code === 'KeyC') {
        this.touchCrouchToggle = !this.touchCrouchToggle;
      }
      if (code === 'Tab' || code === 'KeyI') eventBus.emit('input:journal');
      if (code === 'Escape') eventBus.emit('input:pause');
    }
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _onMouseDown(e) {
    if (!this.active) return;
    if (e.button !== 0) return;
    this.mouseDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    // Try pointer lock on desktop if supported (never breaks if denied in iframe/preview)
    if (!('ontouchstart' in window) && this.canvas.requestPointerLock) {
      try {
        const res = this.canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag look remains active
      }
    }
  }

  _onMouseUp() {
    this.mouseDragging = false;
  }

  _onMouseMove(e) {
    if (!this.active) return;
    if (this.pointerLocked) {
      this.lookDeltaX += e.movementX || 0;
      this.lookDeltaY += e.movementY || 0;
    } else if (this.mouseDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.lookDeltaX += dx * 1.45;
      this.lookDeltaY += dy * 1.35;
    }
  }

  _onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  }

  _onBlur() {
    this.keys.clear();
    this.mouseDragging = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
  }

  addTouchLook(dx, dy) {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  setTouchMove(x, y) {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  setTouchSprint(flag) {
    this.touchSprint = flag;
  }

  toggleCrouch() {
    this.touchCrouchToggle = !this.touchCrouchToggle;
    return this.touchCrouchToggle;
  }

  isCrouching() {
    return (
      this.touchCrouchToggle ||
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight')
    );
  }

  isSprinting() {
    if (this.isCrouching()) return false;
    return (
      this.touchSprint ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight')
    );
  }

  sampleMove() {
    let x = this.touchMoveX;
    let y = this.touchMoveY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.moveX = x;
    this.moveY = y;
    return { x, y };
  }

  consumeLook() {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    window.removeEventListener('blur', this._onBlur);
  }
}
