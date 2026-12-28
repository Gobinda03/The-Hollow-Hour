/**
 * UIManager.js
 * Coordinates all UI screens, HUD, overlays, personalized phone prologue,
 * cinematic chapter introduction, journal/evidence, endings, and settings.
 */

import { CHAPTERS } from '../data/chapters.js';
import { APPEARANCES } from '../data/appearances.js';
import { STORY_CH1 } from '../data/storyCh1.js';
import { ENDINGS } from '../data/endings.js';
import { eventBus } from '../core/EventBus.js';
import { saveManager } from '../core/SaveManager.js';
import { validatePlayerName, formatPersonalized } from '../core/Personalizer.js';
import { MobileControls } from './MobileControls.js';
import { CharacterPreview3D } from './CharacterPreview3D.js';
import {
  showModal,
  openDocumentModal,
  openMimicPhoneModal,
  openBreakerPuzzleModal,
  openSafePuzzleModal,
  openClockPuzzleModal
} from './PuzzlesUI.js';

export class UIManager {
  constructor(root, engine) {
    this.root = root;
    this.engine = engine;
    this.preview3d = null;
    this.introTimer = null;
    this.subtitleTimer = null;
    this.toastTimer = null;
    this.smsTimer = null;

    this.mobileControls = new MobileControls(engine.input);
    this._mountHud();
    this._bindEngineEvents();
    this.applyComfortClasses();
    this.showTitleScreen();
  }

  applyComfortClasses() {
    const s = saveManager.state.settings;
    const grain = document.getElementById('fx-grain');
    if (grain) grain.style.display = s.reducedMotion ? 'none' : 'block';
    this.mobileControls.applySettings();
  }

  _clearScreen() {
    if (this.preview3d) {
      this.preview3d.dispose();
      this.preview3d = null;
    }
    if (this.introTimer) {
      clearTimeout(this.introTimer);
      this.introTimer = null;
    }
    this.screenLayer?.remove();
    this.screenLayer = null;
  }

