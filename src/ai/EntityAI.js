/**
 * EntityAI.js
 * Intelligent 10-state supernatural enemy AI:
 *  dormant | patrolling | observing | listening | investigating
 *  stalking | pursuing | searching | retreating | reappearing
 *
 * Reacts to movement noise, creaks, broken plates, flashlight exposure,
 * line of sight, and remembers frequently used hiding spots.
 */

import * as THREE from 'three';

export class EntityAI {
  constructor({ id, config, model, waypoints, startPos }) {
    this.id = id;
    this.cfg = config;
    this.model = model;
    this.waypoints = waypoints;
    this.root = model.root;

    this.pos = new THREE.Vector3(startPos.x, 0, startPos.z);
    this.root.position.copy(this.pos);
    this.yaw = 0;

    this.state = 'dormant';
    this.stateTimer = 0;
    this.target = new THREE.Vector3(startPos.x, 0, startPos.z);
    this.currentWpIndex = 0;
    this.loseSightTimer = 0;
    this.attackCooldown = 0;
    this.stunTimer = 0;
    this.audioCueTimer = 2.5 + Math.random() * 3.5;
    this.visible = false;
    this.root.visible = false;
  }

  wake(spawnPos) {
    if (spawnPos) {
      this.pos.set(spawnPos.x, 0, spawnPos.z);
      this.root.position.copy(this.pos);
    }
    this.visible = true;
    this.root.visible = true;
    this.state = 'patrolling';
    this.stateTimer = 2.0;
    this._pickNextWaypoint();
  }

  forceChase(playerPos) {
    this.visible = true;
    this.root.visible = true;
    this.state = 'pursuing';
    this.target.copy(playerPos);
    this.loseSightTimer = 0;
  }

  stunAndRetreat(playerPos) {
    this.stunTimer = 4.2;
    this.state = 'retreating';
    this.stateTimer = 4.8;
    // Pick farthest waypoint away from player
    let best = this.waypoints[0];
    let bestD = -1;
    for (const wp of this.waypoints) {
      const d = Math.hypot(wp.x - playerPos.x, wp.z - playerPos.z);
      if (d > bestD) {
        bestD = d;
        best = wp;
      }
    }
    this.target.set(best.x, 0, best.z);
  }

  /** Called whenever player emits sound (steps, plates, doors, breaker, mimic phone) */
  hearNoise(x, z, radius) {
    if (this.state === 'dormant' || this.state === 'retreating' || this.stunTimer > 0) return;
    const dist = Math.hypot(this.pos.x - x, this.pos.z - z);
    const effectiveRadius = radius * (this.cfg.hearingMultiplier || 1);
    if (dist <= effectiveRadius) {
      this.target.set(x, 0, z);
      if (this.state !== 'pursuing') {
        this.state = dist < 6.5 ? 'stalking' : 'investigating';
        this.stateTimer = 5.5;
      }
    }
  }

  _pickNextWaypoint(preferNear = null) {
    if (preferNear) {
      const near = this.waypoints.filter((w) => Math.hypot(w.x - preferNear.x, w.z - preferNear.z) < 12);
      if (near.length > 0) {
        const pick = near[Math.floor(Math.random() * near.length)];
        this.target.set(pick.x, 0, pick.z);
        return;
      }
    }
    this.currentWpIndex = (this.currentWpIndex + 1 + Math.floor(Math.random() * 3)) % this.waypoints.length;
    const wp = this.waypoints[this.currentWpIndex];
    this.target.set(wp.x, 0, wp.z);
  }

  _hasLineOfSight(playerPos, house) {
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > this.cfg.visionRange) return false;

