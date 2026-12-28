/**
 * EntityModels3D.js
 * ============================================================================
 * Original 3D nightmare creature models crafted directly after the visual
 * DNA of your reference artwork:
 *  1) The Bone Hound    — pale ribbed body, dorsal spines, needle-stilt limbs, slit jaw
 *  2) The Mourning Veil — tall faceted spectral woman, wide hat, ink-black hair & tears
 *  3) The Mimic         — tailored dark suit, bone-white face, void sockets, pinprick eyes
 *  4) The Hollow Child  — vintage shirt & suspenders, elongated dark gaping mouth
 * ============================================================================
 */

import * as THREE from 'three';

function createHorrorFace(variant) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (variant === 'veil') {
    ctx.fillStyle = '#c8ccd0';
    ctx.fillRect(0, 0, 256, 256);
    // Hollow dark eyes streaking black tears
    ctx.fillStyle = '#09090b';
    ctx.beginPath(); ctx.ellipse(84, 110, 22, 26, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(172, 110, 22, 26, -0.1, 0, Math.PI * 2); ctx.fill();
    // Black tear streaks
    ctx.strokeStyle = '#0c0c0f';
    ctx.lineWidth = 4;
    [72, 84, 96, 160, 172, 184].forEach((tx, idx) => {
      ctx.beginPath();
      ctx.moveTo(tx, 128);
      ctx.lineTo(tx + (idx % 2 === 0 ? -4 : 4), 210);
      ctx.stroke();
    });
    // Wide unsettling smile
    ctx.strokeStyle = '#0c090b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 152, 52, 0.18, Math.PI - 0.18);
    ctx.stroke();
    // Pinprick pupils
    ctx.fillStyle = '#d4e2ea';
    ctx.beginPath(); ctx.arc(84, 110, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(172, 110, 4, 0, Math.PI * 2); ctx.fill();
  } else if (variant === 'mimic') {
    ctx.fillStyle = '#dcdedf';
    ctx.fillRect(0, 0, 256, 256);
    // Deep void eye sockets
    ctx.fillStyle = '#050506';
    ctx.beginPath(); ctx.arc(84, 108, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(172, 108, 28, 0, Math.PI * 2); ctx.fill();
    // Glowing pinprick white irises
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(84, 108, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(172, 108, 7, 0, Math.PI * 2); ctx.fill();
    // Wide razor grin
    ctx.fillStyle = '#12080a';
    ctx.beginPath();
    ctx.ellipse(128, 182, 68, 28, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#dedad2';
    for (let tx = 70; tx <= 186; tx += 12) {
      ctx.beginPath();
      ctx.moveTo(tx, 180);
      ctx.lineTo(tx + 5, 198);
      ctx.lineTo(tx + 10, 180);
      ctx.closePath();
      ctx.fill();
    }
  } else if (variant === 'child') {
    ctx.fillStyle = '#c5bfb4';
    ctx.fillRect(0, 0, 256, 256);
    // Blank sunken sockets
    ctx.fillStyle = '#8b8378';
    ctx.beginPath(); ctx.ellipse(86, 102, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(170, 102, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    // Elongated gaping dark mouth
    ctx.fillStyle = '#070606';
    ctx.beginPath();
    ctx.ellipse(128, 182, 34, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d342c';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1. THE BONE HOUND
 * Elongated pale ribbed body, dorsal spines, eyeless skull, 4 needle-stilt limbs
 */
export function buildBoneHoundModel() {
  const root = new THREE.Group();
  const paleMat = new THREE.MeshStandardMaterial({ color: 0xbcb6ae, roughness: 0.62, metalness: 0.08 });
  const muscleMat = new THREE.MeshStandardMaterial({ color: 0x421e22, roughness: 0.52 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x160c0f, roughness: 0.35, metalness: 0.4 });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.65;
  root.add(bodyPivot);

  // Ribbed hunched torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.92, 6, 10), paleMat);
  torso.rotation.x = Math.PI * 0.42;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 4, 8), muscleMat);
  belly.rotation.x = Math.PI * 0.42;
  belly.position.set(0, -0.1, 0.05);
  bodyPivot.add(belly);

  // Dorsal bone spikes piercing out of the back
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.34 - i * 0.025, 5), paleMat);
    spike.position.set((i % 2 === 0 ? 1 : -1) * 0.06, 0.28 + (i === 1 ? 0.08 : 0), 0.32 - i * 0.16);
    spike.rotation.x = -0.35;
    bodyPivot.add(spike);
  }

  // Eyeless pale skull + slit jaw
  const head = new THREE.Group();
  head.position.set(0, 0.44, 0.72);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), paleMat);
  skull.scale.set(0.88, 1.15, 1.05);
  head.add(skull);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.08), needleMat);
  slit.position.set(0, -0.02, 0.2);
  head.add(slit);
  // Subtle eerie dim amber glint deep inside jaw
  const eyeGlow = new THREE.PointLight(0xd94e2c, 6.5, 6.5, 1.4);
  eyeGlow.position.set(0, 0, 0.25);
  head.add(eyeGlow);
  bodyPivot.add(head);

  // Four elongated black needle-stilt limbs
  const makeNeedleLimb = (sx, sz, upperLen, lowerLen) => {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.08, sz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, upperLen, 7), muscleMat);
    upper.position.y = -upperLen / 2;
    upper.rotation.x = sz > 0 ? 0.24 : -0.36;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen * 0.92, sz > 0 ? 0.14 : -0.2);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.068, lowerLen, 7), needleMat);
    blade.rotation.x = Math.PI;
    blade.position.y = -lowerLen / 2;
    blade.castShadow = true;
    knee.add(blade);
    hip.add(knee);
    return { hip, knee };
  };

  const limbs = {
    fl: makeNeedleLimb(-0.34, 0.42, 0.82, 1.25),
    fr: makeNeedleLimb(0.34, 0.42, 0.82, 1.25),
    bl: makeNeedleLimb(-0.32, -0.42, 0.78, 1.18),
    br: makeNeedleLimb(0.32, -0.42, 0.78, 1.18)
  };
  Object.values(limbs).forEach((l) => bodyPivot.add(l.hip));

  return {
    root,
    animate(time, speed, chasing) {
      const freq = chasing ? 11.5 : speed > 0.2 ? 6.2 : 2.0;
      const amp = chasing ? 0.58 : speed > 0.2 ? 0.36 : 0.04;
      bodyPivot.position.y = 1.66 + Math.abs(Math.sin(time * freq)) * (chasing ? 0.18 : 0.06);
      bodyPivot.rotation.z = Math.sin(time * freq * 0.5) * 0.05;
      head.rotation.x = Math.sin(time * 2.3) * 0.12 + (chasing ? 0.22 : 0);
      head.rotation.z = Math.sin(time * 3.1) * (chasing ? 0.15 : 0.08);
      limbs.fl.hip.rotation.x = Math.sin(time * freq) * amp;
      limbs.br.hip.rotation.x = Math.sin(time * freq) * amp;
      limbs.fr.hip.rotation.x = -Math.sin(time * freq) * amp;
      limbs.bl.hip.rotation.x = -Math.sin(time * freq) * amp;
    }
  };
}

