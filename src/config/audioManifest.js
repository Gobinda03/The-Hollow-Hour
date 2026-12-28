/**
 * audioManifest.js
 * ============================================================================
 * SINGLE FILE TO REPLACE ANY SOUND, MUSIC, OR VOICE IN THE HOLLOW HOUR.
 * ----------------------------------------------------------------------------
 * Drop your custom audio files into `public/audio/` and change `url` below
 * from `null` to `'./audio/your-file.mp3'`.
 *
 * When `url` is `null` (or fails to load), the game automatically generates
 * rich spatial Web Audio procedural sound & scary ghost voices so everything
 * works seamlessly out of the box.
 * ============================================================================
 */

export const AUDIO_MANIFEST = {
  // === AMBIENCE & MUSIC BUS ===
  rainLoop: {
    url: null, // e.g. './audio/rain-loop.mp3'
    bus: 'ambience',
    loop: true,
    volume: 0.42
  },
  droneLoop: {
    url: null, // e.g. './audio/drone-loop.mp3'
    bus: 'music',
    loop: true,
    volume: 0.28
  },
  chaseMusic: {
    url: null, // e.g. './audio/chase-pulse.mp3'
    bus: 'music',
    loop: true,
    volume: 0.48
  },

  // === ENVIRONMENTAL SFX BUS ===
  thunder: {
    url: null, // e.g. './audio/thunder.wav'
    bus: 'sfx',
    volume: 0.72
  },
  footstepWood: {
    url: null,
    bus: 'sfx',
    volume: 0.36
  },
  footstepCreak: {
    url: null,
    bus: 'sfx',
    volume: 0.52
  },
  footstepWater: {
    url: null,
    bus: 'sfx',
    volume: 0.45
  },
  doorCreak: {
    url: null,
    bus: 'sfx',
    volume: 0.55
  },
  doorSlam: {
    url: null,
    bus: 'sfx',
    volume: 0.85
  },
  doorLocked: {
    url: null,
    bus: 'sfx',
    volume: 0.58
  },
  clockTick: {
    url: null,
    bus: 'sfx',
    volume: 0.35
  },
  clockStop: {
    url: null,
    bus: 'sfx',
    volume: 0.7
  },
  clockChime: {
    url: null,
    bus: 'sfx',
    volume: 0.8
  },
  plateBreak: {
    url: null,
    bus: 'sfx',
    volume: 0.78
  },
  breakerSwitch: {
    url: null,
    bus: 'sfx',
    volume: 0.68
  },
  radioStatic: {
    url: null,
    bus: 'sfx',
    volume: 0.42
  },
  phoneRing: {
    url: null,
    bus: 'sfx',
    volume: 0.62
  },
  pickup: {
    url: null,
    bus: 'sfx',
    volume: 0.52
  },
  flashlightClick: {
    url: null,
    bus: 'sfx',
    volume: 0.48
  },
  flareIgnite: {
    url: null,
    bus: 'sfx',
    volume: 0.78
  },
  heartbeat: {
    url: null,
    bus: 'sfx',
    volume: 0.6
  },
  breath: {
    url: null,
    bus: 'sfx',
    volume: 0.46
  },
  scareSting: {
    url: null,
    bus: 'music',
    volume: 0.65
  },

  // === ENTITY & GHOST VOICE BUS ===
  boneHoundClick: {
    url: null,
    bus: 'sfx',
    volume: 0.65
  },
  boneHoundGrowl: {
    url: null,
    bus: 'voices',
    volume: 0.72
  },
  boneHoundRoar: {
    url: null,
    bus: 'voices',
    volume: 0.86
  },
  veilWeep: {
    url: null,
    bus: 'voices',
    volume: 0.62
  },
  mimicWhisper: {
    url: null,
    bus: 'voices',
    volume: 0.68
  }
};
