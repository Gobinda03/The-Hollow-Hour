/**
 * WeatherFX.js
 * Renders monsoon rain streaks outside tall mansion windows, floating dust motes
 * lit by the flashlight beam, occasional lightning flashes, and swaying curtains.
 */

import * as THREE from 'three';

export class WeatherFX {
  constructor(scene, preset) {
    this.scene = scene;
    this.time = 0;
    this.lightningTimer = 7 + Math.random() * 10;
    this.flashStrength = 0;

    // Soft glowing radial particle texture for cinematic film dust
    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 64; dustCanvas.height = 64;
    const dctx = dustCanvas.getContext('2d');
    const dg = dctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    dg.addColorStop(0, 'rgba(255, 245, 224, 0.95)');
    dg.addColorStop(0.45, 'rgba(210, 226, 242, 0.45)');
    dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 64, 64);
    const dustTex = new THREE.CanvasTexture(dustCanvas);

    // 1. Dust motes drifting inside the mansion
    const dustCount = preset.dustCount || 180;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 38;
      dustPos[i * 3 + 1] = 0.25 + Math.random() * 3.7;
      dustPos[i * 3 + 2] = -22 + Math.random() * 32;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xe6e0d4,
      map: dustTex,
      size: 0.085,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.dust = new THREE.Points(dustGeo, dustMat);
    scene.add(this.dust);

    // Thin vertical rain streak texture
    const rainCanvas = document.createElement('canvas');
    rainCanvas.width = 16; rainCanvas.height = 64;
    const rctx = rainCanvas.getContext('2d');
    const rg = rctx.createLinearGradient(8, 0, 8, 64);
    rg.addColorStop(0, 'rgba(170, 210, 250, 0)');
    rg.addColorStop(0.5, 'rgba(190, 220, 255, 0.85)');
    rg.addColorStop(1, 'rgba(170, 210, 250, 0)');
    rctx.fillStyle = rg;
    rctx.fillRect(6, 0, 4, 64);
    const rainTex = new THREE.CanvasTexture(rainCanvas);

    // 2. Heavy monsoon rain sheets visible outside Drawing Room / Foyer / Gallery windows
    const rainCount = preset.rainCount || 550;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const side = i % 3;
      if (side === 0) {
        rainPos[i * 3] = -20.5 - Math.random() * 3.5;
        rainPos[i * 3 + 2] = -2 + Math.random() * 13;
      } else if (side === 1) {
        rainPos[i * 3] = -8 + Math.random() * 16;
        rainPos[i * 3 + 2] = 10.6 + Math.random() * 3.5;
      } else {
        rainPos[i * 3] = 19.6 + Math.random() * 3.5;
        rainPos[i * 3 + 2] = -10 + Math.random() * 10;
      }
      rainPos[i * 3 + 1] = Math.random() * 6.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xaad0f5,
      map: rainTex,
      size: 0.28,
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });
    this.rain = new THREE.Points(rainGeo, rainMat);
    scene.add(this.rain);

    // 3. Exterior lightning illumination
    this.lightningLight = new THREE.DirectionalLight(0xaad2ff, 0);
    this.lightningLight.position.set(-16, 12, 8);
    scene.add(this.lightningLight);
  }

  update(dt, { reducedFlashing = false, onThunder = null } = {}) {
    this.time += dt;

    // Drift dust motes
    const dAttr = this.dust.geometry.attributes.position;
    for (let i = 0; i < dAttr.count; i++) {
      let y = dAttr.getY(i) + Math.sin(this.time * 0.7 + i) * 0.04 * dt;
      let x = dAttr.getX(i) + Math.cos(this.time * 0.45 + i * 0.3) * 0.05 * dt;
      if (y > 3.9) y = 0.25;
      dAttr.setY(i, y);
      dAttr.setX(i, x);
    }
    dAttr.needsUpdate = true;

    // Pour monsoon rain downward
    const rAttr = this.rain.geometry.attributes.position;
    for (let i = 0; i < rAttr.count; i++) {
      let y = rAttr.getY(i) - 13.5 * dt;
      if (y < 0) y = 6.2;
      rAttr.setY(i, y);
    }
    rAttr.needsUpdate = true;

    // Occasional lightning flash + delayed thunder
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 11 + Math.random() * 14;
      this.flashStrength = reducedFlashing ? 0.5 : 2.6;
      if (onThunder) {
        setTimeout(() => onThunder(-0.45 + Math.random() * 0.9), 420 + Math.random() * 800);
      }
    }

    if (this.flashStrength > 0.01) {
      this.flashStrength *= Math.pow(0.08, dt);
      this.lightningLight.intensity = this.flashStrength;
    } else {
      this.lightningLight.intensity = 0;
    }
  }

  triggerFlash(strength = 1.8) {
    this.flashStrength = Math.max(this.flashStrength, strength);
  }
}