  _mountHud() {
    this.hud = document.createElement('div');
    this.hud.className = 'hud-layer hidden';
    this.hud.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-room" id="hud-room">Grand Foyer</div>
        <div class="hud-bars">
          <div class="hud-bar" title="Health"><div class="hud-bar-fill health" id="bar-health" style="width:100%"></div></div>
          <div class="hud-bar" title="Stamina"><div class="hud-bar-fill stamina" id="bar-stamina" style="width:100%"></div></div>
          <div class="hud-bar" title="Flashlight Battery"><div class="hud-bar-fill battery" id="bar-battery" style="width:100%"></div></div>
        </div>
        <div class="hud-objective" id="hud-objective"></div>
      </div>

      <div class="hud-chase-banner hidden" id="hud-chase">IT FOUND YOU — RUN</div>

      <div class="hud-top-right">
        <div class="hud-chip" id="hud-flares">FLARE ×2</div>
        <button class="hud-icon-btn" id="btn-hud-journal" title="Journal (Tab)">≡</button>
        <button class="hud-icon-btn" id="btn-hud-pause" title="Pause (Esc)">II</button>
      </div>

      <button class="interact-prompt hidden" id="interact-prompt" type="button">
        <strong id="interact-label"></strong>
        <span id="interact-hint"></span>
      </button>

      <div class="subtitle-box hidden" id="subtitle-box">
        <span class="subtitle-speaker" id="subtitle-speaker"></span>
        <span class="subtitle-text" id="subtitle-text"></span>
      </div>

      <div class="toast-msg hidden" id="toast-msg"></div>

      <div class="sms-toast hidden" id="sms-toast">
        <small id="sms-sender"></small>
        <p id="sms-body"></p>
      </div>

      <div class="rotate-hint" id="rotate-hint">Landscape orientation recommended for best 3D view</div>
    `;

    this.root.appendChild(this.hud);
    this.root.appendChild(this.mobileControls.el);

    this.hud.querySelector('#interact-prompt').addEventListener('click', () => {
      this.engine.tryInteract();
    });
    this.hud.querySelector('#btn-hud-journal').addEventListener('click', () => {
      this.openJournalModal();
    });
    this.hud.querySelector('#btn-hud-pause').addEventListener('click', () => {
      if (this.engine.mode === 'playing') this.engine.pauseGame();
    });
  }

  _setHudVisible(flag) {
    this.hud.classList.toggle('hidden', !flag);
    this.mobileControls.setVisible(flag);
    document.getElementById('rotate-hint')?.classList.toggle('playing', flag);
  }

  _bindEngineEvents() {
    eventBus.on('ui:hud', (d) => {
      document.getElementById('hud-room').textContent = d.room;
      document.getElementById('bar-health').style.width = `${d.health}%`;
      document.getElementById('bar-stamina').style.width = `${d.stamina}%`;
      document.getElementById('bar-battery').style.width = `${d.battery}%`;
      document.getElementById('hud-flares').textContent = `FLARE ×${d.flares}`;
      document.getElementById('hud-chase').classList.toggle('hidden', !d.chase);
    });

    eventBus.on('ui:objective', (text) => {
      const el = document.getElementById('hud-objective');
      if (el) el.textContent = text;
    });

    eventBus.on('ui:interactPrompt', (info) => {
      const el = document.getElementById('interact-prompt');
      if (!info) {
        el.classList.add('hidden');
        return;
      }
      document.getElementById('interact-label').textContent = `[E] ${info.label}`;
      document.getElementById('interact-hint').textContent = info.hint || '';
      el.classList.remove('hidden');
    });

    eventBus.on('ui:subtitle', ({ speaker, text, duration = 4500 }) => {
      if (!saveManager.state.settings.subtitles) return;
      const box = document.getElementById('subtitle-box');
      document.getElementById('subtitle-speaker').textContent = speaker || '';
      document.getElementById('subtitle-text').textContent = text;
      box.classList.remove('hidden');
      clearTimeout(this.subtitleTimer);
      this.subtitleTimer = setTimeout(() => box.classList.add('hidden'), duration);
    });

    eventBus.on('ui:toast', (msg) => {
      const el = document.getElementById('toast-msg');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
    });

    eventBus.on('ui:sms', ({ sender, body }) => {
      const el = document.getElementById('sms-toast');
      document.getElementById('sms-sender').textContent = sender;
      document.getElementById('sms-body').textContent = body;
      el.classList.remove('hidden');
      clearTimeout(this.smsTimer);
      this.smsTimer = setTimeout(() => el.classList.add('hidden'), 5200);
    });

    eventBus.on('ui:danger', (level) => {
      const el = document.getElementById('fx-danger');
      if (el) el.style.opacity = String(Math.min(0.85, level * 0.82));
    });

    eventBus.on('ui:scareFlash', (alpha = 0.7) => {
      if (saveManager.state.settings.reducedFlashing) alpha *= 0.25;
      const el = document.getElementById('fx-scare-flash');
      if (!el) return;
      el.style.opacity = String(alpha);
      setTimeout(() => (el.style.opacity = '0'), 140);
    });

    eventBus.on('ui:apparition', () => {
      if (saveManager.state.settings.reducedFlashing) return;
      const el = document.getElementById('fx-apparition');
      if (!el) return;
      el.innerHTML = `<div class="apparition-face"></div>`;
      el.classList.add('active');
      setTimeout(() => el.classList.remove('active'), 360);
    });

    eventBus.on('ui:hiding', (hiding) => {
      const v = document.getElementById('fx-vignette');
      if (v) {
        v.style.background = hiding
          ? 'radial-gradient(circle at center, transparent 18%, rgba(2,4,8,0.96) 68%)'
          : 'radial-gradient(circle at center, transparent 42%, rgba(2,5,9,0.72) 100%)';
      }
    });

    eventBus.on('ui:paused', (paused) => {
      if (paused) this.openPauseModal();
    });

    eventBus.on('ui:openJournal', () => this.openJournalModal());
    eventBus.on('ui:openDocument', (doc) => openDocumentModal(this.root, doc));
    eventBus.on('ui:openMimicPhone', (data) => openMimicPhoneModal(this.root, data));
    eventBus.on('ui:openBreakerPuzzle', () => openBreakerPuzzleModal(this.root));
    eventBus.on('ui:openSafePuzzle', () => openSafePuzzleModal(this.root));
    eventBus.on('ui:openClockPuzzle', () => openClockPuzzleModal(this.root));
    eventBus.on('ui:ending', (data) => this.showEndingScreen(data));
  }

  /* === 1. CINEMATIC TITLE SCREEN === */
  showTitleScreen() {
    this._clearScreen();
    this._setHudVisible(false);
    this.engine.returnToMenu();

    const s = saveManager.state;
    const el = document.createElement('div');
    el.className = 'screen title-screen';
    el.innerHTML = `
      <div class="title-bg" style="background-image:url('./images/title-mansion.jpg')"></div>
      <div class="title-scrim"></div>
      ${s.hasProfile ? `<div class="title-profile-badge">Profile: <strong>${s.playerName}</strong> · Endings: ${s.discoveredEndings.length}/4</div>` : ''}
      <div class="title-content">
        <span class="title-eyebrow">Interactive 3D Horror Film</span>
        <h1 class="title-logo">THE<br/>HOLLOW<br/>HOUR</h1>
        <p class="title-tagline">When darkness knows your name.</p>
        <div class="title-menu">
          ${s.hasProfile && s.checkpoint ? `<button class="btn btn-primary" id="btn-continue">Continue Game</button>` : ''}
          <button class="btn ${!(s.hasProfile && s.checkpoint) ? 'btn-primary' : ''}" id="btn-new-game">New Game</button>
          <div class="title-menu-row">
            <button class="btn" id="btn-chapters">Chapters</button>
            <button class="btn" id="btn-journal">Journal</button>
          </div>
          <div class="title-menu-row">
            <button class="btn" id="btn-endings">Endings</button>
            <button class="btn" id="btn-settings">Settings</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    el.querySelector('#btn-continue')?.addEventListener('click', () => {
      this.engine.audio.unlock();
      this._clearScreen();
      this._setHudVisible(true);
      this.engine.startChapter1({ resumeCheckpoint: true });
    });

    el.querySelector('#btn-new-game').addEventListener('click', () => {
      this.engine.audio.unlock();
      if (s.hasProfile && s.checkpoint) {
        const { backdrop, close } = showModal(
          this.root,
          `
          <div class="modal-card">
            <span class="doc-subtitle">Overwrite Save Profile</span>
            <h2>Start New Campaign?</h2>
            <p style="font-size:0.88rem;color:var(--text-secondary)">
              Existing checkpoint progress for <strong>${s.playerName}</strong> will be cleared. Your discovered endings and chapter unlocks will be kept.
            </p>
            <div class="modal-actions">
              <button class="btn" data-cancel>Cancel</button>
              <button class="btn btn-danger" data-confirm>Confirm New Game</button>
            </div>
          </div>`
        );
        backdrop.querySelector('[data-cancel]').addEventListener('click', close);
        backdrop.querySelector('[data-confirm]').addEventListener('click', () => {
          close();
          this.showCharacterIntro();
        });
      } else {
        this.showCharacterIntro();
      }
    });

    el.querySelector('#btn-chapters').addEventListener('click', () => this.showChapterSelect());
    el.querySelector('#btn-journal').addEventListener('click', () => this.openJournalModal(true));
    el.querySelector('#btn-endings').addEventListener('click', () => this.showEndingCollection());
    el.querySelector('#btn-settings').addEventListener('click', () => this.showSettingsScreen());
  }

