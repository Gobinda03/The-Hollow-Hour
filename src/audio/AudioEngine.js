/**
 * AudioEngine.js
 * Spatial stereo Web Audio API sound engine.
 * - Unlocks cleanly on first user interaction (mobile Chrome & Safari compliant).
 * - Checks `src/config/audioManifest.js` first so you can drop any custom
 *   .mp3/.wav/.ogg file into `public/audio/` and override procedurals instantly.
 * - Separate gain buses: ambience/music, sfx, voices.
 * - True stereo panning + distance attenuation so headphones reveal threats!
 */

import { AUDIO_MANIFEST } from '../config/audioManifest.js';
import { saveManager } from '../core/SaveManager.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;
    this.buffers = new Map();
    this.buses = {};
    this.noiseBuffer = null;

    // Looping nodes
    this.rainNode = null;
    this.droneNode = null;
    this.chaseGain = null;
    this.heartbeatTimer = 0;
    this.clockTimer = 0;
    this.breathTimer = 0;
    this.clockRunning = true;
    this.chaseLevel = 0;
    this.dangerLevel = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Master -> compressor (protects ears against harsh spikes) -> destination
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 5;
      comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.92;
      this.master.connect(comp);

      this.buses.music = this.ctx.createGain();
      this.buses.ambience = this.ctx.createGain();
      this.buses.sfx = this.ctx.createGain();
      this.buses.voices = this.ctx.createGain();

      this.buses.music.connect(this.master);
      this.buses.ambience.connect(this.master);
      this.buses.sfx.connect(this.master);
      this.buses.voices.connect(this.master);

      // Shared white-noise buffer for rain, static, whispers, breaths, thunder
      const len = this.ctx.sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.applySettings();
      this._preloadManifest();
      this._startAmbienceBeds();
      this.unlocked = true;
    } catch (err) {
      console.warn('[AudioEngine] Web Audio init failed:', err);
    }
  }

  async _preloadManifest() {
    for (const [key, entry] of Object.entries(AUDIO_MANIFEST)) {
      if (!entry.url) continue;
      try {
        const res = await fetch(entry.url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(arr);
        this.buffers.set(key, buf);
      } catch {
        // Fallback procedural audio stays active cleanly
      }
    }
  }

  applySettings() {
    if (!this.ctx) return;
    const s = saveManager.state.settings;
    const now = this.ctx.currentTime;
    this.buses.music.gain.setTargetAtTime(this.muted ? 0 : s.musicVolume, now, 0.08);
    this.buses.ambience.gain.setTargetAtTime(this.muted ? 0 : s.musicVolume * 0.9, now, 0.08);
    this.buses.sfx.gain.setTargetAtTime(this.muted ? 0 : s.sfxVolume, now, 0.06);
    this.buses.voices.gain.setTargetAtTime(this.muted ? 0 : s.voiceVolume, now, 0.06);
  }

  setPaused(paused) {
    if (!this.ctx) return;
    if (paused) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {});
  }

  _startAmbienceBeds() {
    if (!this.ctx) return;

    // 1. Monsoon rain bed (bandpass + lowpass filtered continuous noise)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;

    const rainLP = this.ctx.createBiquadFilter();
    rainLP.type = 'lowpass';
    rainLP.frequency.value = 1150;

    const rainHP = this.ctx.createBiquadFilter();
    rainHP.type = 'highpass';
    rainHP.frequency.value = 260;

    const rainGain = this.ctx.createGain();
    rainGain.gain.value = 0.095;

    rainSrc.connect(rainLP);
    rainLP.connect(rainHP);
    rainHP.connect(rainGain);
    rainGain.connect(this.buses.ambience);
    rainSrc.start();
    this.rainNode = rainGain;

    // 2. Dark cinematic atmospheric drone (detuned dual oscillators + subtle LFO)
    const d1 = this.ctx.createOscillator();
    const d2 = this.ctx.createOscillator();
    d1.type = 'sawtooth';
    d2.type = 'triangle';
    d1.frequency.value = 41.2; // E1 low dread
    d2.frequency.value = 42.1; // subtle beating dissonance

    const dFilter = this.ctx.createBiquadFilter();
    dFilter.type = 'lowpass';
    dFilter.frequency.value = 140;

    const dGain = this.ctx.createGain();
    dGain.gain.value = 0.08;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(dFilter.frequency);
    lfo.start();

    d1.connect(dFilter);
    d2.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(this.buses.music);
    d1.start();
    d2.start();
    this.droneNode = dGain;
    this.droneFilter = dFilter;

    // 3. Chase rhythmic sub-pulse (ramps up dynamically during pursuit)
    const cOsc = this.ctx.createOscillator();
    cOsc.type = 'sawtooth';
    cOsc.frequency.value = 65;
    const cFilter = this.ctx.createBiquadFilter();
    cFilter.type = 'lowpass';
    cFilter.frequency.value = 210;
    const cGain = this.ctx.createGain();
    cGain.gain.value = 0.0001;
    cOsc.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(this.buses.music);
    cOsc.start();
    this.chaseGain = cGain;
    this.chaseFilter = cFilter;
  }

  /**
   * Compute stereo pan (-1..1) and volume attenuation from 3D world coords.
   */
  _spatialize(busNode, pan = 0, distance = 0, maxDist = 24) {
    const atten = distance <= 0 ? 1 : Math.max(0.06, 1 - distance / maxDist);
    const gain = this.ctx.createGain();
    gain.gain.value = atten * atten;

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(busNode);
    } else {
      gain.connect(busNode);
    }
    return gain;
  }

  playManifestIfAvailable(key, { pan = 0, distance = 0, volume = 1 } = {}) {
    if (!this.ctx || !this.buffers.has(key)) return false;
    const entry = AUDIO_MANIFEST[key];
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.get(key);
    const bus = this.buses[entry.bus] || this.buses.sfx;
    const out = this._spatialize(bus, pan, distance);
    out.gain.value *= (entry.volume ?? 0.6) * volume;
    src.connect(out);
    src.start();
    return true;
  }

  update(dt, { danger = 0, chasing = false, staminaPct = 1, active = false } = {}) {
    if (!this.ctx || !active) return;
    const now = this.ctx.currentTime;
    this.dangerLevel += (danger - this.dangerLevel) * Math.min(1, dt * 3);
    const targetChase = chasing ? 1 : 0;
    this.chaseLevel += (targetChase - this.chaseLevel) * Math.min(1, dt * 2.5);

    if (this.droneNode) {
      const targetDrone = 0.06 + this.dangerLevel * 0.14;
      this.droneNode.gain.setTargetAtTime(targetDrone, now, 0.25);
      this.droneFilter.frequency.setTargetAtTime(115 + this.dangerLevel * 220, now, 0.3);
    }

    if (this.chaseGain) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 8.5);
      const val = this.chaseLevel * (0.04 + pulse * 0.16);
      this.chaseGain.gain.setTargetAtTime(val, now, 0.08);
      this.chaseFilter.frequency.setTargetAtTime(150 + this.chaseLevel * 290 * pulse, now, 0.08);
    }

    // Heartbeat when danger is high
    if (this.dangerLevel > 0.32 || chasing) {
      const interval = Math.max(0.42, 1.15 - this.dangerLevel * 0.68);
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        this.playHeartbeat(0.18 + this.dangerLevel * 0.42);
      }
    }

    // Heavy breathing when stamina is low
    if (staminaPct < 0.48) {
      this.breathTimer += dt;
      if (this.breathTimer >= 1.55) {
        this.breathTimer = 0;
        this.playBreath((1 - staminaPct) * 0.28);
      }
    }

    // Distant grandfather clock tick in mansion
    if (this.clockRunning) {
      this.clockTimer += dt;
      if (this.clockTimer >= 1.0) {
        this.clockTimer = 0;
        this.playClockTick();
      }
    }
  }

  // === PROCEDURAL HORROR SOUND BANK ===

  playFootstep(surface = 'wood', volume = 0.35, pan = 0) {
    if (!this.ctx) return;
    const key = surface === 'water' ? 'footstepWater' : surface === 'creak' ? 'footstepCreak' : 'footstepWood';
    if (this.playManifestIfAvailable(key, { pan, volume })) return;

    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, 0);

    // Thud transient
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = surface === 'water' ? 190 : surface === 'stone' ? 140 : 95;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.085);
    g.gain.setValueAtTime(volume * 0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);

    // Splash / scuff noise
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = surface === 'water' ? 1850 : 620 + Math.random() * 180;
    bp.Q.value = surface === 'water' ? 1.8 : 2.5;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(volume * (surface === 'water' ? 0.35 : 0.18), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'water' ? 0.16 : 0.065));
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(now);
    n.stop(now + 0.2);

    // Floorboard creak!
    if (surface === 'creak') {
      const cr = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      cr.type = 'sawtooth';
      cr.frequency.setValueAtTime(240 + Math.random() * 65, now + 0.02);
      cr.frequency.linearRampToValueAtTime(165, now + 0.24);
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = 540;
      cf.Q.value = 6.5;
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(volume * 0.24, now + 0.06);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      cr.connect(cf);
      cf.connect(cg);
      cg.connect(out);
      cr.start(now + 0.02);
      cr.stop(now + 0.3);
    }
  }

  playHeartbeat(intensity = 0.4) {
    if (!this.ctx || this.playManifestIfAvailable('heartbeat', { volume: intensity })) return;
    const now = this.ctx.currentTime;
    const thump = (offset, amp, freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(amp * intensity, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.buses.sfx);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    thump(0, 0.72, 62);
    thump(0.18, 0.46, 52);
  }

  playBreath(intensity = 0.2) {
    if (!this.ctx || this.playManifestIfAvailable('breath', { volume: intensity })) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.linearRampToValueAtTime(520, now + 0.55);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(intensity, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.buses.sfx);
    n.start(now);
    n.stop(now + 0.65);
  }

  playThunder(pan = 0) {
    if (!this.ctx || this.playManifestIfAvailable('thunder', { pan })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.ambience, pan, 0);
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(68, now + 2.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.65, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
    n.connect(lp);
    lp.connect(g);
    g.connect(out);
    n.start(now);
    n.stop(now + 2.9);
  }

  playClockTick() {
    if (!this.ctx || this.playManifestIfAvailable('clockTick')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(Math.random() > 0.5 ? 1180 : 960, now);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 8;
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
    osc.connect(f);
    f.connect(g);
    g.connect(this.buses.ambience);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playClockChime() {
    if (!this.ctx || this.playManifestIfAvailable('clockChime')) return;
    const now = this.ctx.currentTime;
    const partials = [196, 392, 587.3, 795];
    partials.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 2.4);
      g.gain.setValueAtTime(0.18 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 2.6);
      osc.connect(g);
      g.connect(this.buses.sfx);
      osc.start(now);
      osc.stop(now + 2.7);
    });
  }

  playDoorCreak(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('doorCreak', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.linearRampToValueAtTime(310, now + 0.35);
    osc.frequency.linearRampToValueAtTime(140, now + 0.72);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 690;
    bp.Q.value = 7.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    osc.connect(bp);
    bp.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  playDoorSlam(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('doorSlam', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.38);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 780;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.65, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(out);
    n.start(now);
    n.stop(now + 0.28);
  }

  playDoorLocked() {
    if (!this.ctx || this.playManifestIfAvailable('doorLocked')) return;
    const now = this.ctx.currentTime;
    [0, 0.11].forEach((off) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(210, now + off);
      osc.frequency.exponentialRampToValueAtTime(75, now + off + 0.06);
      g.gain.setValueAtTime(0.14, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.08);
      osc.connect(g);
      g.connect(this.buses.sfx);
      osc.start(now + off);
      osc.stop(now + off + 0.09);
    });
  }

  playPlateBreak(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('plateBreak', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance);
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.032 + Math.random() * 0.03;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1900 + Math.random() * 2100, t);
      osc.frequency.exponentialRampToValueAtTime(800, t + 0.11);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  playClick(high = true) {
    if (!this.ctx || this.playManifestIfAvailable('flashlightClick')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1400 : 950, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.buses.sfx);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playPickup() {
    if (!this.ctx || this.playManifestIfAvailable('pickup')) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + idx * 0.07);
      g.gain.linearRampToValueAtTime(0.12, now + idx * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
      osc.connect(g);
      g.connect(this.buses.sfx);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.28);
    });
  }

  playBreaker() {
    if (!this.ctx || this.playManifestIfAvailable('breakerSwitch')) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc.connect(g);
    g.connect(this.buses.sfx);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  playPhoneRing(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('phoneRing', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance);
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.frequency.value = 440;
    o2.frequency.value = 480;
    const g = this.ctx.createGain();
    for (let i = 0; i < 6; i++) {
      g.gain.setValueAtTime(0.22, now + i * 0.09);
      g.gain.setValueAtTime(0.02, now + i * 0.09 + 0.045);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    o1.connect(g);
    o2.connect(g);
    g.connect(out);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.68);
    o2.stop(now + 0.68);
  }

  playRadioStatic(duration = 1.4, pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('radioStatic', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance);
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1950;
    bp.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(now);
    n.stop(now + duration + 0.05);
  }

  playFlare() {
    if (!this.ctx || this.playManifestIfAvailable('flareIgnite')) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(850, now + 2.0);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.buses.sfx);
    n.start(now);
    n.stop(now + 2.25);
  }

  playBoneHoundGrowl(pan = 0, distance = 0, roar = false) {
    const key = roar ? 'boneHoundRoar' : 'boneHoundGrowl';
    if (!this.ctx || this.playManifestIfAvailable(key, { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.voices, pan, distance, 26);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(roar ? 140 : 68, now);
    osc.frequency.exponentialRampToValueAtTime(roar ? 48 : 38, now + (roar ? 1.1 : 0.72));

    // Growl texture AM modulation
    const mod = this.ctx.createOscillator();
    const modG = this.ctx.createGain();
    mod.frequency.value = roar ? 26 : 19;
    modG.gain.value = 0.25;
    mod.connect(modG);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = roar ? 540 : 280;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(roar ? 0.58 : 0.36, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + (roar ? 1.25 : 0.8));

    modG.connect(g.gain);
    osc.connect(f);
    f.connect(g);
    g.connect(out);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 1.3);
    mod.stop(now + 1.3);
  }

  playBoneClick(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('boneHoundClick', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.sfx, pan, distance, 22);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 + Math.random() * 450, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playVeilWeep(pan = 0, distance = 0) {
    if (!this.ctx || this.playManifestIfAvailable('veilWeep', { pan, distance })) return;
    const now = this.ctx.currentTime;
    const out = this._spatialize(this.buses.voices, pan, distance, 24);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.85);
    osc.frequency.exponentialRampToValueAtTime(530, now + 1.2);
    osc.frequency.exponentialRampToValueAtTime(390, now + 1.9);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 2.05);
  }

  playScareSting(power = 1) {
    if (!this.ctx) return;
    const mult = GAME_CONFIG.scareIntensity[saveManager.state.settings.scareIntensity] ?? 1;
    const amp = Math.min(1, 0.32 * power * mult);
    if (this.playManifestIfAvailable('scareSting', { volume: amp })) return;

    const now = this.ctx.currentTime;
    [138.6, 146.8, 293.7, 587.3, 622.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 1.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amp / (i + 1.6), now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.6);
      osc.connect(g);
      g.connect(this.buses.music);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  dispose() {
    this.ctx?.close().catch(() => {});
  }
}
