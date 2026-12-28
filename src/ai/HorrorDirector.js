/**
 * HorrorDirector.js
 * Dynamic pacing system that evaluates exploration time, darkness duration,
 * noise level, player hiding habits, evidence found, and decisions to
 * trigger organic scares, whispers, personalized texts, blackouts, and apparitions.
 * Balances quiet suspense -> escalation -> terror -> relief.
 */

import { STORY_CH1 } from '../data/storyCh1.js';
import { formatPersonalized } from '../core/Personalizer.js';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { saveManager } from '../core/SaveManager.js';

export class HorrorDirector {
  constructor() {
    this.exploreTime = 0;
    this.darkTime = 0;
    this.tension = 0.15;
    this.eventCooldown = 14;
    this.smsIndex = 0;
    this.whisperIndex = 0;
    this.lastEventType = '';
  }

  reset() {
    this.exploreTime = 0;
    this.darkTime = 0;
    this.tension = 0.15;
    this.eventCooldown = 12;
  }

  update(dt, ctx) {
    const {
      playerName,
      flashlightOn,
      playerHidden,
      chaseActive,
      recentNoise,
      evidenceCount,
      decisions,
      callbacks
    } = ctx;

    this.exploreTime += dt;
    if (!flashlightOn) this.darkTime += dt;
    else this.darkTime = Math.max(0, this.darkTime - dt * 0.4);

    // Dynamic tension score (0..1)
    const mult = GAME_CONFIG.scareIntensity[saveManager.state.settings.scareIntensity] ?? 1;
    let targetTension = 0.18 + Math.min(0.35, evidenceCount * 0.06);
    if (!flashlightOn) targetTension += 0.18;
    if (recentNoise > 8) targetTension += 0.22;
    if (decisions.answered_mimic) targetTension += 0.16;
    if (chaseActive) targetTension = 1.0;

    this.tension += (targetTension - this.tension) * Math.min(1, dt * 0.35);

    if (chaseActive) return;

    this.eventCooldown -= dt * (0.75 + this.tension * 0.65) * mult;
    if (this.eventCooldown <= 0) {
      this.eventCooldown = 16 + Math.random() * 14 - this.tension * 4;
      this._triggerDynamicEvent(playerName, playerHidden, callbacks);
    }
  }

  _triggerDynamicEvent(playerName, playerHidden, cb) {
    const pool = ['whisper', 'sms', 'door_creak', 'blackout', 'distant_steps', 'apparition'];
    // Filter out immediate repeat
    const choices = pool.filter((p) => p !== this.lastEventType);
    let pick = choices[Math.floor(Math.random() * choices.length)];
    if (playerHidden && Math.random() < 0.62) {
      pick = 'whisper'; // spine-chilling: "Gobinda... I know you're hiding."
    }
    this.lastEventType = pick;

    switch (pick) {
      case 'whisper': {
        const line = playerHidden
          ? formatPersonalized("{name}... I know you're hiding.", playerName)
          : formatPersonalized(STORY_CH1.ghostWhispers[this.whisperIndex % STORY_CH1.ghostWhispers.length], playerName);
        this.whisperIndex++;
        cb.onGhostWhisper?.(line, Math.random() > 0.5 ? -0.65 : 0.65);
        break;
      }
      case 'sms': {
        const msg = STORY_CH1.smsPool[this.smsIndex % STORY_CH1.smsPool.length];
        this.smsIndex++;
        cb.onSms?.(msg.sender, formatPersonalized(msg.body, playerName));
        break;
      }
      case 'door_creak': {
        cb.onDoorCreak?.(Math.random() > 0.5 ? -0.75 : 0.75);
        break;
      }
      case 'blackout': {
        cb.onBlackout?.(2.4);
        break;
      }
      case 'distant_steps': {
        cb.onDistantSteps?.(Math.random() > 0.5 ? -0.8 : 0.8);
        break;
      }
      case 'apparition': {
        cb.onApparition?.();
        break;
      }
      default:
        break;
    }
  }
}