/**
 * 2. THE MOURNING VEIL
 * Tall faceted spectral woman in wide-brimmed hat, pale gown, cascading black hair & tears
 */
export function buildMourningVeilModel() {
  const root = new THREE.Group();
  const dressMat = new THREE.MeshStandardMaterial({
    color: 0xbac1c7,
    roughness: 0.75,
    flatShading: true,
    transparent: true,
    opacity: 0.92
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.9, side: THREE.DoubleSide });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, flatShading: true });

  const body = new THREE.Group();
  body.position.y = 0.22; // hovers hauntingly above the floor!
  root.add(body);

  // Tall faceted gown skirt
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.95, 7), dressMat);
  skirt.position.y = 0.98;
  skirt.castShadow = true;
  body.add(skirt);

  // Slender shoulders & waist
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.75, 6), dressMat);
  torso.position.y = 1.95;
  body.add(torso);

  // Elongated pale arms hanging softly in front
  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.05, 6), skinMat);
  lArm.position.set(-0.28, 1.55, 0.16);
  lArm.rotation.z = -0.14;
  lArm.rotation.x = -0.18;
  const rArm = lArm.clone();
  rArm.position.x = 0.28;
  rArm.rotation.z = 0.14;
  body.add(lArm, rArm);

  // Head + cascading ink-black hair + wide-brimmed hat
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), skinMat);
  head.scale.set(0.88, 1.15, 0.92);
  headGroup.add(head);

  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.34),
    new THREE.MeshBasicMaterial({ map: createHorrorFace('veil'), transparent: true })
  );
  facePlane.position.set(0, 0, 0.205);
  headGroup.add(facePlane);

  // Wide brimmed eerie hat (matches reference!)
  const brim = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.16, 9), dressMat);
  brim.position.y = 0.22;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 8), dressMat);
  crown.position.y = 0.34;
  headGroup.add(brim, crown);

  // Cascading ink-black hair sheets
  for (let i = 0; i < 6; i++) {
    const strand = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.55), hairMat);
    const ang = (i / 6) * Math.PI * 1.4 - Math.PI * 1.2;
    strand.position.set(Math.cos(ang) * 0.25, -0.58, Math.sin(ang) * 0.18 - 0.14);
    strand.rotation.y = -ang;
    headGroup.add(strand);
  }
  body.add(headGroup);

  // Cold spectral aura light
  const aura = new THREE.PointLight(0x88b8e6, 7.8, 7.2, 1.35);
  aura.position.set(0, 2.0, 0.35);
  body.add(aura);

  return {
    root,
    animate(time, speed, chasing) {
      body.position.y = 0.24 + Math.sin(time * 2.2) * 0.12;
      headGroup.rotation.z = Math.sin(time * 1.4) * (chasing ? 0.2 : 0.08);
      headGroup.rotation.x = chasing ? 0.18 : 0.06;
      lArm.rotation.x = -0.18 - (chasing ? 0.85 : Math.sin(time * 1.8) * 0.1);
      rArm.rotation.x = -0.18 - (chasing ? 0.85 : Math.cos(time * 1.8) * 0.1);
      skirt.rotation.y = Math.sin(time * 0.9) * 0.06;
    }
  };
}