    // Sample points along ray against wall colliders
    const steps = Math.max(4, Math.ceil(dist * 1.4));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = this.pos.x + dx * t;
      const pz = this.pos.z + dz * t;
      for (const c of house.colliders) {
        if (!c.active || c.tag === 'prop' || c.tag === 'stair') continue;
        if (px > c.minX && px < c.maxX && pz > c.minZ && pz < c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  _moveToward(target, speed, dt, house) {
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;

    const nx = dx / dist;
    const nz = dz / dist;
    let nextX = this.pos.x + nx * speed * dt;
    let nextZ = this.pos.z + nz * speed * dt;

    // Simple obstacle slide so entities glide cleanly around walls & doorframes
    const rad = 0.42;
    const blocked = (x, z) => {
      for (const c of house.colliders) {
        if (!c.active || c.tag === 'prop') continue;
        if (x + rad > c.minX && x - rad < c.maxX && z + rad > c.minZ && z - rad < c.maxZ) {
          return true;
        }
      }
      return false;
    };

    if (!blocked(nextX, this.pos.z)) this.pos.x = nextX;
    if (!blocked(this.pos.x, nextZ)) this.pos.z = nextZ;

    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 6.5);
    return false;
  }

  update(dt, time, ctx) {
    const { playerPos, playerHidden, activeHideSpot, hidingCounts, flashlightOn, house, onAttack, onAudioCue } = ctx;

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.model.animate(time, 0, false);
      return;
    }

    if (this.state === 'dormant' || !this.visible) return;

    const distToPlayer = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const canSeeBase = !playerHidden && this._hasLineOfSight(playerPos, house);

    // Check hiding spot memory! Repeatedly using same wardrobe teaches entities!
    let caughtInHiding = false;
    if (playerHidden && activeHideSpot) {
      const count = hidingCounts[activeHideSpot] || 0;
      if (count >= (this.cfg.hidingSpotMemoryThreshold || 2) && distToPlayer < 4.5) {
        caughtInHiding = true;
      }
    }

    // Flashlight anger bonus for The Mourning Veil
    const lightBoost = flashlightOn && this.id === 'mourningVeil' && distToPlayer < 12;

    if ((canSeeBase && (distToPlayer < this.cfg.visionRange || flashlightOn)) || caughtInHiding || lightBoost) {
      if (this.state !== 'pursuing') {
        this.state = 'pursuing';
        if (onAudioCue) onAudioCue(this.id, 'roar', this.pos);
      }
      this.target.copy(playerPos);
      this.loseSightTimer = 0;
    } else if (this.state === 'pursuing') {
      this.loseSightTimer += dt;
      if (this.loseSightTimer > this.cfg.loseSightTime) {
        this.state = 'searching';
        this.stateTimer = this.cfg.searchDuration;
      }
    }

    // State speed & transitions
    let speed = this.cfg.patrolSpeed;
    switch (this.state) {
      case 'patrolling':
        speed = this.cfg.patrolSpeed;
        if (this._moveToward(this.target, speed, dt, house)) {
          this.state = 'observing';
          this.stateTimer = 1.6 + Math.random() * 1.5;
        }
        break;
      case 'observing':
        speed = 0;
        this.yaw += Math.sin(time * 1.2) * dt * 0.7;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'patrolling';
          this._pickNextWaypoint(distToPlayer < 14 ? null : playerPos);
        }
        break;
      case 'listening':
        speed = 0.5;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'investigating';
          this.stateTimer = 5.0;
        }
        break;
      case 'investigating':
      case 'stalking':
        speed = this.state === 'stalking' ? this.cfg.stalkSpeed : this.cfg.patrolSpeed * 1.15;
        if (this._moveToward(this.target, speed, dt, house)) {
          this.state = 'searching';
          this.stateTimer = 4.2;
        }
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'patrolling';
          this._pickNextWaypoint();
        }
        break;
      case 'pursuing':
        speed = this.cfg.chaseSpeed;
        this._moveToward(this.target, speed, dt, house);
        if (distToPlayer <= this.cfg.attackRange && this.attackCooldown <= 0 && (!playerHidden || caughtInHiding)) {
          this.attackCooldown = this.cfg.attackCooldown;
          if (onAttack) onAttack(this.cfg.attackDamage, this.id, caughtInHiding);
        }
        break;
      case 'searching':
        speed = this.cfg.searchSpeed;
        this.yaw += Math.sin(time * 2.5) * dt * 1.4;
        this._moveToward(this.target, speed * 0.6, dt, house);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'patrolling';
          this._pickNextWaypoint();
        }
        break;
      case 'retreating':
        speed = this.cfg.chaseSpeed * 0.9;
        this._moveToward(this.target, speed, dt, house);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'reappearing';
          this.stateTimer = 1.4;
        }
        break;
      case 'reappearing':
        speed = 0;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'patrolling';
          this._pickNextWaypoint();
        }
        break;
      default:
        break;
    }

    // Periodic ambient audio clues so headphones reveal enemy location!
    this.audioCueTimer -= dt;
    if (this.audioCueTimer <= 0 && distToPlayer < 22) {
      this.audioCueTimer = this.state === 'pursuing' ? 2.2 : 4.2 + Math.random() * 3.5;
      if (onAudioCue) {
        onAudioCue(this.id, this.state === 'pursuing' ? 'roar' : 'ambient', this.pos);
      }
    }

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.model.animate(time, speed, this.state === 'pursuing');
  }
}