  /* === 2. PERSONALIZED CHARACTER INTRODUCTION (with Live 3D Anime Preview) === */
  showCharacterIntro() {
    this._clearScreen();
    let selectedId = saveManager.state.appearanceId || APPEARANCES[0].id;
    let currentAp = APPEARANCES.find((a) => a.id === selectedId) || APPEARANCES[0];

    const el = document.createElement('div');
    el.className = 'screen panel-screen';
    el.innerHTML = `
      <div class="panel-inner">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Identity Confirmation</h2>
            <p class="panel-subtitle">Choose your name and silhouette. The darkness will remember both.</p>
          </div>
          <button class="btn btn-sm" id="btn-back-title">Back</button>
        </div>

        <div class="char-grid">
          <div class="char-preview-card">
            <canvas class="char-preview-canvas" id="char-preview-canvas"></canvas>
            <div class="char-preview-caption" id="char-preview-caption">${currentAp.label}</div>
          </div>

          <form class="char-form" id="char-form" novalidate>
            <div>
              <label class="field-label" for="player-name-input">Your Name</label>
              <input class="text-input" id="player-name-input" type="text" maxlength="18" autocomplete="off" placeholder="Enter your name..." value="${saveManager.state.playerName || ''}" />
              <div class="form-error" id="name-error"></div>
            </div>

            <div>
              <span class="field-label">Select Appearance</span>
              <div class="appearance-list">
                ${APPEARANCES.map(
                  (a) => `
                  <button type="button" class="appearance-card ${a.id === selectedId ? 'active' : ''}" data-ap="${a.id}">
                    <div class="appearance-swatch" style="background:linear-gradient(135deg,${a.coat},${a.scarf})"></div>
                    <strong style="font-size:0.78rem;display:block">${a.label}</strong>
                    <span style="font-size:0.68rem;color:var(--text-muted)">${a.tagline}</span>
                  </button>`
                ).join('')}
              </div>
            </div>

            <p style="font-size:0.8rem;color:var(--text-secondary);line-height:1.5">
              Headphones strongly recommended. Directional spatial audio reveals nearby footsteps, whispers, and creatures.
            </p>

            <button class="btn btn-primary" type="submit" style="margin-top:auto">Confirm Identity & Begin</button>
          </form>
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    const previewCanvas = el.querySelector('#char-preview-canvas');
    this.preview3d = new CharacterPreview3D(previewCanvas, currentAp);

    el.querySelectorAll('[data-ap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedId = btn.dataset.ap;
        currentAp = APPEARANCES.find((a) => a.id === selectedId);
        el.querySelectorAll('[data-ap]').forEach((b) => b.classList.toggle('active', b === btn));
        el.querySelector('#char-preview-caption').textContent = currentAp.label;
        this.preview3d?.setAppearance(currentAp);
      });
    });

    el.querySelector('#btn-back-title').addEventListener('click', () => this.showTitleScreen());

    el.querySelector('#char-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = el.querySelector('#player-name-input').value;
      const check = validatePlayerName(raw);
      if (!check.ok) {
        el.querySelector('#name-error').textContent = check.error;
        return;
      }
      saveManager.setProfile(check.value, selectedId);
      this.engine.audio.unlock();
      this.showProloguePhone(check.value);
    });
  }

  /* === 3. ANONYMOUS PHONE MESSAGE PROLOGUE === */
  showProloguePhone(playerName) {
    this._clearScreen();
    const p = STORY_CH1.prologueMessage;
    const el = document.createElement('div');
    el.className = 'cinematic-screen';
    el.innerHTML = `
      <div class="cinematic-bg" style="background-image:url('${p.photo}')"></div>
      <div class="cinematic-scrim"></div>
      <div class="phone-card">
        <div class="phone-header">
          <span>${p.sender}</span>
          <span>● REC 00:07</span>
        </div>
        <img class="phone-photo" src="${p.photo}" alt="Abandoned house in Chandannagar" />
        <div style="font-size:0.74rem;color:var(--text-secondary)">${p.caption}</div>
        <div class="phone-audio-box">
          <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--accent-brass);margin-bottom:0.35rem">
            ${formatPersonalized(p.subtext, playerName)}
          </div>
          <em>${p.transcript}</em>
        </div>
        <div style="display:flex;gap:0.6rem">
          <button class="btn" id="btn-play-warning" style="flex:1">Play Warning</button>
          <button class="btn btn-primary" id="btn-investigate" style="flex:1.2">Investigate</button>
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    el.querySelector('#btn-play-warning').addEventListener('click', () => {
      this.engine.audio.unlock();
      this.engine.audio.playRadioStatic(0.8);
      this.engine.ghostVoice.speak(
        formatPersonalized('{name}. When the clock stops, whatever you hear, do not answer.', playerName),
        { mode: 'ghost' }
      );
    });