/**
 * 3. THE MIMIC (Brief uncanny doorway apparition + voice mimic!)
 */
export function buildMimicModel() {
  const root = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8dadb, roughness: 0.55 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.42, 0.26), suitMat);
  body.position.y = 1.45;
  root.add(body);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.18), suitMat);
  legL.position.set(-0.13, 0.46, 0);
  const legR = legL.clone();
  legR.position.x = 0.13;
  root.add(legL, legR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), skinMat);
  head.scale.set(0.92, 1.15, 0.92);
  head.position.y = 2.42;
  root.add(head);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.36),
    new THREE.MeshBasicMaterial({ map: createHorrorFace('mimic'), transparent: true })
  );
  face.position.set(0, 2.42, 0.23);
  root.add(face);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.85, 0.13), suitMat);
  arm.position.set(0.32, 1.8, 0.26);
  arm.rotation.x = -1.2;
  root.add(arm);

  return {
    root,
    animate(time) {
      head.rotation.z = Math.sin(time * 2.1) * 0.24;
      face.rotation.z = head.rotation.z;
    }
  };
}

/**
 * 4. THE HOLLOW CHILD (Pale apparition in vintage shirt & suspenders pointing toward clues)
 */
export function buildHollowChildModel() {
  const root = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xc2c6ca, roughness: 0.85 });
  const shortMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.7 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.18), shortMat);
  legs.position.y = 0.45;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.2), shirtMat);
  torso.position.y = 0.9;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), skinMat);
  head.scale.set(0.95, 1.15, 0.95);
  head.position.y = 1.35;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.32),
    new THREE.MeshBasicMaterial({ map: createHorrorFace('child'), transparent: true })
  );
  face.position.set(0, 1.35, 0.195);
  const pointArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.09), shirtMat);
  pointArm.position.set(0.24, 1.0, 0.2);
  pointArm.rotation.x = -1.25;

  const aura = new THREE.PointLight(0x9bc0e0, 5.5, 5.8, 1.4);
  aura.position.set(0, 1.2, 0.25);

  root.add(legs, torso, head, face, pointArm, aura);

  return {
    root,
    animate(time) {
      root.position.y = Math.sin(time * 2.5) * 0.05;
      head.rotation.z = Math.sin(time * 1.1) * 0.12;
    }
  };
}
