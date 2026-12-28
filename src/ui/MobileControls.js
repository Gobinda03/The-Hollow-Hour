/**
 * MobileControls.js
 * Simultaneous multi-touch virtual analog joystick, swipe look pad,
 * sprint, crouch, context-sensitive interact, flashlight, flare, journal, pause.
 * Supports left-handed swap, joystick sensitivity, and button scaling.
 */

import { eventBus } from '../core/EventBus.js';
import { saveManager } from '../core/SaveManager.js';

export class MobileControls {
  constructor(input) {
    this.input = input;
    this.el = document.createElement('div');
    this.el.className = 'mobile-controls hidden auto-hide';
    this.joyTouchId = null;
    this.lookTouchId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.lastLook = { x: 0, y: 0 };

    this.el.innerHTML = `
      <div class="look-pad" data-role="look"></div>
      <div class="joystick-zone" data-role="joy">
        <div class="joystick-knob" data-role="knob"></div>
      </div>
      <div class="touch-actions">
        <button class="touch-btn" data-act="crouch" aria-label="Crouch">Crouch</button>
        <button class="touch-btn" data-act="light" aria-label="Flashlight">Light</button>
        <button class="touch-btn" data-act="bag" aria-label="Journal">Bag</button>
        <button class="touch-btn" data-act="flare" aria-label="Salt Flare">Flare</button>
        <button class="touch-btn" data-act="sprint" aria-label="Sprint">Sprint</button>
        <button class="touch-btn interact-btn" data-act="use" aria-label="Interact">Use</button>
      </div>
    `;

    this.joyZone = this.el.querySelector('[data-role="joy"]');
    this.knob = this.el.querySelector('[data-role="knob"]');
    this.lookPad = this.el.querySelector('[data-role="look"]');

    this._bindEvents();
    this.applySettings();
  }

  applySettings() {
    const s = saveManager.state.settings;
    this.el.classList.toggle('left-handed', !!s.leftHanded);
    document.documentElement.style.setProperty('--btn-scale', String(s.buttonScale || 1));
  }

  setVisible(flag) {
    this.el.classList.toggle('hidden', !flag);
    if (!flag) {
      this.input.setTouchMove(0, 0);
      this.input.setTouchSprint(false);
    }
  }

  _bindEvents() {
    // Analog virtual joystick (multi-touch safe by tracking identifier)
    this.joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.joyTouchId !== null) return;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = this.joyZone.getBoundingClientRect();
      this.joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this._updateJoy(t.clientX, t.clientY, rect.width * 0.42);
    }, { passive: false });

    this.joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const rect = this.joyZone.getBoundingClientRect();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this._updateJoy(t.clientX, t.clientY, rect.width * 0.42);
        }
      }
    }, { passive: false });

    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.knob.style.transform = 'translate(0px, 0px)';
          this.input.setTouchMove(0, 0);
        }
      }
    };
    this.joyZone.addEventListener('touchend', endJoy);
    this.joyZone.addEventListener('touchcancel', endJoy);

    // Swipe look pad
    this.lookPad.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.lookTouchId !== null) return;
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastLook = { x: t.clientX, y: t.clientY };
    }, { passive: false });

    this.lookPad.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const mult = (saveManager.state.settings.cameraSensitivity || 1) * 1.45;
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          const dx = (t.clientX - this.lastLook.x) * mult;
          const dy = (t.clientY - this.lastLook.y) * mult;
          this.lastLook = { x: t.clientX, y: t.clientY };
          this.input.addTouchLook(dx, dy);
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    this.lookPad.addEventListener('touchend', endLook);
    this.lookPad.addEventListener('touchcancel', endLook);

    // Action buttons
    this.el.querySelectorAll('[data-act]').forEach((btn) => {
      const act = btn.dataset.act;
      if (act === 'sprint') {
        btn.addEventListener('touchstart', (e) => {
          e.preventDefault();
          this.input.setTouchSprint(true);
          btn.classList.add('active');
        }, { passive: false });
        const stop = (e) => {
          e.preventDefault();
          this.input.setTouchSprint(false);
          btn.classList.remove('active');
        };
        btn.addEventListener('touchend', stop);
        btn.addEventListener('touchcancel', stop);
      } else {
        btn.addEventListener('touchstart', (e) => {
          e.preventDefault();
          if (act === 'crouch') {
            const on = this.input.toggleCrouch();
            btn.classList.toggle('active', on);
          } else if (act === 'light') {
            eventBus.emit('input:flashlight');
          } else if (act === 'use') {
            eventBus.emit('input:interact');
          } else if (act === 'flare') {
            eventBus.emit('input:emergency');
          } else if (act === 'bag') {
            eventBus.emit('input:journal');
          }
        }, { passive: false });
      }
    });
  }

  _updateJoy(cx, cy, maxR) {
    const sens = saveManager.state.settings.joystickSensitivity || 1;
    let dx = (cx - this.joyCenter.x);
    let dy = (cy - this.joyCenter.y);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = Math.max(-1, Math.min(1, (dx / maxR) * sens));
    const ny = Math.max(-1, Math.min(1, (-dy / maxR) * sens));
    this.input.setTouchMove(nx, ny);
  }
}