    el.querySelector('#btn-investigate').addEventListener('click', () => {
      this.engine.audio.unlock();
      this.playChapterIntro(CHAPTERS[0], playerName);
    });
  }

  /* === 4. CINEMATIC CHAPTER INTRODUCTION (10–15s + Skip) === */
  playChapterIntro(chapter, playerName) {
    this._clearScreen();
    const lines = chapter.introNarration.map((l) => formatPersonalized(l, playerName));
    let idx = 0;

    const el = document.createElement('div');
    el.className = 'cinematic-screen';
    el.innerHTML = `
      <div class="cinematic-bg" style="background-image:url('${chapter.image}')"></div>
      <div class="cinematic-scrim"></div>
      <div class="cinematic-body">
        <span class="cinematic-loc">Chapter ${chapter.id} · ${chapter.location}</span>
        <h2 class="cinematic-title">${chapter.title}</h2>
        <p class="cinematic-narration" id="intro-narration"></p>
      </div>
      <button class="btn skip-btn" id="btn-skip-intro">Skip Intro ›</button>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    const narEl = el.querySelector('#intro-narration');
    const enterGameplay = () => {
      this._clearScreen();
      this._setHudVisible(true);
      this.engine.startChapter1({ resumeCheckpoint: false });
    };

    const advance = () => {
      if (idx >= lines.length) {
        enterGameplay();
        return;
      }
      narEl.textContent = lines[idx];
      if (idx === 1) {
        this.engine.audio.playThunder(-0.3);
      }
      idx++;
      this.introTimer = setTimeout(advance, 3400);
    };
    advance();

    el.querySelector('#btn-skip-intro').addEventListener('click', enterGameplay);
  }

  /* === 5. CHAPTER SELECT (All 8 Real-World Regions) === */
  showChapterSelect() {
    this._clearScreen();
    const unlocked = saveManager.state.unlockedChapters;
    const el = document.createElement('div');
    el.className = 'screen panel-screen';
    el.innerHTML = `
      <div class="panel-inner">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Global Campaign</h2>
            <p class="panel-subtitle">Eight regions linked to The Hollow Hour. Complete Chapter 1 to unseal the next dossier.</p>
          </div>
          <button class="btn btn-sm" id="btn-ch-back">Back</button>
        </div>
        <div class="chapter-grid">
          ${CHAPTERS.map((c) => {
            const isUnlocked = unlocked.includes(c.id);
            const canPlay = c.playable && isUnlocked;
            return `
            <div class="chapter-card ${canPlay ? 'playable' : 'locked'}" data-ch="${c.id}">
              <div class="chapter-thumb" style="background-image:url('${c.image}')"></div>
              <div class="chapter-meta">
                <span class="chapter-num">Chapter ${c.id} · ${canPlay ? 'Playable' : isUnlocked ? 'Dossier Unlocked' : 'Locked'}</span>
                <h3 class="chapter-title">${c.title}</h3>
                <div class="chapter-loc">${c.location}</div>
                <div class="chapter-diff">${c.environment} · ${c.difficulty}</div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    el.querySelector('#btn-ch-back').addEventListener('click', () => this.showTitleScreen());
    el.querySelectorAll('.chapter-card.playable').forEach((card) => {
      card.addEventListener('click', () => {
        if (!saveManager.state.hasProfile) {
          this.showCharacterIntro();
        } else {
          this.playChapterIntro(CHAPTERS[0], saveManager.state.playerName);
        }
      });
    });
  }

  /* === 6. INVESTIGATION JOURNAL & EVIDENCE === */
  openJournalModal(fromMenu = false) {
    const pName = saveManager.state.playerName || 'Traveler';
    const collected = fromMenu ? saveManager.state.evidence : this.engine.evidence;
    const allDocs = Object.values(STORY_CH1.documents);

    const { backdrop, close } = showModal(
      this.root,
      `
      <div class="modal-card" style="width:min(94vw,680px)">
        <span class="doc-subtitle">Investigation Journal — ${pName}</span>
        <h2>Evidence Collection (${collected.length}/${allDocs.length})</h2>
        <div class="doc-grid">
          ${allDocs
            .map((d) => {
              const found = collected.includes(d.id);
              return `
              <div class="doc-card ${found ? '' : 'locked'}">
                <h4>${found ? d.title : 'Undiscovered Evidence'}</h4>
                <p>${found ? formatPersonalized(d.body, pName).slice(0, 145) + '…' : 'Search the Chandannagar mansion carefully.'}</p>
                ${found ? `<button class="btn btn-sm" data-read="${d.id}" style="align-self:flex-start;margin-top:0.3rem">Read Full</button>` : ''}
              </div>`;
            })
            .join('')}
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" data-close>Close Journal</button>
        </div>
      </div>`
    );

    backdrop.querySelectorAll('[data-read]').forEach((b) => {
      b.addEventListener('click', () => {
        const doc = STORY_CH1.documents[b.dataset.read];
        close();
        openDocumentModal(this.root, {
          title: doc.title,
          subtitle: doc.subtitle,
          body: formatPersonalized(doc.body, pName)
        });
      });
    });
    backdrop.querySelector('[data-close]').addEventListener('click', close);
  }

  /* === 7. ENDING COLLECTION === */
  showEndingCollection() {
    this._clearScreen();
    const got = saveManager.state.discoveredEndings;
    const el = document.createElement('div');
    el.className = 'screen panel-screen';
    el.innerHTML = `
      <div class="panel-inner">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Ending Collection</h2>
            <p class="panel-subtitle">${got.length} of 4 endings uncovered.</p>
          </div>
          <button class="btn btn-sm" id="btn-end-back">Back</button>
        </div>
        <div class="doc-grid">
          ${Object.values(ENDINGS)
            .map((e) => {
              const unlocked = got.includes(e.id);
              return `
              <div class="doc-card ${unlocked ? '' : 'locked'}">
                <span class="doc-subtitle" style="color:${e.accent}">${unlocked ? e.badge : 'SEALED'}</span>
                <h4>${unlocked ? e.title : 'Unknown Outcome'}</h4>
                <p>${unlocked ? formatPersonalized(e.summary, saveManager.state.playerName) : 'Make different decisions in Chapter 1 to uncover this fate.'}</p>
              </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;
    el.querySelector('#btn-end-back').addEventListener('click', () => this.showTitleScreen());
  }

  /* === 8. SETTINGS & CONTROL CUSTOMIZATION === */
  showSettingsScreen() {
    this._clearScreen();
    const s = saveManager.state.settings;
    const el = document.createElement('div');
    el.className = 'screen panel-screen';
    el.innerHTML = `
      <div class="panel-inner">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Settings & Comfort</h2>
            <p class="panel-subtitle">Tuned for mid-range mobile devices and desktop headphones.</p>
          </div>
          <button class="btn btn-sm" id="btn-set-back">Back</button>
        </div>

        <div class="settings-grid">
          <div class="settings-group">
            <h3>Graphics & Performance</h3>
            <label class="setting-row">Quality Preset
              <select id="s-graphics">
                <option value="auto" ${s.graphics === 'auto' ? 'selected' : ''}>Auto</option>
                <option value="low" ${s.graphics === 'low' ? 'selected' : ''}>Low (Battery/Mobile)</option>
                <option value="medium" ${s.graphics === 'medium' ? 'selected' : ''}>Medium</option>
                <option value="high" ${s.graphics === 'high' ? 'selected' : ''}>High</option>
              </select>
            </label>
            <label class="setting-row">Reduced Motion <input type="checkbox" id="s-motion" ${s.reducedMotion ? 'checked' : ''} /></label>
            <label class="setting-row">Reduced Flashing <input type="checkbox" id="s-flash" ${s.reducedFlashing ? 'checked' : ''} /></label>
            <label class="setting-row">Scare Intensity
              <select id="s-scare">
                <option value="low" ${s.scareIntensity === 'low' ? 'selected' : ''}>Low</option>
                <option value="normal" ${s.scareIntensity === 'normal' ? 'selected' : ''}>Normal</option>
                <option value="high" ${s.scareIntensity === 'high' ? 'selected' : ''}>High</option>
              </select>
            </label>
          </div>

          <div class="settings-group">
            <h3>Audio & Subtitles</h3>
            <label class="setting-row">Music & Ambience <input type="range" id="s-music" min="0" max="1" step="0.05" value="${s.musicVolume}" /></label>
            <label class="setting-row">Environmental SFX <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${s.sfxVolume}" /></label>
            <label class="setting-row">Ghost Voices <input type="range" id="s-voice" min="0" max="1" step="0.05" value="${s.voiceVolume}" /></label>
            <label class="setting-row">Dynamic Name Voice Synth <input type="checkbox" id="s-vsynth" ${s.voiceSynth ? 'checked' : ''} /></label>
            <label class="setting-row">Subtitles <input type="checkbox" id="s-sub" ${s.subtitles ? 'checked' : ''} /></label>
          </div>

          <div class="settings-group">
            <h3>Controls (Mobile & Desktop)</h3>
            <label class="setting-row">Left-Handed Touch <input type="checkbox" id="s-left" ${s.leftHanded ? 'checked' : ''} /></label>
            <label class="setting-row">Camera Sensitivity <input type="range" id="s-csens" min="0.5" max="2" step="0.1" value="${s.cameraSensitivity}" /></label>
            <label class="setting-row">Joystick Sensitivity <input type="range" id="s-jsens" min="0.6" max="1.6" step="0.1" value="${s.joystickSensitivity}" /></label>
            <label class="setting-row">Touch Button Scale <input type="range" id="s-bscale" min="0.8" max="1.35" step="0.05" value="${s.buttonScale}" /></label>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end">
          <button class="btn btn-danger btn-sm" id="btn-reset-save">Reset All Save Progress</button>
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    const save = () => {
      saveManager.updateSettings({
        graphics: el.querySelector('#s-graphics').value,
        reducedMotion: el.querySelector('#s-motion').checked,
        reducedFlashing: el.querySelector('#s-flash').checked,
        scareIntensity: el.querySelector('#s-scare').value,
        musicVolume: Number(el.querySelector('#s-music').value),
        sfxVolume: Number(el.querySelector('#s-sfx').value),
        voiceVolume: Number(el.querySelector('#s-voice').value),
        voiceSynth: el.querySelector('#s-vsynth').checked,
        subtitles: el.querySelector('#s-sub').checked,
        leftHanded: el.querySelector('#s-left').checked,
        cameraSensitivity: Number(el.querySelector('#s-csens').value),
        joystickSensitivity: Number(el.querySelector('#s-jsens').value),
        buttonScale: Number(el.querySelector('#s-bscale').value)
      });
      this.engine.applyGraphicsSettings();
      this.applyComfortClasses();
    };

    el.querySelectorAll('select, input').forEach((inp) => inp.addEventListener('change', save));
    el.querySelector('#btn-set-back').addEventListener('click', () => {
      save();
      this.showTitleScreen();
    });
    el.querySelector('#btn-reset-save').addEventListener('click', () => {
      if (confirm('Delete saved profile, checkpoint, and progress?')) {
        saveManager.resetCampaignKeepMeta();
        this.showTitleScreen();
      }
    });
  }

  /* === 9. PAUSE OVERLAY === */
  openPauseModal() {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <span class="doc-subtitle">Paused</span>
        <h2>The Hollow Hour</h2>
        <div class="choice-stack">
          <button class="btn btn-primary" data-resume>Resume</button>
          <button class="btn" data-journal>Investigation Journal</button>
          <button class="btn" data-checkpoint>Restart Checkpoint</button>
          <button class="btn btn-danger" data-menu>Save & Exit to Title</button>
        </div>
      </div>
    `;
    this.root.appendChild(backdrop);

    backdrop.querySelector('[data-resume]').addEventListener('click', () => {
      backdrop.remove();
      this.engine.resumeGame();
    });
    backdrop.querySelector('[data-journal]').addEventListener('click', () => {
      backdrop.remove();
      this.engine.resumeGame();
      this.openJournalModal();
    });
    backdrop.querySelector('[data-checkpoint]').addEventListener('click', () => {
      backdrop.remove();
      this.engine.startChapter1({ resumeCheckpoint: true });
    });
    backdrop.querySelector('[data-menu]').addEventListener('click', () => {
      backdrop.remove();
      this.showTitleScreen();
    });
  }

  /* === 10. PERSONALIZED ENDING SCREEN === */
  showEndingScreen({ ending, playerName, summary, epilogue, evidenceCount, decisions }) {
    this._clearScreen();
    this._setHudVisible(false);

    const el = document.createElement('div');
    el.className = 'cinematic-screen';
    el.innerHTML = `
      <div class="cinematic-bg" style="background-image:url('./images/intro-foyer.jpg')"></div>
      <div class="cinematic-scrim"></div>
      <div class="modal-card" style="position:relative;z-index:2;width:min(94vw,600px)">
        <span class="ending-badge" style="color:${ending.accent}">${ending.badge}</span>
        <h2>${ending.title}</h2>
        <div class="modal-body-text">${summary}</div>
        <p style="font-size:0.86rem;color:var(--text-secondary);line-height:1.55">${epilogue}</p>
        <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--text-muted)">
          Protagonist: ${playerName} · Evidence: ${evidenceCount}/7 · Route: ${decisions.escape_route || 'Unfinished'} · Clock: ${decisions.clock_choice || '03:00'}
        </div>
        <div class="modal-actions">
          <button class="btn" id="btn-end-replay">Play Again</button>
          <button class="btn btn-primary" id="btn-end-title">Return to Title</button>
        </div>
      </div>
    `;
    this.root.appendChild(el);
    this.screenLayer = el;

    el.querySelector('#btn-end-replay').addEventListener('click', () => {
      this._clearScreen();
      this._setHudVisible(true);
      this.engine.startChapter1({ resumeCheckpoint: false });
    });
    el.querySelector('#btn-end-title').addEventListener('click', () => this.showTitleScreen());
  }
}
