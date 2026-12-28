/**
 * gameConfig.js
 * Central tuning file for movement, camera, survival mechanics, and graphics presets.
 * Edit these numbers anytime to change gameplay feel.
 */

export const GAME_CONFIG = {
  // Player movement (meters per second)
  player: {
    walkSpeed: 3.1,
    sprintSpeed: 5.5,
    crouchSpeed: 1.7,
    acceleration: 14.0,
    deceleration: 12.0,
    turnSpeed: 10.5,
    radius: 0.36,
    standingHeight: 1.72,
    crouchHeight: 1.05,
    maxHealth: 100,
    maxStamina: 100,
    staminaDrainSprint: 19,
    staminaRegenIdle: 17,
    staminaRegenWalk: 9,
    staminaRegenCrouch: 14,
    flashlightMaxBattery: 100,
    flashlightDrainRate: 1.45, // per second while ON
    flashlightFlickerThreshold: 22,
    interactRadius: 2.35,
    flareDuration: 5.2,
    flareStunRadius: 9.5,
    startingFlares: 2
  },

  // Third-person cinematic camera tuning
  camera: {
    fov: 56,
    fovSprint: 63,
    fovHide: 50,
    distance: 3.35,
    distanceCrouch: 2.65,
    distanceChase: 3.85,
    heightOffset: 1.68,
    shoulderOffset: 0.42,
    minPitch: -0.45,
    maxPitch: 0.62,
    smoothSpeed: 10.0,
    mouseSensitivity: 0.0026,
    touchSensitivity: 0.0044,
    near: 0.12,
    far: 90
  },

  // Noise radii emitted by player actions (in meters)
  noise: {
    crouchStep: 2.2,
    walkStep: 5.5,
    sprintStep: 13.5,
    creakBonus: 6.5,
    waterBonus: 4.5,
    doorOpen: 8.5,
    doorSlam: 15.0,
    plateBreak: 22.0,
    breakerFlip: 18.0,
    flareIgnite: 14.0
  },

  // Graphics quality presets (optimized for mid-range mobile + high-end desktop)
  graphicsPresets: {
    low: {
      label: 'Low',
      pixelRatioCap: 1.0,
      shadows: false,
      shadowMapSize: 512,
      rainCount: 240,
      dustCount: 90,
      fogDensity: 0.052,
      postGrain: false,
      antialias: false
    },
    medium: {
      label: 'Medium',
      pixelRatioCap: 1.5,
      shadows: true,
      shadowMapSize: 1024,
      rainCount: 550,
      dustCount: 180,
      fogDensity: 0.044,
      postGrain: true,
      antialias: true
    },
    high: {
      label: 'High',
      pixelRatioCap: 2.0,
      shadows: true,
      shadowMapSize: 2048,
      rainCount: 950,
      dustCount: 300,
      fogDensity: 0.038,
      postGrain: true,
      antialias: true
    }
  },

  // Scare intensity multipliers
  scareIntensity: {
    low: 0.5,
    normal: 1.0,
    high: 1.35
  }
};
