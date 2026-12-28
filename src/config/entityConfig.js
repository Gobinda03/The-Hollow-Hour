/**
 * entityConfig.js
 * Tuning parameters for every supernatural entity's intelligence and detection.
 * Edit these values to adjust difficulty, hearing sensitivity, and pursuit fairness.
 */

export const ENTITY_CONFIG = {
  boneHound: {
    id: 'boneHound',
    name: 'The Bone Hound',
    description: 'An elongated, spiked predator that stalks by sound and remembers where you hide.',
    patrolSpeed: 2.15,
    stalkSpeed: 2.85,
    chaseSpeed: 4.55,
    searchSpeed: 2.4,
    visionRange: 10.5,
    visionFovDeg: 108,
    hearingMultiplier: 1.35, // extra sensitive to noise
    flashlightAlertRange: 12.0,
    attackRange: 1.42,
    attackDamage: 34,
    attackCooldown: 2.4,
    searchDuration: 7.5,
    loseSightTime: 4.2,
    hidingSpotMemoryThreshold: 2 // after hiding in same spot twice, it checks inside!
  },

  mourningVeil: {
    id: 'mourningVeil',
    name: 'The Mourning Veil',
    description: 'A spectral weeping figure who drifts between mirrors, curtains, and shadows.',
    patrolSpeed: 1.45,
    stalkSpeed: 2.05,
    chaseSpeed: 3.35,
    searchSpeed: 1.65,
    visionRange: 13.0,
    visionFovDeg: 135,
    hearingMultiplier: 0.72,
    flashlightAngerRate: 1.0, // shining flashlight on her angers her faster
    attackRange: 1.55,
    attackDamage: 24,
    attackCooldown: 3.2,
    searchDuration: 6.0,
    loseSightTime: 3.6,
    hidingSpotMemoryThreshold: 3
  },

  mimic: {
    id: 'mimic',
    name: 'The Mimic',
    description: 'Calls your name through static, locked doors, and empty hallways.',
    whisperCooldownMin: 24,
    whisperCooldownMax: 44
  },

  hollowChild: {
    id: 'hollowChild',
    name: 'The Hollow Child',
    description: 'Appears silently near key thresholds, pointing toward secrets—or traps.',
    appearanceDuration: 4.6
  }
};
