/**
 * GhostVoice.js
 * ============================================================================
 * Scary Ghost Voice Synthesizer for personalized lines such as:
 *   "Gobinda... I know you're hiding."
 * Combines:
 *  1) Web Speech API (deep, eerie slow pitch/rate voice) speaking the player's
 *     EXACT name when supported by the browser/OS.
 *  2) Simultaneous eerie procedural spectral bed (filtered breath whisper +
 *     ring-modulated haunting drone + stereo drift) so it ALWAYS sounds spooky
 *     even if SpeechSynthesis voices are unavailable.
 * ============================================================================
 */

import { saveManager } from '../core/SaveManager.js';

export class GhostVoice {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.lastSpokenAt = 0;
  }

  speak(text, { pan = 0, mode = 'ghost' } = {}) {
    if (!text) return;
    const settings = saveManager.state.settings;
    if (settings.voiceVolume <= 0.01) return;

    const nowMs = performance.now();
    if (nowMs - this.lastSpokenAt < 1800) return;
    this.lastSpokenAt = nowMs;

    // 1. Play haunting procedural ghost whisper bed under the voice
    this._playSpectralWhisperBed(pan, mode);

    // 2. Dynamic speech synthesis saying the player's chosen name aloud
    if (settings.voiceSynth && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);

        const voices = window.speechSynthesis.getVoices();
        // Prefer a darker/whispery English voice if available
        const pick =
          voices.find((v) => /en/i.test(v.lang) && /(google uk|daniel|oliver|samantha|microsoft mark|zira)/i.test(v.name)) ||
          voices.find((v) => /en/i.test(v.lang)) ||
          null;
        if (pick) utter.voice = pick;

        if (mode === 'radio') {
          utter.rate = 0.88;
          utter.pitch = 0.78;
          utter.volume = Math.min(1, settings.voiceVolume * 0.78);
        } else if (mode === 'child') {
          utter.rate = 0.76;
          utter.pitch = 1.45;
          utter.volume = Math.min(1, settings.voiceVolume * 0.68);
        } else {
          // Scary ghost voice (slow, low, eerie)
          utter.rate = 0.72;
          utter.pitch = 0.38;
          utter.volume = Math.min(1, settings.voiceVolume * 0.88);
        }

        window.speechSynthesis.speak(utter);
      } catch {
        // Silent fallback — spectral whisper bed + subtitle still plays
      }
    }
  }

  _playSpectralWhisperBed(pan = 0, mode = 'ghost') {
    const ctx = this.audio?.ctx;
    if (!ctx || !this.audio.noiseBuffer) return;

    const now = ctx.currentTime;
    const bus = this.audio.buses.voices;
    const out = this.audio._spatialize(bus, pan, 0);

    // Filtered eerie breath sweep
    const n = ctx.createBufferSource();
    n.buffer = this.audio.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4.6;
    bp.frequency.setValueAtTime(mode === 'child' ? 1400 : 720, now);
    bp.frequency.exponentialRampToValueAtTime(mode === 'child' ? 920 : 340, now + 1.8);
    bp.frequency.exponentialRampToValueAtTime(mode === 'child' ? 1550 : 610, now + 2.7);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(mode === 'radio' ? 0.14 : 0.24, now + 0.35);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 2.9);

    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(now);
    n.stop(now + 2.95);

    // Uncanny dissonant undertone swell
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sine';
    o2.type = 'sine';
    const base = mode === 'child' ? 392 : 98;
    o1.frequency.setValueAtTime(base, now);
    o2.frequency.setValueAtTime(base * 1.06, now); // minor-second eerie beat
    o1.frequency.exponentialRampToValueAtTime(base * 0.86, now + 2.6);

    const og = ctx.createGain();
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(mode === 'radio' ? 0.035 : 0.09, now + 0.4);
    og.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

    o1.connect(og);
    o2.connect(og);
    og.connect(out);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 2.85);
    o2.stop(now + 2.85);
  }
}
