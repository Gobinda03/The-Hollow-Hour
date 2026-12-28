/**
 * GameEngine.js
 * Central Three.js 3D survival-horror engine coordinating:
 *  - Renderer, adaptive DPR, graphics presets, auto-pause on tab hide
 *  - Interconnected Chapter 1 mansion, weather FX, lighting & flashlight
 *  - Third-person cinematic protagonist, smooth movement, collisions & camera
 *  - Intelligent multi-entity AI (Bone Hound, Mourning Veil, Mimic, Hollow Child)
 *  - HorrorDirector dynamic pacing, spatial audio & scary ghost voice
 *  - Interactive objects, puzzles, hiding memory, flares, two escapes & checkpoints
 */

import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { ENTITY_CONFIG } from '../config/entityConfig.js';
import { APPEARANCES } from '../data/appearances.js';
import { STORY_CH1 } from '../data/storyCh1.js';
import { resolveEnding } from '../data/endings.js';
import { eventBus } from './EventBus.js';
import { saveManager } from './SaveManager.js';
import { formatPersonalized } from './Personalizer.js';
import { InputManager } from './InputManager.js';
import { AudioEngine } from '../audio/AudioEngine.js';
import { GhostVoice } from '../audio/GhostVoice.js';
import { TextureFactory } from '../world/TextureFactory.js';
import { Chapter1House, WAYPOINTS } from '../world/Chapter1House.js';
import { WeatherFX } from '../world/WeatherFX.js';
import { Protagonist3D } from '../characters/Protagonist3D.js';
import {
  buildBoneHoundModel,
  buildMourningVeilModel,
  buildMimicModel,
  buildHollowChildModel
} from '../characters/EntityModels3D.js';
import { EntityAI } from '../ai/EntityAI.js';
import { HorrorDirector } from '../ai/HorrorDirector.js';

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new InputManager(canvas);
    this.audio = new AudioEngine();
    this.ghostVoice = new GhostVoice(this.audio);
    this.textures = new TextureFactory();
    this.director = new HorrorDirector();

    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'modal' | 'ending'
    this.time = 0;
    this.rafId = null;
    this.lastFrame = 0;
    this.worldBuilt = false;

    // Player live state
    this.playerPos = new THREE.Vector3(0, 0, 7.6);
    this.playerVel = new THREE.Vector3();
    this.playerYaw = Math.PI; // face north into the foyer clock
    this.camYaw = Math.PI;
    this.camPitch = 0.08;
    this.health = GAME_CONFIG.player.maxHealth;
    this.stamina = GAME_CONFIG.player.maxStamina;
    this.battery = GAME_CONFIG.player.flashlightMaxBattery;
    this.flashlightOn = true;
    this.flares = GAME_CONFIG.player.startingFlares;
    this.flareActiveTimer = 0;
    this.hiddenSpotId = null;
    this.stepTimer = 0;
    this.recentNoise = 0;
    this.currentRoomId = 'foyer';
    this.currentInteractable = null;

    // Campaign / Chapter 1 live state
    this.inventory = [];
    this.evidence = [];
    this.decisions = {};
    this.hidingCounts = {};
    this.flags = {};
    this.chaseActive = false;

    // Apparition timers
    this.mimicTimer = 0;
    this.hollowChildTimer = 0;

    this._initRenderer();
    this._bindEvents();
    this._startLoop();
  }

  _initRenderer() {
    const presetName = saveManager.getEffectiveGraphicsPreset();
    const preset = GAME_CONFIG.graphicsPresets[presetName] || GAME_CONFIG.graphicsPresets.medium;
    this.preset = preset;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070c12);
    this.scene.fog = new THREE.FogExp2(0x080f17, preset.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.camera.fov,
      window.innerWidth / window.innerHeight,
      GAME_CONFIG.camera.near,
      GAME_CONFIG.camera.far
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: preset.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.26;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Player flashlight (volumetric warm-halogen beam calibrated for physical decay)
    this.flashlight = new THREE.SpotLight(0xfff0cf, 48, 26, Math.PI / 4.0, 0.55, 1.25);
    this.flashlight.castShadow = preset.shadows;
    this.flashlight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Soft shoulder rim fill so protagonist anime silhouette always pops cleanly
    this.playerFill = new THREE.PointLight(0x88b2db, 6.2, 7.5, 1.4);
    this.scene.add(this.playerFill);

    // Defensive Salt Flare bright light
    this.flareLight = new THREE.PointLight(0xff7744, 0, 18, 1.2);
    this.scene.add(this.flareLight);

    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  applyGraphicsSettings() {
    const presetName = saveManager.getEffectiveGraphicsPreset();
    const preset = GAME_CONFIG.graphicsPresets[presetName] || GAME_CONFIG.graphicsPresets.medium;
    this.preset = preset;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    this.renderer.shadowMap.enabled = preset.shadows;
    this.flashlight.castShadow = preset.shadows;
    if (this.scene.fog) this.scene.fog.density = preset.fogDensity;
    this.audio.applySettings();
  }

  _buildWorld() {
    // Clear previous world objects if rebuilding
    if (this.house) this.scene.remove(this.house.root);
    if (this.protagonist) this.scene.remove(this.protagonist.root);
    if (this.weather) {
      this.scene.remove(this.weather.dust, this.weather.rain, this.weather.lightningLight);
    }
    if (this.entities) {
      for (const e of this.entities) this.scene.remove(e.root);
    }
    if (this.mimicModel) this.scene.remove(this.mimicModel.root);
    if (this.hollowChildModel) this.scene.remove(this.hollowChildModel.root);

    this.house = new Chapter1House(this.scene, this.textures);
    this.weather = new WeatherFX(this.scene, this.preset);

    const ap =
      APPEARANCES.find((a) => a.id === saveManager.state.appearanceId) || APPEARANCES[0];
    this.protagonist = new Protagonist3D(ap, this.textures.getToonGradient());
    this.protagonist.root.position.copy(this.playerPos);
    this.scene.add(this.protagonist.root);

    // Distinct 3D nightmare entities (user reference designs!)
    this.boneHound = new EntityAI({
      id: 'boneHound',
      config: ENTITY_CONFIG.boneHound,
      model: buildBoneHoundModel(),
      waypoints: WAYPOINTS,
      startPos: { x: 0, z: -18 }
    });
    this.mourningVeil = new EntityAI({
      id: 'mourningVeil',
      config: ENTITY_CONFIG.mourningVeil,
      model: buildMourningVeilModel(),
      waypoints: WAYPOINTS.filter((w) => w.room !== 'cellar'),
      startPos: { x: -13, z: -5.5 }
    });
    this.entities = [this.boneHound, this.mourningVeil];
    for (const e of this.entities) this.scene.add(e.root);

    // Brief apparition models
    this.mimicModel = buildMimicModel();
    this.mimicModel.root.visible = false;
    this.scene.add(this.mimicModel.root);

    this.hollowChildModel = buildHollowChildModel();
    this.hollowChildModel.root.visible = false;
    this.scene.add(this.hollowChildModel.root);

    this.worldBuilt = true;
  }

  startChapter1({ resumeCheckpoint = false } = {}) {
    this.audio.unlock();
    const cp = resumeCheckpoint ? saveManager.state.checkpoint : null;

    if (cp) {
      this.playerPos.set(cp.x, 0, cp.z);
      this.playerYaw = cp.yaw ?? Math.PI;
      this.camYaw = this.playerYaw;
      this.health = cp.health ?? 100;
      this.battery = cp.battery ?? 100;
      this.flares = cp.flares ?? 2;
      this.inventory = [...(cp.inventory || [])];
      this.evidence = [...(cp.evidence || [])];
      this.decisions = { ...(cp.decisions || {}) };
      this.hidingCounts = { ...(cp.hidingCounts || {}) };
      this.flags = { ...(cp.flags || {}) };
    } else {
      this.playerPos.set(0, 0, 6.0);
      this.playerYaw = Math.PI;
      this.camYaw = Math.PI;
      this.camPitch = 0.06;
      this.health = GAME_CONFIG.player.maxHealth;
      this.stamina = GAME_CONFIG.player.maxStamina;
      this.battery = GAME_CONFIG.player.flashlightMaxBattery;
      this.flares = GAME_CONFIG.player.startingFlares;
      this.inventory = [];
      this.evidence = [];
      this.decisions = {};
      this.hidingCounts = {};
      this.flags = {};
    }

    this.hiddenSpotId = null;
    this.chaseActive = false;
    this.flashlightOn = true;
    this.director.reset();
    this._buildWorld();

    // Restore visual states if resuming
    if (this.flags.powerOn) this.house.setPowerOn(true);
    if (this.flags.cellarUnlocked) this.house.unlockCellarDoor();
    if (this.flags.clockTime) this.house.setClockDials(this.flags.clockTime);
    for (const inter of this.house.interactables) {
      if (this.flags[`picked_${inter.id}`] && inter.mesh) {
        inter.mesh.visible = false;
        inter.disabled = true;
      }
    }

    // Wake Mourning Veil softly if power restored or mid-run
    if (this.flags.veilAwake) this.mourningVeil.wake({ x: -13, z: -5.5 });
    if (this.flags.houndAwake) this.boneHound.wake({ x: 0, z: -18 });

    this.mode = 'playing';
    this.input.setActive(true);
    this.audio.setPaused(false);
    this.audio.clockRunning = true;

    // Dramatic opening door slam inside foyer
    if (!cp) {
      setTimeout(() => {
        if (this.mode !== 'playing') return;
        this.audio.playDoorSlam(0, 2);
        this.audio.clockRunning = false;
        this.audio.playClockChime();
        eventBus.emit('ui:subtitle', {
          speaker: 'THE LOCKED HOUSE',
          text: formatPersonalized(
            'The heavy teak door slams shut behind you. The grandfather clock stops at 03:00. Do not answer what calls your name, {name}.',
            saveManager.state.playerName
          ),
          duration: 6000
        });
      }, 650);
    }

    this._emitHud();
    this._emitObjective();
    this._saveCheckpoint();
  }

  _bindEvents() {
    eventBus.on('input:interact', () => this.tryInteract());
    eventBus.on('input:flashlight', () => this.toggleFlashlight());
    eventBus.on('input:emergency', () => this.useEmergencyFlare());
    eventBus.on('input:pause', () => {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
    });
    eventBus.on('input:journal', () => {
      if (this.mode === 'playing') eventBus.emit('ui:openJournal');
    });
    eventBus.on('engine:modalOpen', () => {
      if (this.mode === 'playing') {
        this.mode = 'modal';
        this.input.setActive(false);
      }
    });
    eventBus.on('engine:modalClose', () => {
      if (this.mode === 'modal') {
        this.mode = 'playing';
        this.input.setActive(true);
      }
    });
    eventBus.on('puzzle:breakerSolved', () => this._onBreakerSolved());
    eventBus.on('puzzle:safeSolved', () => this._onSafeSolved());
    eventBus.on('puzzle:clockSolved', (choice) => this._onClockSolved(choice));
    eventBus.on('choice:mimicPhone', (optId) => this._onMimicPhoneChoice(optId));
  }

  pauseGame() {
    this.mode = 'paused';
    this.input.setActive(false);
    this.audio.setPaused(true);
    eventBus.emit('ui:paused', true);
  }

  resumeGame() {
    this.mode = 'playing';
    this.input.setActive(true);
    this.audio.setPaused(false);
    eventBus.emit('ui:paused', false);
  }

  returnToMenu() {
    this.mode = 'menu';
    this.input.setActive(false);
    this.chaseActive = false;
  }

  toggleFlashlight() {
    if (this.mode !== 'playing') return;
    if (!this.flashlightOn && this.battery <= 0.5) {
      eventBus.emit('ui:toast', 'Flashlight battery is dead. Search for a spare battery.');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playClick(this.flashlightOn);
    this.protagonist?.setFlashlightVisible(this.flashlightOn);
    this._emitHud();
  }

  useEmergencyFlare() {
    if (this.mode !== 'playing') return;
    if (this.hiddenSpotId) {
      this._exitHiding();
      return;
    }
    if (this.flares <= 0) {
      eventBus.emit('ui:toast', 'No Salt Flares remaining.');
      return;
    }
    this.flares -= 1;
    this.flareActiveTimer = GAME_CONFIG.player.flareDuration;
    this.audio.playFlare();
    this.weather?.triggerFlash(2.4);
    this.emitNoise(this.playerPos.x, this.playerPos.z, GAME_CONFIG.noise.flareIgnite);

    // Blind & force nearby entities into retreat!
    let repelled = false;
    for (const e of this.entities) {
      const d = Math.hypot(e.pos.x - this.playerPos.x, e.pos.z - this.playerPos.z);
      if (e.visible && d < GAME_CONFIG.player.flareStunRadius) {
        e.stunAndRetreat(this.playerPos);
        repelled = true;
      }
    }
    this.chaseActive = false;
    eventBus.emit('ui:scareFlash', 0.55);
    eventBus.emit('ui:toast', repelled ? 'Salt Flare blinded the creature! RUN!' : 'Salt Flare ignited — darkness pushed back.');
    this._emitHud();
  }

  emitNoise(x, z, radius) {
    this.recentNoise = Math.max(this.recentNoise, radius);
    if (!this.entities) return;
    for (const e of this.entities) {
      e.hearNoise(x, z, radius);
    }
  }

  _exitHiding() {
    if (!this.hiddenSpotId) return;
    const spot = this.house.hidingSpots.find((s) => s.id === this.hiddenSpotId);
    if (spot) {
      this.playerPos.set(spot.x, 0, spot.z);
    }
    this.hiddenSpotId = null;
    this.protagonist.root.visible = true;
    this.audio.playDoorCreak(0, 1);
    eventBus.emit('ui:hiding', false);
  }

  tryInteract() {
    if (this.mode !== 'playing') return;
    if (this.hiddenSpotId) {
      this._exitHiding();
      return;
    }

    const inter = this.currentInteractable;
    if (!inter) return;

    const pName = saveManager.state.playerName;
    this.protagonist.triggerInteract();

    switch (inter.type) {
      case 'hide': {
        this.hiddenSpotId = inter.spotId;
        this.hidingCounts[inter.spotId] = (this.hidingCounts[inter.spotId] || 0) + 1;
        this.protagonist.root.visible = false;
        this.audio.playDoorCreak(0, 1);
        eventBus.emit('ui:hiding', true);
        if (this.hidingCounts[inter.spotId] >= 2) {
          // Intelligent hiding-memory warning!
          const line = formatPersonalized("{name}... I know you're hiding.", pName);
          this.ghostVoice.speak(line, { pan: 0.2 });
          eventBus.emit('ui:subtitle', { speaker: '???', text: line, duration: 4200 });
          eventBus.emit('ui:toast', 'Warning: Entities remember this hiding spot!');
        }
        break;
      }

      case 'document': {
        const doc = STORY_CH1.documents[inter.docId];
        if (!doc) break;
        if (!this.evidence.includes(doc.id)) {
          this.evidence.push(doc.id);
          this.audio.playPickup();
          this._saveCheckpoint();
        }
        eventBus.emit('ui:openDocument', {
          title: doc.title,
          subtitle: doc.subtitle,
          body: formatPersonalized(doc.body, pName)
        });
        this._emitObjective();
        break;
      }

      case 'pickup': {
        if (!this.inventory.includes(inter.itemId)) {
          this.inventory.push(inter.itemId);
        }
        this.flags[`picked_${inter.id}`] = true;
        inter.disabled = true;
        if (inter.mesh) inter.mesh.visible = false;
        this.audio.playPickup();
        eventBus.emit('ui:toast', `Picked up: ${inter.itemLabel}`);
        this._saveCheckpoint();
        this._emitHud();
        break;
      }

      case 'battery': {
        this.battery = Math.min(100, this.battery + 60);
        this.flags[`picked_${inter.id}`] = true;
        inter.disabled = true;
        if (inter.mesh) inter.mesh.visible = false;
        this.audio.playPickup();
        eventBus.emit('ui:toast', 'Flashlight battery restored (+60%).');
        this._emitHud();
        break;
      }

      case 'medkit': {
        this.health = Math.min(100, this.health + 50);
        this.flags[`picked_${inter.id}`] = true;
        inter.disabled = true;
        if (inter.mesh) inter.mesh.visible = false;
        this.audio.playPickup();
        eventBus.emit('ui:toast', 'Bandage applied (+50 Health).');
        this._emitHud();
        break;
      }

      case 'flare': {
        this.flares += 1;
        this.flags[`picked_${inter.id}`] = true;
        inter.disabled = true;
        if (inter.mesh) inter.mesh.visible = false;
        this.audio.playPickup();
        eventBus.emit('ui:toast', 'Picked up Salt Flare Charm.');
        this._emitHud();
        break;
      }

      case 'cabinet': {
        if (!this.inventory.includes('brass_key')) {
          this.audio.playDoorLocked();
          eventBus.emit('ui:toast', 'Locked. Find the Brass Cabinet Key in the Dining Hall.');
          return;
        }
        if (!this.inventory.includes('bolt_cutter')) {
          this.inventory.push('bolt_cutter');
          this.flags.gotBoltCutter = true;
          this.audio.playPickup();
          eventBus.emit('ui:subtitle', {
            speaker: pName.toUpperCase(),
            text: formatPersonalized('A Heavy Bolt Cutter. With this, {name} can snap the Monsoon Drain grate quietly!', pName),
            duration: 4800
          });
          this._emitObjective();
          this._saveCheckpoint();
          this._emitHud();
        } else {
          eventBus.emit('ui:toast', 'The cabinet is empty.');
        }
        break;
      }

      case 'radio': {
        this.audio.playRadioStatic(1.8, -0.25, 1);
        if (!this.evidence.includes('radio_log')) {
          this.evidence.push('radio_log');
        }
        const line = formatPersonalized(STORY_CH1.radioBroadcast.voiceLine, pName);
        this.ghostVoice.speak(line, { mode: 'radio', pan: -0.25 });
        eventBus.emit('ui:subtitle', {
          speaker: STORY_CH1.radioBroadcast.speaker,
          text: formatPersonalized(STORY_CH1.radioBroadcast.subtitle, pName),
          duration: 5500
        });
        // Wakes The Mourning Veil softly!
        if (!this.flags.veilAwake) {
          this.flags.veilAwake = true;
          this.mourningVeil.wake({ x: -13, z: -5.5 });
          this.audio.playVeilWeep(-0.5, 8);
        }
        this._saveCheckpoint();
        break;
      }

      case 'mirror': {
        this.audio.playVeilWeep(0, 2);
        this.audio.playScareSting(0.9);
        this.weather.triggerFlash(1.6);
        eventBus.emit('ui:apparition', 'veil');
        const msg = formatPersonalized('Behind your reflection, {name}, she smiles with black tears.', pName);
        eventBus.emit('ui:subtitle', { speaker: 'THE MOURNING VEIL', text: msg, duration: 4000 });
        if (!this.flags.veilAwake) {
          this.flags.veilAwake = true;
          this.mourningVeil.wake({ x: -7.5, z: 4.8 });
        }
        break;
      }

      case 'mimic_phone': {
        if (this.decisions.answered_mimic !== undefined) {
          eventBus.emit('ui:toast', 'The rotary phone is dead.');
          return;
        }
        this.audio.playPhoneRing(0, 1);
        eventBus.emit('ui:openMimicPhone', {
          caller: STORY_CH1.mimicPhone.caller,
          greeting: formatPersonalized(STORY_CH1.mimicPhone.greeting, pName),
          options: STORY_CH1.mimicPhone.options
        });
        break;
      }

      case 'puzzle_breaker': {
        if (this.flags.powerOn) {
          eventBus.emit('ui:toast', 'Emergency power is already humming.');
          return;
        }
        eventBus.emit('ui:openBreakerPuzzle');
        break;
      }

      case 'puzzle_safe': {
        if (this.decisions.safe_opened) {
          eventBus.emit('ui:toast', 'The wall safe is already open.');
          return;
        }
        eventBus.emit('ui:openSafePuzzle');
        break;
      }

      case 'puzzle_clock': {
        if (this.decisions.clock_choice) {
          eventBus.emit('ui:toast', `Clock hands locked at ${this.decisions.clock_choice === '0259' ? '02:59' : '03:00'}.`);
          return;
        }
        // Brief Hollow Child clue apparition!
        this._showHollowChild({ x: 15.6, z: -8.6 });
        eventBus.emit('ui:openClockPuzzle');
        break;
      }

      case 'door': {
        if (this.house.cellarDoor?.locked) {
          this.audio.playDoorLocked();
          eventBus.emit('ui:toast', this.house.cellarDoor.lockReason);
        } else {
          this.audio.playDoorCreak(0, 1);
        }
        break;
      }

      case 'gate_key': {
        if (!this.inventory.includes('gate_key')) {
          this.inventory.push('gate_key');
          this.flags[`picked_${inter.id}`] = true;
          this.flags.houndAwake = true;
          inter.disabled = true;
          if (inter.mesh) inter.mesh.visible = false;
          this.audio.playPickup();
          this.audio.playBoneHoundGrowl(0, 4, true);
          this.audio.playScareSting(1.2);
          this.house.triggerBlackout(1.6);

          // CLIMAX CHASE SEQUENCE!
          this.chaseActive = true;
          this.boneHound.wake({ x: -6.2, z: -15.5 });
          this.boneHound.forceChase(this.playerPos);
          this.mourningVeil.wake({ x: 5.5, z: -5.5 });

          eventBus.emit('ui:subtitle', {
            speaker: 'THE BONE HOUND',
            text: formatPersonalized(
              'A metallic shriek shakes the cellar! RUN, {name}! Escape via the Main Gate (Foyer) or Monsoon Drain (Shrine)!',
              pName
            ),
            duration: 5500
          });
          this._emitObjective();
          this._emitHud();
        }
        break;
      }

      case 'exit_gate': {
        if (!this.inventory.includes('gate_key')) {
          this.audio.playDoorLocked();
          eventBus.emit('ui:toast', 'Chained shut. Retrieve the Heavy Gate Key from the Monsoon Cellar.');
          return;
        }
        this.decisions.escape_route = 'main_gate';
        this._completeChapter(true);
        break;
      }

      case 'exit_drain': {
        if (!this.inventory.includes('bolt_cutter')) {
          this.audio.playDoorLocked();
          eventBus.emit('ui:toast', 'Padlocked iron grate. Find the Bolt Cutter in the Drawing Room cabinet.');
          return;
        }
        this.decisions.escape_route = 'monsoon_drain';
        this._completeChapter(true);
        break;
      }

      case 'inspect': {
        this.audio.playClockChime();
        eventBus.emit('ui:subtitle', {
          speaker: 'GRANDFATHER CLOCK',
          text: formatPersonalized('Frozen at 03:00. Faint scratches inside the glass read: "Don\'t stay, {name}."', pName),
          duration: 4500
        });
        break;
      }

      default:
        break;
    }
  }

  _onBreakerSolved() {
    this.flags.powerOn = true;
    this.flags.cellarUnlocked = true;
    this.house.setPowerOn(true);
    this.house.unlockCellarDoor();
    this.audio.playBreaker();
    this.audio.playDoorSlam(0, 6);
    this.emitNoise(-18, -2.5, GAME_CONFIG.noise.breakerFlip);
    // Wakes both creatures softly — meaningful risk vs reward!
    if (!this.flags.houndAwake) {
      this.flags.houndAwake = true;
      this.boneHound.wake({ x: 0, z: -19 });
    }
    if (!this.flags.veilAwake) {
      this.flags.veilAwake = true;
      this.mourningVeil.wake({ x: 5.2, z: -5.5 });
    }
    eventBus.emit('ui:subtitle', {
      speaker: 'POWER RESTORED',
      text: 'The lights hum alive and the Iron Cellar Door unbolts—but something in the walls just heard it.',
      duration: 5000
    });
    this._emitObjective();
    this._saveCheckpoint();
  }

  _onSafeSolved() {
    this.decisions.safe_opened = true;
    if (!this.evidence.includes('safe_photo')) this.evidence.push('safe_photo');
    this.flares += 1;
    this.audio.playPickup();
    const doc = STORY_CH1.documents.safe_photo;
    eventBus.emit('ui:openDocument', {
      title: doc.title,
      subtitle: doc.subtitle,
      body: formatPersonalized(doc.body, saveManager.state.playerName)
    });
    this._saveCheckpoint();
  }

  _onClockSolved(choice) {
    this.decisions.clock_choice = choice; // '0259' or '0300'
    this.flags.clockTime = choice === '0259' ? '02:59' : '03:00';
    this.flags.cellarUnlocked = true;
    this.house.setClockDials(this.flags.clockTime);
    this.house.unlockCellarDoor();
    this.audio.playClockChime();
    eventBus.emit('ui:subtitle', {
      speaker: choice === '0259' ? 'TIME FRACTURED' : 'THE HOLLOW HOUR',
      text:
        choice === '0259'
          ? 'The pendulum twitches backward—the Cellar latch unbolts in silence!'
          : 'Three hollow chimes echo through the mansion. The Cellar door swings open.',
      duration: 4800
    });
    this._emitObjective();
    this._saveCheckpoint();
  }

  _onMimicPhoneChoice(optId) {
    const opt = STORY_CH1.mimicPhone.options.find((o) => o.id === optId);
    if (!opt) return;
    this.decisions[opt.decisionKey] = opt.decisionVal;

    if (opt.decisionVal) {
      this.audio.playScareSting(1.0);
      this.audio.playDoorSlam(0.4, 4);
      this.emitNoise(this.playerPos.x, this.playerPos.z, 26);
      this._showMimic({ x: -7.5, z: -5.5 });
      if (!this.flags.veilAwake) {
        this.flags.veilAwake = true;
        this.mourningVeil.wake({ x: -6, z: -5.5 });
      }
      if (opt.voiceLine) {
        this.ghostVoice.speak(formatPersonalized(opt.voiceLine, saveManager.state.playerName), { mode: 'ghost' });
      }
    } else {
      this.audio.playClick(false);
    }

    eventBus.emit('ui:subtitle', {
      speaker: opt.decisionVal ? 'THE MIMIC' : 'SILENCE',
      text: formatPersonalized(opt.outcome, saveManager.state.playerName),
      duration: 5500
    });
    this._saveCheckpoint();
  }

  _showMimic(pos) {
    if (!this.mimicModel) return;
    this.mimicModel.root.position.set(pos.x, 0, pos.z);
    this.mimicModel.root.lookAt(this.playerPos.x, 0, this.playerPos.z);
    this.mimicModel.root.visible = true;
    this.mimicTimer = 2.6;
  }

  _showHollowChild(pos) {
    if (!this.hollowChildModel) return;
    this.hollowChildModel.root.position.set(pos.x, 0, pos.z);
    this.hollowChildModel.root.lookAt(this.playerPos.x, 0, this.playerPos.z);
    this.hollowChildModel.root.visible = true;
    this.hollowChildTimer = ENTITY_CONFIG.hollowChild.appearanceDuration;
    this.ghostVoice.speak(
      formatPersonalized(STORY_CH1.hollowChildMoment.voiceLine, saveManager.state.playerName),
      { mode: 'child', pan: 0.45 }
    );
  }

  _completeChapter(escaped) {
    this.mode = 'ending';
    this.chaseActive = false;
    this.input.setActive(false);

    const ending = resolveEnding({
      escaped,
      evidenceCount: this.evidence.length,
      decisions: this.decisions
    });

    saveManager.recordEnding(ending.id);
    if (escaped) {
      saveManager.unlockChapter(2);
      saveManager.clearCheckpoint();
    }

    const pName = saveManager.state.playerName;
    eventBus.emit('ui:ending', {
      ending,
      playerName: pName,
      summary: formatPersonalized(ending.summary, pName),
      epilogue: formatPersonalized(ending.epilogue, pName),
      evidenceCount: this.evidence.length,
      decisions: { ...this.decisions }
    });
  }

  _saveCheckpoint() {
    saveManager.saveCheckpoint({
      room: this.currentRoomId,
      x: this.playerPos.x,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      health: this.health,
      battery: this.battery,
      flares: this.flares,
      inventory: this.inventory,
      evidence: this.evidence,
      decisions: this.decisions,
      hidingCounts: this.hidingCounts,
      flags: this.flags
    });
  }

  _emitObjective() {
    const pName = saveManager.state.playerName;
    let text = STORY_CH1.objectives.initial;
    if (this.inventory.includes('gate_key')) {
      text = this.inventory.includes('bolt_cutter')
        ? STORY_CH1.objectives.escapeBoth
        : STORY_CH1.objectives.escapeGate;
    } else if (this.inventory.includes('bolt_cutter')) {
      text = STORY_CH1.objectives.escapeDrain;
    } else if (this.flags.cellarUnlocked) {
      text = STORY_CH1.objectives.cellar;
    } else if (this.evidence.length >= 2) {
      text = STORY_CH1.objectives.breaker;
    } else if (this.evidence.length >= 1) {
      text = STORY_CH1.objectives.explore;
    }
    eventBus.emit('ui:objective', formatPersonalized(text, pName));
  }

  _emitHud() {
    eventBus.emit('ui:hud', {
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      flares: this.flares,
      room: this.house?.getRoomAt(this.playerPos.x, this.playerPos.z).label || 'Grand Foyer',
      inventoryCount: this.inventory.length,
      evidenceCount: this.evidence.length,
      chase: this.chaseActive
    });
  }

  _resolveCollisions(x, z, r) {
    let rx = x;
    let rz = z;
    for (const c of this.house.colliders) {
      if (!c.active) continue;
      const cx = Math.max(c.minX, Math.min(rx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2) || 0.0001;
        const push = r - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return { x: rx, z: rz };
  }

  _updatePlayer(dt) {
    const settings = saveManager.state.settings;
    const { dx, dy } = this.input.consumeLook();
    const sens = settings.cameraSensitivity || 1;
    this.camYaw -= dx * GAME_CONFIG.camera.mouseSensitivity * sens;
    this.camPitch = Math.max(
      GAME_CONFIG.camera.minPitch,
      Math.min(GAME_CONFIG.camera.maxPitch, this.camPitch + dy * GAME_CONFIG.camera.mouseSensitivity * sens)
    );

    if (this.hiddenSpotId) {
      this.stamina = Math.min(100, this.stamina + GAME_CONFIG.player.staminaRegenCrouch * dt);
      return;
    }

    const mv = this.input.sampleMove();
    const crouching = this.input.isCrouching();
    let sprinting = this.input.isSprinting() && Math.hypot(mv.x, mv.y) > 0.15 && this.stamina > 2;

    const maxSpeed = sprinting
      ? GAME_CONFIG.player.sprintSpeed
      : crouching
        ? GAME_CONFIG.player.crouchSpeed
        : GAME_CONFIG.player.walkSpeed;

    // Camera-relative horizontal movement
    const forward = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    const right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const desiredVel = new THREE.Vector3()
      .addScaledVector(forward, mv.y)
      .addScaledVector(right, mv.x);
    if (desiredVel.lengthSq() > 0.001) desiredVel.normalize().multiplyScalar(maxSpeed);

    const rate = desiredVel.lengthSq() > 0.01 ? GAME_CONFIG.player.acceleration : GAME_CONFIG.player.deceleration;
    this.playerVel.lerp(desiredVel, Math.min(1, dt * rate));

    const speed = this.playerVel.length();
    if (speed > 0.02) {
      const next = this._resolveCollisions(
        this.playerPos.x + this.playerVel.x * dt,
        this.playerPos.z + this.playerVel.z * dt,
        GAME_CONFIG.player.radius
      );
      this.playerPos.x = next.x;
      this.playerPos.z = next.z;

      const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * GAME_CONFIG.player.turnSpeed);
    }

    // Stamina drain / regen
    if (sprinting && speed > 1.2) {
      this.stamina = Math.max(0, this.stamina - GAME_CONFIG.player.staminaDrainSprint * dt);
      if (this.stamina <= 0.5) sprinting = false;
    } else {
      const regen = crouching
        ? GAME_CONFIG.player.staminaRegenCrouch
        : speed > 0.3
          ? GAME_CONFIG.player.staminaRegenWalk
          : GAME_CONFIG.player.staminaRegenIdle;
      this.stamina = Math.min(100, this.stamina + regen * dt);
    }

    // Surface-specific footsteps & noise emission!
    if (speed > 0.35) {
      this.stepTimer += dt * (sprinting ? 2.85 : crouching ? 1.1 : 1.9);
      if (this.stepTimer >= 1) {
        this.stepTimer = 0;
        const creak = this.house.isCreakyAt(this.playerPos.x, this.playerPos.z);
        const water = this.house.isWaterAt(this.playerPos.x, this.playerPos.z);
        const surf = water ? 'water' : creak && !crouching ? 'creak' : 'wood';
        this.audio.playFootstep(surf, sprinting ? 0.55 : crouching ? 0.18 : 0.32);

        let nRad = sprinting
          ? GAME_CONFIG.noise.sprintStep
          : crouching
            ? GAME_CONFIG.noise.crouchStep
            : GAME_CONFIG.noise.walkStep;
        if (creak && !crouching) nRad += GAME_CONFIG.noise.creakBonus;
        if (water) nRad += GAME_CONFIG.noise.waterBonus;
        this.emitNoise(this.playerPos.x, this.playerPos.z, nRad);
      }
    }

    // Breakable porcelain plate noise trap in Dining Hall!
    for (const trap of this.house.breakableTraps) {
      if (trap.broken) continue;
      if (Math.hypot(this.playerPos.x - trap.x, this.playerPos.z - trap.z) < 1.3 && !crouching) {
        trap.broken = true;
        trap.mesh.visible = false;
        this.audio.playPlateBreak(0, 1);
        this.emitNoise(trap.x, trap.z, GAME_CONFIG.noise.plateBreak);
        eventBus.emit('ui:toast', 'Porcelain shattered! Something heard that...');
        if (!this.flags.houndAwake && this.flags.cellarUnlocked) {
          this.boneHound.hearNoise(trap.x, trap.z, 30);
        }
      }
    }

    // Update room label on room transition
    const room = this.house.getRoomAt(this.playerPos.x, this.playerPos.z);
    if (room.id !== this.currentRoomId) {
      this.currentRoomId = room.id;
      this._emitHud();
    }

    // Flashlight battery drain & low-battery flicker
    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - GAME_CONFIG.player.flashlightDrainRate * dt);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.audio.playClick(false);
        this.protagonist.setFlashlightVisible(false);
      }
    }

    // Position & animate protagonist
    this.protagonist.root.position.copy(this.playerPos);
    this.protagonist.root.rotation.y = this.playerYaw;
    const minEntityDist = this._closestEntityDistance();
    const fear = Math.max(0, Math.min(1, 1 - minEntityDist / 12));
    this.protagonist.update(dt, {
      speed,
      sprinting,
      crouching,
      flashlightOn: this.flashlightOn,
      lookPitch: this.camPitch,
      fear
    });

    // Update flashlight spotlight cone
    const fwd = new THREE.Vector3(
      Math.sin(this.camYaw) * Math.cos(this.camPitch),
      -Math.sin(this.camPitch),
      Math.cos(this.camYaw) * Math.cos(this.camPitch)
    );
    this.flashlight.position.set(this.playerPos.x, crouching ? 0.95 : 1.38, this.playerPos.z);
    this.flashlightTarget.position.copy(this.flashlight.position).addScaledVector(fwd, 8);
    const flickerMod =
      this.flashlightOn && this.battery < GAME_CONFIG.player.flashlightFlickerThreshold
        ? (Math.sin(this.time * 28) > -0.3 ? 1 : 0.2)
        : 1;
    this.flashlight.intensity = this.flashlightOn ? 48 * flickerMod : 0;

    // Soft anime rim light around player
    this.playerFill.position.set(this.playerPos.x, 2.2, this.playerPos.z);

    // Salt flare glow
    if (this.flareActiveTimer > 0) {
      this.flareActiveTimer -= dt;
      this.flareLight.position.set(this.playerPos.x, 1.1, this.playerPos.z);
      this.flareLight.intensity = 42 + Math.sin(this.time * 32) * 10;
    } else {
      this.flareLight.intensity = 0;
    }

    // Detect closest interactable
    let best = null;
    let bestD = Infinity;
    for (const inter of this.house.interactables) {
      if (inter.disabled) continue;
      const d = Math.hypot(inter.x - this.playerPos.x, inter.z - this.playerPos.z);
      if (d <= inter.radius && d < bestD) {
        bestD = d;
        best = inter;
      }
    }
    if (best !== this.currentInteractable) {
      this.currentInteractable = best;
      eventBus.emit('ui:interactPrompt', best ? { label: best.label, hint: best.hint } : null);
    }

    // Update camera smoothly with collision clamping
    this._updateCamera(dt, sprinting, crouching, fear);
  }

  _updateCamera(dt, sprinting, crouching, fear) {
    const rm = saveManager.state.settings.reducedMotion;
    let dist = sprinting
      ? GAME_CONFIG.camera.distanceChase
      : crouching
        ? GAME_CONFIG.camera.distanceCrouch
        : GAME_CONFIG.camera.distance;

    const targetPos = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + (crouching ? 1.18 : GAME_CONFIG.camera.heightOffset),
      this.playerPos.z
    );

    // Back-left shoulder framing for cinematic horror movie angle
    const rightX = -Math.cos(this.camYaw) * GAME_CONFIG.camera.shoulderOffset;
    const rightZ = Math.sin(this.camYaw) * GAME_CONFIG.camera.shoulderOffset;
    let camX = targetPos.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist + rightX;
    let camY = targetPos.y + Math.sin(this.camPitch) * dist;
    let camZ = targetPos.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist + rightZ;

    // Pull camera inside room walls so view never clips outside
    for (let t = 0.2; t <= 1.0; t += 0.1) {
      const tx = targetPos.x + (camX - targetPos.x) * t;
      const tz = targetPos.z + (camZ - targetPos.z) * t;
      let hit = false;
      for (const c of this.house.colliders) {
        if (!c.active || c.tag === 'prop' || c.tag === 'stair') continue;
        if (tx > c.minX - 0.15 && tx < c.maxX + 0.15 && tz > c.minZ - 0.15 && tz < c.maxZ + 0.15) {
          hit = true;
          break;
        }
      }
      if (hit) {
        const pull = Math.max(0.28, t - 0.14);
        camX = targetPos.x + (camX - targetPos.x) * pull;
        camZ = targetPos.z + (camZ - targetPos.z) * pull;
        break;
      }
    }

    camY = Math.max(0.45, Math.min(3.85, camY));

    // Handheld breathing / chase tremor
    if (!rm) {
      const shake = this.chaseActive ? 0.045 : fear * 0.015;
      camX += Math.sin(this.time * 18) * shake;
      camY += Math.cos(this.time * 15) * shake + Math.sin(this.time * 1.9) * 0.012;
    }

    const desiredPos = new THREE.Vector3(camX, camY, camZ);
    this.camera.position.lerp(desiredPos, Math.min(1, dt * GAME_CONFIG.camera.smoothSpeed));

    const lookAt = new THREE.Vector3(
      targetPos.x + Math.sin(this.camYaw) * 4.5,
      targetPos.y - Math.sin(this.camPitch) * 3.2,
      targetPos.z + Math.cos(this.camYaw) * 4.5
    );
    this.camera.lookAt(lookAt);

    const targetFov = sprinting ? GAME_CONFIG.camera.fovSprint : GAME_CONFIG.camera.fov;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
  }

  _closestEntityDistance() {
    if (!this.entities) return 99;
    let min = 99;
    for (const e of this.entities) {
      if (!e.visible || e.state === 'dormant') continue;
      const d = Math.hypot(e.pos.x - this.playerPos.x, e.pos.z - this.playerPos.z);
      if (d < min) min = d;
    }
    return min;
  }

  _panForPos(pos) {
    const dx = pos.x - this.playerPos.x;
    const dz = pos.z - this.playerPos.z;
    const rx = -Math.cos(this.camYaw);
    const rz = Math.sin(this.camYaw);
    return Math.max(-1, Math.min(1, (dx * rx + dz * rz) / 10));
  }

  _tickEntitiesAndDirector(dt) {
    this.recentNoise = Math.max(0, this.recentNoise - dt * 4.5);

    let anyPursuing = false;
    for (const e of this.entities) {
      e.update(dt, this.time, {
        playerPos: this.playerPos,
        playerHidden: !!this.hiddenSpotId,
        activeHideSpot: this.hiddenSpotId,
        hidingCounts: this.hidingCounts,
        flashlightOn: this.flashlightOn,
        house: this.house,
        onAttack: (dmg, id, draggedOut) => {
          if (draggedOut) this._exitHiding();
          this.health = Math.max(0, this.health - dmg);
          this.protagonist.triggerHurt();
          this.audio.playScareSting(1.1);
          this.audio.playBoneHoundGrowl(0, 1, true);
          eventBus.emit('ui:scareFlash', 0.9);
          eventBus.emit(
            'ui:toast',
            draggedOut
              ? 'It remembered where you hid! RUN!'
              : `${id === 'boneHound' ? 'The Bone Hound' : 'The Mourning Veil'} struck you!`
          );
          this._emitHud();
          if (this.health <= 0) {
            this._completeChapter(false);
          }
        },
        onAudioCue: (id, kind, pos) => {
          const pan = this._panForPos(pos);
          const dist = Math.hypot(pos.x - this.playerPos.x, pos.z - this.playerPos.z);
          if (id === 'boneHound') {
            if (kind === 'roar') this.audio.playBoneHoundGrowl(pan, dist, true);
            else if (Math.random() < 0.5) this.audio.playBoneClick(pan, dist);
            else this.audio.playBoneHoundGrowl(pan, dist, false);
          } else {
            this.audio.playVeilWeep(pan, dist);
          }
        }
      });
      if (e.state === 'pursuing') anyPursuing = true;
    }

    if (anyPursuing !== this.chaseActive && this.inventory.includes('gate_key') === false) {
      this.chaseActive = anyPursuing;
      this._emitHud();
    }

    const minDist = this._closestEntityDistance();
    const danger = Math.max(0, Math.min(1, 1 - minDist / 13));
    eventBus.emit('ui:danger', danger);

    this.audio.update(dt, {
      danger,
      chasing: this.chaseActive || anyPursuing,
      staminaPct: this.stamina / 100,
      active: true
    });

    // Brief apparitions
    if (this.mimicTimer > 0) {
      this.mimicTimer -= dt;
      this.mimicModel.animate(this.time);
      if (this.mimicTimer <= 0) this.mimicModel.root.visible = false;
    }
    if (this.hollowChildTimer > 0) {
      this.hollowChildTimer -= dt;
      this.hollowChildModel.animate(this.time);
      if (this.hollowChildTimer <= 0) this.hollowChildModel.root.visible = false;
    }

    // Dynamic Horror Director events!
    this.director.update(dt, {
      playerName: saveManager.state.playerName,
      flashlightOn: this.flashlightOn,
      playerHidden: !!this.hiddenSpotId,
      chaseActive: this.chaseActive || anyPursuing,
      recentNoise: this.recentNoise,
      evidenceCount: this.evidence.length,
      decisions: this.decisions,
      callbacks: {
        onGhostWhisper: (line, pan) => {
          this.ghostVoice.speak(line, { pan, mode: 'ghost' });
          eventBus.emit('ui:subtitle', { speaker: 'WHISPER', text: line, duration: 4600 });
        },
        onSms: (sender, body) => {
          this.audio.playClick(true);
          eventBus.emit('ui:sms', { sender, body });
        },
        onDoorCreak: (pan) => this.audio.playDoorCreak(pan, 6),
        onBlackout: (sec) => {
          this.house.triggerBlackout(sec);
          this.audio.playBreaker();
          eventBus.emit('ui:toast', 'Power surged out!');
        },
        onDistantSteps: (pan) => {
          this.audio.playFootstep('creak', 0.42, pan);
          setTimeout(() => this.audio.playFootstep('creak', 0.36, pan), 520);
        },
        onApparition: () => {
          const sx = this.playerPos.x + Math.sin(this.camYaw) * 7.2;
          const sz = this.playerPos.z + Math.cos(this.camYaw) * 7.2;
          this._showMimic({ x: Math.max(-17, Math.min(17, sx)), z: Math.max(-21, Math.min(8, sz)) });
          this.audio.playScareSting(0.65);
        }
      }
    });
  }

  _startLoop() {
    this.lastFrame = performance.now();
    let hudAccum = 0;

    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.time += dt;

      if (this.mode === 'playing' && this.worldBuilt) {
        this._updatePlayer(dt);
        this.house.update(dt, this.time, this.playerPos, {
          chaseActive: this.chaseActive,
          reducedFlashing: saveManager.state.settings.reducedFlashing
        });
        this.weather.update(dt, {
          reducedFlashing: saveManager.state.settings.reducedFlashing,
          onThunder: (pan) => this.audio.playThunder(pan)
        });
        this._tickEntitiesAndDirector(dt);

        hudAccum += dt;
        if (hudAccum >= 0.25) {
          hudAccum = 0;
          this._emitHud();
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  _onVisibilityChange = () => {
    if (document.hidden && this.mode === 'playing') {
      this.pauseGame();
    }
  };

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.input.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
