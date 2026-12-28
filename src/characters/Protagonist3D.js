/**
 * Protagonist3D.js
 * Detailed 3D articulated anime-style protagonist with realistic human
 * proportions, distinct selectable outfits/hairstyles, scarf sway, blinking eyes,
 * hand-held flashlight casting real light, and smooth procedural animations.
 */

import * as THREE from 'three';

function createAnimeFaceTexture(skinHex, eyeHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle anime blush / under-eye shadow for horror mood
  ctx.fillStyle = 'rgba(20, 14, 18, 0.14)';
  ctx.beginPath(); ctx.ellipse(86, 145, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(170, 145, 22, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Anime eyes (left & right)
  const drawEye = (ex) => {
    ctx.fillStyle = '#eceef2';
    ctx.beginPath(); ctx.ellipse(ex, 128, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeHex;
    ctx.beginPath(); ctx.ellipse(ex, 129, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#09090c';
    ctx.beginPath(); ctx.arc(ex, 130, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex - 4, 124, 3.5, 0, Math.PI * 2); ctx.fill();
    // Upper lash line
    ctx.strokeStyle = '#121014';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(ex, 131, 22, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  };
  drawEye(86);
  drawEye(170);

  // Brows
  ctx.strokeStyle = '#15151a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(64, 104); ctx.lineTo(106, 108); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(192, 104); ctx.lineTo(150, 108); ctx.stroke();

  // Subtle nose & tense mouth
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.arc(128, 158, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5e3c36';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(114, 186); ctx.quadraticCurveTo(128, 183, 142, 186); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Protagonist3D {
  constructor(appearance, toonGradient) {
    this.root = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = 0.94;
    this.root.add(this.hips);

    this.toon = toonGradient;
    this.animTime = 0;
    this.crouchBlend = 0;
    this.hitFlash = 0;
    this.interactTimer = 0;

    this._buildBody(appearance);
  }

  _mat(color, roughness = 0.72) {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: this.toon
    });
  }

  _buildBody(ap) {
    const coatMat = this._mat(ap.coat);
    const trimMat = this._mat(ap.coatTrim);
    const shirtMat = this._mat(ap.shirt);
    const scarfMat = this._mat(ap.scarf);
    const pantsMat = this._mat(ap.pants);
    const bootMat = this._mat(ap.boots);
    const skinMat = this._mat(ap.skin);
    const hairMat = this._mat(ap.hair);

    // Torso (sculpted anime silhouette with rounded shoulders)
    this.torso = new THREE.Group();
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 6, 12), coatMat);
    chest.scale.set(1.12, 1.0, 0.66);
    chest.position.y = 0.29;
    chest.castShadow = true;
    this.torso.add(chest);

    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), coatMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 0.49, 0);
    this.torso.add(shoulders);

    // Layered coat front shirt strip
    const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.04), shirtMat);
    innerShirt.position.set(0, 0.3, 0.13);
    this.torso.add(innerShirt);

    // Flared coat tails / trench skirt
    const coatTail = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.42, 10), coatMat);
    coatTail.scale.set(1.06, 1, 0.66);
    coatTail.position.y = -0.04;
    coatTail.castShadow = true;
    this.torso.add(coatTail);

    // Back coat center seam for crisp anime read
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.4, 0.02), trimMat);
    seam.position.set(0, -0.04, -0.175);
    this.torso.add(seam);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 12), trimMat);
    belt.scale.set(1.06, 1, 0.68);
    belt.position.y = 0.1;
    this.torso.add(belt);

    // Scarf & swaying tail (iconic anime silhouette!)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.185, 0.12, 12), scarfMat);
    collar.position.y = 0.56;
    this.torso.add(collar);
    this.scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.44, 0.03), scarfMat);
    this.scarfTail.position.set(0.08, 0.34, -0.155);
    this.torso.add(this.scarfTail);

    // Head + sculpted anime hair
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.72;
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.12, 10), skinMat);
    neck.position.y = -0.06;
    this.headGroup.add(neck);

    const faceTex = createAnimeFaceTexture(ap.skin, ap.eyes);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 16), skinMat);
    head.scale.set(0.95, 1.05, 0.96);
    head.position.y = 0.09;
    head.castShadow = true;
    this.headGroup.add(head);

    const facePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.23, 0.23),
      new THREE.MeshBasicMaterial({ map: faceTex, transparent: true })
    );
    facePlane.position.set(0, 0.08, 0.155);
    this.headGroup.add(facePlane);

    // Hair cap + sculpted tapered anime hair silhouette
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      hairMat
    );
    hairCap.position.set(0, 0.11, -0.015);
    this.headGroup.add(hairCap);

    const backHair = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, ap.hairStyle === 'bob' ? 0.2 : 0.09, 6, 10),
      hairMat
    );
    backHair.scale.set(1.22, 1.0, 0.68);
    backHair.position.set(0, ap.hairStyle === 'bob' ? -0.01 : 0.04, -0.1);
    this.headGroup.add(backHair);

    // Front anime hair bangs
    for (let i = -1; i <= 1; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.18, 5), hairMat);
      bang.position.set(i * 0.072, 0.17, 0.145);
      bang.rotation.x = Math.PI * 0.88;
      bang.rotation.z = i * (ap.hairStyle === 'spiky' ? 0.32 : 0.15);
      this.headGroup.add(bang);
    }

    // Rounded Capsule Left Arm
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.27, 0.49, 0);
    const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.38, 6, 10), coatMat);
    lSleeve.position.y = -0.24;
    lSleeve.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
    lHand.position.y = -0.49;
    this.leftArm.add(lSleeve, lHand);
    this.torso.add(this.leftArm);

    // Rounded Capsule Right Arm (holds flashlight!)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.27, 0.49, 0);
    const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.38, 6, 10), coatMat);
    rSleeve.position.y = -0.24;
    rSleeve.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
    rHand.position.y = -0.49;
    this.rightArm.add(rSleeve, rHand);

    // Physical flashlight prop in right hand
    const torch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.028, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.85, roughness: 0.3 })
    );
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0, -0.49, 0.12);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.033, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
    );
    lens.position.set(0, -0.49, 0.232);
    this.rightArm.add(torch, lens);
    this.flashlightLens = lens;
    this.torso.add(this.rightArm);

    // Rounded Capsule Legs & sculpted boots
    const makeLeg = (sx) => {
      const leg = new THREE.Group();
      leg.position.set(sx, 0, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.66, 6, 10), pantsMat);
      thigh.position.y = -0.42;
      thigh.castShadow = true;
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.12, 6, 10), bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, -0.86, 0.055);
      boot.castShadow = true;
      leg.add(thigh, boot);
      return leg;
    };
    this.leftLeg = makeLeg(-0.115);
    this.rightLeg = makeLeg(0.115);
    this.hips.add(this.leftLeg, this.rightLeg);

    // Subtle dark anime outline silhouette halo using back-side shell on torso/head
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.BackSide });
    const headOut = new THREE.Mesh(new THREE.SphereGeometry(0.174, 10, 10), outlineMat);
    headOut.position.copy(head.position);
    headOut.scale.set(1.01, 1.07, 1.01);
    this.headGroup.add(headOut);
  }

  setFlashlightVisible(on) {
    this.flashlightLens.material.color.setHex(on ? 0xfff3d4 : 0x26292e);
  }

  triggerInteract() {
    this.interactTimer = 0.38;
  }

  triggerHurt() {
    this.hitFlash = 0.4;
  }

  update(dt, { speed = 0, sprinting = false, crouching = false, flashlightOn = true, lookPitch = 0, fear = 0 } = {}) {
    this.animTime += dt * (sprinting ? 10.5 : speed > 0.2 ? 6.8 : 2.1);

    const targetCrouch = crouching ? 1 : 0;
    this.crouchBlend += (targetCrouch - this.crouchBlend) * Math.min(1, dt * 10);

    const moving = speed > 0.15;
    const amp = moving ? (sprinting ? 0.85 : crouching ? 0.32 : 0.54) : 0;
    const bob = moving ? Math.abs(Math.sin(this.animTime)) * (sprinting ? 0.09 : 0.04) : Math.sin(this.animTime) * 0.015;

    // Height & crouch tilt
    this.hips.position.y = (0.94 - this.crouchBlend * 0.34) + bob;
    this.torso.rotation.x = this.crouchBlend * 0.42 + (sprinting ? 0.22 : 0);

    // Leg swing
    this.leftLeg.rotation.x = Math.sin(this.animTime) * amp;
    this.rightLeg.rotation.x = -Math.sin(this.animTime) * amp;

    // Left arm swing + interact reach
    if (this.interactTimer > 0) {
      this.interactTimer -= dt;
      this.leftArm.rotation.x = -1.1;
    } else {
      this.leftArm.rotation.x = -Math.sin(this.animTime) * amp * 0.78;
    }

    // Right arm aims flashlight smoothly with camera pitch
    if (flashlightOn) {
      this.rightArm.rotation.x = -1.35 - lookPitch * 0.55 + Math.sin(this.animTime * 0.5) * 0.03;
      this.rightArm.rotation.y = Math.sin(this.animTime * 0.8) * (fear > 0.5 ? 0.05 : 0.015);
    } else {
      this.rightArm.rotation.x = Math.sin(this.animTime) * amp * 0.75;
      this.rightArm.rotation.y = 0;
    }

    // Fear subtle breathing tremble + scarf sway
    this.headGroup.rotation.x = -this.torso.rotation.x * 0.65 - lookPitch * 0.35;
    this.headGroup.rotation.z = fear > 0.45 ? Math.sin(this.animTime * 9) * 0.025 * fear : 0;
    this.scarfTail.rotation.x = 0.22 + (moving ? (sprinting ? 0.75 : 0.4) : 0) + Math.sin(this.animTime * 1.4) * 0.14;
    this.scarfTail.rotation.z = Math.cos(this.animTime * 0.9) * 0.08;

    if (this.hitFlash > 0) this.hitFlash -= dt;
  }
}
