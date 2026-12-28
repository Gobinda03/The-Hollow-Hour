/**
 * SaveManager.js
 * Persistent localStorage save system storing player identity, chapter unlocks,
 * checkpoints, inventory, collected evidence, decisions, endings, and settings.
 */

const STORAGE_KEY = 'the_hollow_hour_save_v1';

const DEFAULT_SETTINGS = {
  graphics: 'auto', // 'auto' | 'low' | 'medium' | 'high'
  musicVolume: 0.75,
  sfxVolume: 0.85,
  voiceVolume: 0.9,
  subtitles: true,
  reducedMotion: false,
  reducedFlashing: false,
  scareIntensity: 'normal', // 'low' | 'normal' | 'high'
  leftHanded: false,
  joystickSensitivity: 1.0,
  buttonScale: 1.0,
  cameraSensitivity: 1.0,
  voiceSynth: true
};

function createFreshState() {
  return {
    version: 1,
    hasProfile: false,
    playerName: '',
    appearanceId: 'investigator',
    currentChapter: 1,
    unlockedChapters: [1],
    checkpoint: null, // { room, x, z, yaw, inventory, evidence, decisions, health, battery, flares, flags }
    inventory: [],
    evidence: [],
    decisions: {},
    hidingCounts: {},
    discoveredEndings: [],
    lastPlayedAt: null,
    settings: { ...DEFAULT_SETTINGS }
  };
}

class SaveManager {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createFreshState();
      const parsed = JSON.parse(raw);
      return {
        ...createFreshState(),
        ...parsed,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings || {})
        }
      };
    } catch {
      return createFreshState();
    }
  }

  persist() {
    try {
      this.state.lastPlayedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (err) {
      console.warn('[SaveManager] Failed to persist save:', err);
    }
  }

  setProfile(name, appearanceId) {
    this.state.hasProfile = true;
    this.state.playerName = name;
    this.state.appearanceId = appearanceId;
    this.state.currentChapter = 1;
    this.state.inventory = [];
    this.state.evidence = [];
    this.state.decisions = {};
    this.state.hidingCounts = {};
    this.state.checkpoint = null;
    this.persist();
  }

  resetCampaignKeepMeta() {
    const keep = {
      settings: { ...this.state.settings },
      discoveredEndings: [...this.state.discoveredEndings],
      unlockedChapters: [...this.state.unlockedChapters]
    };
    this.state = {
      ...createFreshState(),
      ...keep
    };
    this.persist();
  }

  saveCheckpoint(cp) {
    this.state.checkpoint = JSON.parse(JSON.stringify(cp));
    this.state.inventory = [...(cp.inventory || [])];
    this.state.evidence = [...(cp.evidence || [])];
    this.state.decisions = { ...(cp.decisions || {}) };
    this.state.hidingCounts = { ...(cp.hidingCounts || {}) };
    this.persist();
  }

  clearCheckpoint() {
    this.state.checkpoint = null;
    this.persist();
  }

  unlockChapter(id) {
    if (!this.state.unlockedChapters.includes(id)) {
      this.state.unlockedChapters.push(id);
      this.state.unlockedChapters.sort((a, b) => a - b);
      this.persist();
    }
  }

  recordEnding(endingId) {
    if (!this.state.discoveredEndings.includes(endingId)) {
      this.state.discoveredEndings.push(endingId);
      this.persist();
    }
  }

  updateSettings(partial) {
    this.state.settings = { ...this.state.settings, ...partial };
    this.persist();
  }

  getEffectiveGraphicsPreset() {
    const g = this.state.settings.graphics;
    if (g !== 'auto') return g;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    if (isMobile && (cores <= 4 || mem <= 4)) return 'low';
    if (isMobile) return 'medium';
    return 'high';
  }
}

export const saveManager = new SaveManager();
