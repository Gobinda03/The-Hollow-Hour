/**
 * PuzzlesUI.js
 * Tactile interactive modals for:
 *  - Readable personalized documents & Polaroids
 *  - The Mimic Rotary Telephone choice
 *  - Study Electrical Breaker Box (circuit toggle puzzle)
 *  - Iron Wall Safe (3-digit combination: 3-1-9)
 *  - Shrine Clock Gear Mechanism (03:00 vs 02:59 consequence choice)
 */

import { eventBus } from '../core/EventBus.js';

export function showModal(container, html, onClose = null) {
  eventBus.emit('engine:modalOpen');
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = html;
  container.appendChild(backdrop);

  const close = () => {
    backdrop.remove();
    eventBus.emit('engine:modalClose');
    if (onClose) onClose();
  };
  return { backdrop, close };
}

export function openDocumentModal(container, { title, subtitle, body }) {
  const { backdrop, close } = showModal(
    container,
    `
    <div class="modal-card" role="dialog" aria-modal="true">
      <span class="doc-subtitle">${subtitle || 'EVIDENCE'}</span>
      <h2>${title}</h2>
      <div class="modal-body-text"></div>
      <div class="modal-actions">
        <button class="btn btn-primary" data-close>Close</button>
      </div>
    </div>
    `
  );
  backdrop.querySelector('.modal-body-text').textContent = body;
  backdrop.querySelector('[data-close]').addEventListener('click', close);
}

export function openMimicPhoneModal(container, { caller, greeting, options }) {
  const { backdrop, close } = showModal(
    container,
    `
    <div class="modal-card" role="dialog" aria-modal="true">
      <span class="doc-subtitle" style="color:#e06868">${caller}</span>
      <h2>The Rotary Telephone</h2>
      <div class="modal-body-text"></div>
      <div class="choice-stack">
        ${options
          .map(
            (o) => `
          <button class="choice-btn" data-opt="${o.id}">
            <strong>${o.label}</strong>
            <span>${o.id === 'answer' ? 'Speak into the receiver…' : 'Obey the warning and sever the line.'}</span>
          </button>`
          )
          .join('')}
      </div>
    </div>
    `
  );
  backdrop.querySelector('.modal-body-text').textContent = greeting;
  backdrop.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.opt;
      close();
      eventBus.emit('choice:mimicPhone', id);
    });
  });
}

export function openBreakerPuzzleModal(container) {
  const state = [false, true, false];
  const { backdrop, close } = showModal(
    container,
    `
    <div class="modal-card" role="dialog" aria-modal="true">
      <span class="doc-subtitle">Master Study — Circuit Panel</span>
      <h2>Electrical Breaker Box</h2>
      <p style="font-size:0.86rem;color:var(--text-secondary)">
        Align all three relays to <strong>ONLINE</strong> to energize the emergency circuit and unbolt the Iron Cellar Door. Warning: restoring power alerts the house.
      </p>
      <div class="breaker-switches">
        <button class="breaker-switch" data-idx="0"><span class="bulb"></span><span>FOYER</span></button>
        <button class="breaker-switch" data-idx="1"><span class="bulb"></span><span>CELLAR</span></button>
        <button class="breaker-switch" data-idx="2"><span class="bulb"></span><span>GALLERY</span></button>
      </div>
      <div class="modal-actions">
        <button class="btn" data-close>Step Back</button>
      </div>
    </div>
    `
  );

  const buttons = backdrop.querySelectorAll('.breaker-switch');
  const sync = () => {
    buttons.forEach((b, i) => b.classList.toggle('on', state[i]));
  };
  sync();

  // Toggling a relay flips itself & adjacent relay (light tactile puzzle!)
  buttons.forEach((b) => {
    b.addEventListener('click', () => {
      const i = Number(b.dataset.idx);
      state[i] = !state[i];
      if (i === 0) state[1] = !state[1];
      if (i === 2) state[1] = !state[1];
      sync();
      if (state.every(Boolean)) {
        setTimeout(() => {
          close();
          eventBus.emit('puzzle:breakerSolved');
        }, 320);
      }
    });
  });
  backdrop.querySelector('[data-close]').addEventListener('click', close);
}

export function openSafePuzzleModal(container) {
  const digits = [0, 0, 0];
  const { backdrop, close } = showModal(
    container,
    `
    <div class="modal-card" role="dialog" aria-modal="true">
      <span class="doc-subtitle">Master Study — Hidden Lockbox</span>
      <h2>Iron Wall Safe</h2>
      <p style="font-size:0.85rem;color:var(--text-secondary)">
        Turn the brass dials to the three numbers burned into the Drawing Room letter.
      </p>
      <div class="safe-dials">
        ${[0, 1, 2]
          .map(
            (i) => `
          <div class="safe-dial">
            <button class="btn btn-sm" data-inc="${i}">▲</button>
            <div class="safe-digit" data-val="${i}">0</div>
            <button class="btn btn-sm" data-dec="${i}">▼</button>
          </div>`
          )
          .join('')}
      </div>
      <div class="form-error" data-err style="text-align:center"></div>
      <div class="modal-actions">
        <button class="btn" data-close>Cancel</button>
        <button class="btn btn-primary" data-unlock>Unlock</button>
      </div>
    </div>
    `
  );

  const render = () => {
    [0, 1, 2].forEach((i) => {
      backdrop.querySelector(`[data-val="${i}"]`).textContent = String(digits[i]);
    });
  };
  backdrop.querySelectorAll('[data-inc]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.inc);
      digits[i] = (digits[i] + 1) % 10;
      render();
    })
  );
  backdrop.querySelectorAll('[data-dec]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.dec);
      digits[i] = (digits[i] + 9) % 10;
      render();
    })
  );
  backdrop.querySelector('[data-unlock]').addEventListener('click', () => {
    if (digits.join('') === '319') {
      close();
      eventBus.emit('puzzle:safeSolved');
    } else {
      backdrop.querySelector('[data-err]').textContent = 'The bolt refuses to turn. Re-read the charred letter.';
    }
  });
  backdrop.querySelector('[data-close]').addEventListener('click', close);
}

export function openClockPuzzleModal(container) {
  const { backdrop, close } = showModal(
    container,
    `
    <div class="modal-card" role="dialog" aria-modal="true">
      <span class="doc-subtitle">Shrine Chamber — Ancient Mechanism</span>
      <h2>Set the Shrine Clock</h2>
      <p style="font-size:0.86rem;color:var(--text-secondary)">
        The Hollow Child stares from the shadows and whispers two numbers. Both choices release the Cellar latch—only one defies the Hollow Hour.
      </p>
      <div class="choice-stack">
        <button class="choice-btn" data-choice="0300">
          <strong>Hold at 03:00 AM</strong>
          <span>Accept the Hollow Hour. The latch opens loudly with three chimes.</span>
        </button>
        <button class="choice-btn" data-choice="0259">
          <strong>Reverse to 02:59 AM</strong>
          <span>Turn time back one minute. Unbolts the cellar quietly—key to the Hidden Truth.</span>
        </button>
      </div>
      <div class="modal-actions">
        <button class="btn" data-close>Leave For Now</button>
      </div>
    </div>
    `
  );
  backdrop.querySelectorAll('[data-choice]').forEach((b) => {
    b.addEventListener('click', () => {
      const ch = b.dataset.choice;
      close();
      eventBus.emit('puzzle:clockSolved', ch);
    });
  });
  backdrop.querySelector('[data-close]').addEventListener('click', close);
}
