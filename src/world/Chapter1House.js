/**
 * Chapter1House.js
 * ============================================================================
 * Chapter 1 — The Locked House (Chandannagar, India)
 * Interconnected 3D colonial mansion built on a 1 unit = 1 meter grid:
 *   - Foyer (x:-7..7, z:0..10)           — Main Gate (Route A), Grandfather Clock, Ledger
 *   - Drawing Room (x:-19..-7, z:0..10)  — Mirror (Veil scare), Brass Radio, Fireplace, Locked Cabinet
 *   - Dining Hall (x:7..19, z:0..10)     — Long Table, Breakable Plates, Brass Key, Pantry Hide
 *   - Gallery Hall (x:-7..7, z:-11..0)   — Looping hall, Portraits, Creaky Boards, Rug
 *   - Master Study (x:-19..-7, z:-11..0) — Corkboard, Mimic Phone, Breaker Box, Wall Safe
 *   - Shrine Wing (x:7..19, z:-11..0)    — Clock Gear Puzzle, Hollow Child, Monsoon Drain (Route B)
 *   - Monsoon Cellar (x:-9..9, z:-23..-11)— Brick vault, water puddles, Bone Hound lair, Gate Key
 * ============================================================================
 */

import * as THREE from 'three';

const WALL_H = 4.2;
const WALL_T = 0.34;
const DOOR_W = 2.6;

export const ROOM_BOUNDS = [
  { id: 'foyer', label: 'Grand Foyer', minX: -7, maxX: 7, minZ: 0, maxZ: 10 },
  { id: 'drawing', label: 'Drawing Room', minX: -19, maxX: -7, minZ: 0, maxZ: 10 },
  { id: 'dining', label: 'Dining Hall', minX: 7, maxX: 19, minZ: 0, maxZ: 10 },
  { id: 'gallery', label: 'Central Gallery', minX: -7, maxX: 7, minZ: -11, maxZ: 0 },
  { id: 'study', label: 'Master Study', minX: -19, maxX: -7, minZ: -11, maxZ: 0 },
  { id: 'shrine', label: 'Shrine & Clock Chamber', minX: 7, maxX: 19, minZ: -11, maxZ: 0 },
  { id: 'cellar', label: 'Monsoon Cellar', minX: -9, maxX: 9, minZ: -23, maxZ: -11 }
];

// Clean navigable waypoints shared by AI patrol/chase/search
export const WAYPOINTS = [
  { id: 'foyer_c', x: 0, z: 5.5, room: 'foyer' },
  { id: 'foyer_n', x: 0, z: 1.8, room: 'foyer' },
  { id: 'foyer_w', x: -5.2, z: 5, room: 'foyer' },
  { id: 'foyer_e', x: 5.2, z: 5, room: 'foyer' },
  { id: 'drawing_c', x: -13, z: 5, room: 'drawing' },
  { id: 'drawing_n', x: -13, z: 1.8, room: 'drawing' },
  { id: 'dining_c', x: 13, z: 7.4, room: 'dining' },
  { id: 'dining_n', x: 13, z: 1.8, room: 'dining' },
  { id: 'gallery_c', x: 0, z: -5.5, room: 'gallery' },
  { id: 'gallery_w', x: -5.2, z: -5.5, room: 'gallery' },
  { id: 'gallery_e', x: 5.2, z: -5.5, room: 'gallery' },
  { id: 'gallery_n', x: 0, z: -9.2, room: 'gallery' },
  { id: 'study_c', x: -13, z: -5.5, room: 'study' },
  { id: 'shrine_c', x: 13, z: -5.5, room: 'shrine' },
  { id: 'cellar_n', x: 0, z: -13.5, room: 'cellar' },
  { id: 'cellar_w', x: -5.8, z: -17.5, room: 'cellar' },
  { id: 'cellar_e', x: 5.8, z: -17.5, room: 'cellar' },
  { id: 'cellar_s', x: 0, z: -20.0, room: 'cellar' }
];

export class Chapter1House {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.colliders = [];      // { minX, maxX, minZ, maxZ, tag? }
    this.interactables = [];  // { id, type, label, hint, x, y, z, radius, mesh, ... }
    this.hidingSpots = [];    // { id, label, x, z, lookYaw, mesh }
    this.doors = [];          // { id, pivot, open, targetAngle, locked, collider }
    this.lights = [];         // { light, baseIntensity, flicker, phase, circuit: 'main'|'emergency' }
    this.curtains = [];       // billowing monsoon curtains
    this.creakZones = [];     // { minX, maxX, minZ, maxZ }
    this.waterZones = [];     // { minX, maxX, minZ, maxZ }
    this.breakableTraps = []; // { id, x, z, mesh, broken }
    this.pendulums = [];
    this.clockDials = [];
    this.portraits = [];
    this.mirrorMesh = null;
    this.cellarDoor = null;
    this.powerOn = false;

    this._buildFloorsAndCeilings();
    this._buildWalls();
    this._buildDoors();
    this._buildFoyerProps();
    this._buildDrawingProps();
    this._buildDiningProps();
    this._buildGalleryProps();
    this._buildStudyProps();
    this._buildShrineProps();
    this._buildCellarProps();
    this._buildLighting();
  }

  _addBoxCollider(cx, cz, w, d, tag = 'wall') {
    const col = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      tag,
      active: true
    };
    this.colliders.push(col);
    return col;
  }

  _wallMesh(cx, cz, w, d, variant = 'teal', h = WALL_H) {
    const repX = Math.max(1, Math.round(Math.max(w, d) / 4.2));
    const mat = new THREE.MeshStandardMaterial({
      map: this.tex.getPlaster(variant, repX, 1),
      roughness: 0.9,
      metalness: 0.05
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(cx, h / 2, cz);
    m.receiveShadow = true;
    m.castShadow = false;
    this.root.add(m);
    this._addBoxCollider(cx, cz, w, d, 'wall');
    return m;
  }

  _wallSegmentWithDoorway(x1, z1, x2, z2, doorCenterT = 0.5, variant = 'teal', doorW = DOOR_W) {
    const horizontal = Math.abs(z1 - z2) < 0.01;
    const len = horizontal ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const doorOffset = len * doorCenterT;
    const seg1Len = doorOffset - doorW / 2;
    const seg2Len = len - (doorOffset + doorW / 2);

    if (horizontal) {
      const startX = Math.min(x1, x2);
      const z = z1;
      if (seg1Len > 0.1) this._wallMesh(startX + seg1Len / 2, z, seg1Len, WALL_T, variant);
      if (seg2Len > 0.1) this._wallMesh(startX + len - seg2Len / 2, z, seg2Len, WALL_T, variant);
      // Lintel header above doorway
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, WALL_H - 2.65, WALL_T),
        new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.9 })
      );
      header.position.set(startX + doorOffset, 2.65 + (WALL_H - 2.65) / 2, z);
      this.root.add(header);
      // Teak doorframe trim
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x261b13, roughness: 0.8 });
      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, WALL_T + 0.1), trimMat);
      leftJamb.position.set(startX + doorOffset - doorW / 2, 1.35, z);
      const rightJamb = leftJamb.clone();
      rightJamb.position.x = startX + doorOffset + doorW / 2;
      this.root.add(leftJamb, rightJamb);
    } else {
      const startZ = Math.min(z1, z2);
      const x = x1;
      if (seg1Len > 0.1) this._wallMesh(x, startZ + seg1Len / 2, WALL_T, seg1Len, variant);
      if (seg2Len > 0.1) this._wallMesh(x, startZ + len - seg2Len / 2, WALL_T, seg2Len, variant);
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(WALL_T, WALL_H - 2.65, doorW),
        new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.9 })
      );
      header.position.set(x, 2.65 + (WALL_H - 2.65) / 2, startZ + doorOffset);
      this.root.add(header);
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x261b13, roughness: 0.8 });
      const j1 = new THREE.Mesh(new THREE.BoxGeometry(WALL_T + 0.1, 2.7, 0.16), trimMat);
      j1.position.set(x, 1.35, startZ + doorOffset - doorW / 2);
      const j2 = j1.clone();
      j2.position.z = startZ + doorOffset + doorW / 2;
      this.root.add(j1, j2);
    }
  }

  _buildFloorsAndCeilings() {
    // Upper ground floor teak planks (Drawing + Foyer + Dining + Gallery + Study + Shrine)
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.tex.getWoodFloor(12, 7),
      roughness: 0.82,
      metalness: 0.06
    });
    const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(39, 22), floorMat);
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(0, 0, -0.5);
    mainFloor.receiveShadow = true;
    this.root.add(mainFloor);

    // Cellar damp stone floor
    const cellarMat = new THREE.MeshStandardMaterial({
      map: this.tex.getCellarStone(6, 4),
      roughness: 0.55,
      metalness: 0.18
    });
    const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(19, 13), cellarMat);
    cellarFloor.rotation.x = -Math.PI / 2;
    cellarFloor.position.set(0, 0.005, -17);
    cellarFloor.receiveShadow = true;
    this.root.add(cellarFloor);

    // Reflective monsoon water puddles inside cellar
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x162630,
      roughness: 0.08,
      metalness: 0.82,
      transparent: true,
      opacity: 0.72
    });
    const puddle1 = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), puddleMat);
    puddle1.rotation.x = -Math.PI / 2;
    puddle1.position.set(-2.5, 0.015, -16.8);
    const puddle2 = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), puddleMat);
    puddle2.rotation.x = -Math.PI / 2;
    puddle2.position.set(3.4, 0.015, -19.2);
    this.root.add(puddle1, puddle2);
    this.waterZones.push({ minX: -6, maxX: 6.5, minZ: -22, maxZ: -13 });

    // Ceiling
    const ceilMat = new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.96
    });
    const mainCeil = new THREE.Mesh(new THREE.PlaneGeometry(40, 23), ceilMat);
    mainCeil.rotation.x = Math.PI / 2;
    mainCeil.position.set(0, WALL_H, -0.5);
    this.root.add(mainCeil);

    const cellarCeil = new THREE.Mesh(new THREE.PlaneGeometry(19, 13), ceilMat);
    cellarCeil.rotation.x = Math.PI / 2;
    cellarCeil.position.set(0, WALL_H - 0.3, -17);
    this.root.add(cellarCeil);

    // Exposed teak ceiling beams for cinematic depth
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x1f1711, roughness: 0.9 });
    for (let x = -16; x <= 16; x += 4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 22), beamMat);
      beam.position.set(x, WALL_H - 0.14, -0.5);
      this.root.add(beam);
    }

    // Hallway runner rug (quiet footsteps)
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 9.6),
      new THREE.MeshStandardMaterial({ map: this.tex.getRug(), roughness: 0.95 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, -5.5);
    rug.receiveShadow = true;
    this.root.add(rug);

    // Creaky bare wood hazard zones (off the rug in Gallery & Dining side)
    this.creakZones.push(
      { minX: -6.8, maxX: -1.6, minZ: -10.5, maxZ: -0.5 },
      { minX: 1.6, maxX: 6.8, minZ: -10.5, maxZ: -0.5 },
      { minX: 8, maxX: 18, minZ: 0.5, maxZ: 3.4 }
    );

    // Subtle dark stain decals for horror atmosphere
    const stainMat = new THREE.MeshBasicMaterial({
      map: this.tex.getStain(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    [[14.5, 2.2], [-1.5, -18.5], [16.5, -3.5]].forEach(([sx, sz]) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), stainMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(sx, 0.018, sz);
      this.root.add(s);
    });
  }

  _buildWalls() {
    // South outer walls (z = 10)
    this._wallMesh(0, 10, 14, WALL_T, 'teal');     // Foyer south
    this._wallMesh(-13, 10, 12, WALL_T, 'teal');   // Drawing south
    this._wallMesh(13, 10, 12, WALL_T, 'ochre');   // Dining south

    // West outer walls (x = -19) — Tall storm windows in Drawing Room
    this._wallMesh(-19, 5, WALL_T, 10, 'teal');
    this._wallMesh(-19, -5.5, WALL_T, 11, 'study');

    // East outer walls (x = 19)
    this._wallMesh(19, 5, WALL_T, 10, 'ochre');
    this._wallMesh(19, -5.5, WALL_T, 11, 'shrine');

    // North outer walls of side wings (z = -11)
    this._wallMesh(-13, -11, 12, WALL_T, 'study');
    this._wallMesh(13, -11, 12, WALL_T, 'shrine');

    // Cellar outer walls
    this._wallMesh(-9, -17, WALL_T, 12, 'gallery');
    this._wallMesh(9, -17, WALL_T, 12, 'gallery');
    this._wallMesh(0, -23, 18.3, WALL_T, 'gallery');

    // Interior dividers WITH wide navigable doorways (2.6m)
    // Foyer <-> Drawing (x = -7, z:0..10)
    this._wallSegmentWithDoorway(-7, 0, -7, 10, 0.48, 'teal');
    // Foyer <-> Dining (x = 7, z:0..10)
    this._wallSegmentWithDoorway(7, 0, 7, 10, 0.48, 'ochre');
    // Foyer <-> Gallery (z = 0, x:-7..7)
    this._wallSegmentWithDoorway(-7, 0, 7, 0, 0.5, 'gallery', 3.0);
    // Drawing <-> Study (z = 0, x:-19..-7)
    this._wallSegmentWithDoorway(-19, 0, -7, 0, 0.5, 'study');
    // Dining <-> Shrine (z = 0, x:7..19)
    this._wallSegmentWithDoorway(7, 0, 19, 0, 0.5, 'shrine');
    // Gallery <-> Study (x = -7, z:-11..0)
    this._wallSegmentWithDoorway(-7, -11, -7, 0, 0.5, 'study');
    // Gallery <-> Shrine (x = 7, z:-11..0)
    this._wallSegmentWithDoorway(7, -11, 7, 0, 0.5, 'shrine');
    // Gallery <-> Cellar (z = -11, x:-7..7)
    this._wallSegmentWithDoorway(-7, -11, 7, -11, 0.5, 'gallery');

    // Tall backlit storm windows (cool moonlight & lightning contrast!)
    const winMat = new THREE.MeshBasicMaterial({ color: 0x3b6088, transparent: true, opacity: 0.45 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.9 });
    const addWindow = (x, y, z, rotY = 0) => {
      const g = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.55), winMat);
      g.add(glass);
      // Louver bars
      for (let by = -1.1; by <= 1.1; by += 0.55) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.08), frameMat);
        bar.position.y = by;
        g.add(bar);
      }
      const mid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.65, 0.08), frameMat);
      g.add(mid);
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      this.root.add(g);
    };
    addWindow(-18.78, 2.15, 3.0, Math.PI / 2);
    addWindow(-18.78, 2.15, 7.0, Math.PI / 2);
    addWindow(-4.2, 2.15, 9.78, Math.PI);
    addWindow(4.2, 2.15, 9.78, Math.PI);
    addWindow(18.78, 2.15, 3.2, -Math.PI / 2);
    addWindow(-18.78, 2.15, -5.5, Math.PI / 2);
  }

  _addSwingingDoor({ id, x, z, rotY = 0, locked = false, lockReason = '', width = 2.45 }) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, z);
    pivot.rotation.y = rotY;

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2.62, 0.12),
      new THREE.MeshStandardMaterial({
        color: id === 'cellar_door' ? 0x26292e : 0x3b2618,
        roughness: 0.72,
        metalness: id === 'cellar_door' ? 0.55 : 0.1
      })
    );
    panel.position.set(width / 2, 1.31, 0);
    panel.castShadow = true;
    pivot.add(panel);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xb8914a, metalness: 0.85, roughness: 0.3 })
    );
    knob.position.set(width - 0.25, 1.12, 0.1);
    const knob2 = knob.clone();
    knob2.position.z = -0.1;
    pivot.add(knob, knob2);

    this.root.add(pivot);

    // Collider when door is closed
    const isHorizontal = Math.abs(Math.sin(rotY)) < 0.5;
    const cx = isHorizontal ? x + width / 2 : x;
    const cz = isHorizontal ? z : z - width / 2;
    const collider = this._addBoxCollider(
      cx,
      cz,
      isHorizontal ? width : 0.26,
      isHorizontal ? 0.26 : width,
      'door'
    );
    collider.active = locked;

    const door = {
      id,
      pivot,
      baseRotY: rotY,
      open: !locked && id !== 'cellar_door',
      angle: (!locked && id !== 'cellar_door') ? Math.PI * 0.48 : 0,
      targetAngle: (!locked && id !== 'cellar_door') ? Math.PI * 0.48 : 0,
      locked,
      lockReason,
      collider
    };
    pivot.rotation.y = rotY + door.angle;
    this.doors.push(door);

    if (id === 'cellar_door') {
      this.cellarDoor = door;
      this.interactables.push({
        id: 'door_cellar',
        type: 'door',
        doorId: id,
        label: 'Iron Cellar Door',
        hint: 'Heavy rusted bolt — linked to the Study Breaker or Shrine Clock',
        x: cx,
        y: 1.3,
        z: cz,
        radius: 2.35,
        mesh: panel
      });
    }
    return door;
  }

  _buildDoors() {
    // Cellar door starts locked until breaker is restored OR shrine clock solved!
    this._addSwingingDoor({
      id: 'cellar_door',
      x: -1.22,
      z: -11,
      rotY: 0,
      locked: true,
      lockReason: 'Sealed by a rusted magnetic bolt. Flip the Study Breaker or solve the Shrine Clock.'
    });
  }

  _addWardrobeHiding(id, label, x, z, rotY = 0) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.78 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.35, 0.9), mat);
    body.position.y = 1.175;
    body.castShadow = true;
    g.add(body);
    // Double door slit & brass handles
    const slit = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 2.1, 0.93),
      new THREE.MeshBasicMaterial({ color: 0x050506 })
    );
    slit.position.y = 1.15;
    g.add(slit);
    const hMat = new THREE.MeshStandardMaterial({ color: 0xb6904d, metalness: 0.85, roughness: 0.35 });
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.08), hMat);
    h1.position.set(-0.14, 1.15, 0.48);
    const h2 = h1.clone();
    h2.position.x = 0.14;
    g.add(h1, h2);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.root.add(g);

    const lookYaw = rotY;
    this.hidingSpots.push({
      id,
      label,
      x: x + Math.sin(rotY) * 1.15,
      z: z + Math.cos(rotY) * 1.15,
      insideX: x,
      insideZ: z,
      lookYaw,
      mesh: body
    });

    this.interactables.push({
      id,
      type: 'hide',
      spotId: id,
      label: `Hide in ${label}`,
      hint: 'Hold your breath. Do not overuse the same hiding spot.',
      x: x + Math.sin(rotY) * 1.0,
      y: 1.3,
      z: z + Math.cos(rotY) * 1.0,
      radius: 2.1,
      mesh: body
    });
  }

  _addPickupMarker(mesh, color = 0xe8c47a) {
    const glow = new THREE.PointLight(color, 3.8, 5.2, 1.5);
    glow.position.set(0, 0.55, 0);
    mesh.add(glow);
  }

  _buildFoyerProps() {
    // Route A EXIT: Chained Teak Main Entrance Door (z = 9.7)
    const gateGroup = new THREE.Group();
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.72 });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 0.2), gateMat);
    gate.position.set(0, 1.5, 9.72);
    gateGroup.add(gate);
    // Rusted chains crossed over the doors
    const chainMat = new THREE.MeshStandardMaterial({ color: 0x3d3530, metalness: 0.8, roughness: 0.45 });
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.1, 8), chainMat);
    c1.position.set(0, 1.45, 9.55);
    c1.rotation.z = 0.72;
    const c2 = c1.clone();
    c2.rotation.z = -0.72;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.14), new THREE.MeshStandardMaterial({ color: 0xb08642, metalness: 0.85 }));
    lock.position.set(0, 1.4, 9.5);
    gateGroup.add(c1, c2, lock);
    this.root.add(gateGroup);

    this.interactables.push({
      id: 'exit_main_gate',
      type: 'exit_gate',
      label: 'Chained Main Gate',
      hint: 'Requires Heavy Gate Key (from Cellar).',
      x: 0,
      y: 1.4,
      z: 9.0,
      radius: 2.5,
      mesh: lock
    });

    // Tall Antique Grandfather Clock (frozen at 03:00!)
    const clk = new THREE.Group();
    const clkBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.75, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.65 })
    );
    clkBody.position.y = 1.375;
    clkBody.castShadow = true;
    clk.add(clkBody);
    const dialMat = new THREE.MeshStandardMaterial({
      map: this.tex.getClockDial('03:00'),
      roughness: 0.5,
      emissive: 0x241d12,
      emissiveIntensity: 0.45
    });
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), dialMat);
    dial.position.set(0, 2.15, 0.295);
    clk.add(dial);
    this.clockDials.push(dial);
    // Brass pendulum
    const pendPivot = new THREE.Group();
    pendPivot.position.set(0, 1.55, 0.295);
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.82, 0.02), new THREE.MeshStandardMaterial({ color: 0xc29c52, metalness: 0.9 }));
    rod.position.y = -0.41;
    const bob = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), rod.material);
    bob.position.y = -0.82;
    pendPivot.add(rod, bob);
    clk.add(pendPivot);
    this.pendulums.push(pendPivot);

    clk.position.set(-3.4, 0, 1.15);
    this.root.add(clk);
    this._addBoxCollider(-3.4, 1.15, 1.0, 0.65, 'prop');
    this.interactables.push({
      id: 'foyer_clock',
      type: 'inspect',
      label: 'Grandfather Clock (03:00)',
      hint: 'Stopped at the exact moment the door slammed.',
      x: -3.4,
      y: 1.5,
      z: 1.85,
      radius: 2.2,
      mesh: dial
    });

    // Reception Table with Guest Ledger + Newspaper + Kerosene Lamp
    const tbl = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.82, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x2e2016, roughness: 0.72 })
    );
    tbl.position.set(3.4, 0.41, 2.0);
    tbl.castShadow = true;
    this.root.add(tbl);
    this._addBoxCollider(3.4, 2.0, 2.4, 0.95, 'prop');

    const ledger = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.06, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xcbbfa6, roughness: 0.9 })
    );
    ledger.position.set(2.9, 0.85, 2.0);
    this._addPickupMarker(ledger, 0xd49a4e);
    this.root.add(ledger);

    this.interactables.push({
      id: 'doc_guest_ledger',
      type: 'document',
      docId: 'guest_ledger',
      label: 'Guest Ledger',
      hint: 'The last line is still wet with ink.',
      x: 2.9,
      y: 0.9,
      z: 2.2,
      radius: 2.2,
      mesh: ledger
    });

    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xbcb099, roughness: 0.95 })
    );
    paper.rotation.x = -Math.PI / 2;
    paper.position.set(3.9, 0.835, 2.0);
    this.root.add(paper);
    this.interactables.push({
      id: 'doc_newspaper_clipping',
      type: 'document',
      docId: 'newspaper_clipping',
      label: 'Old Newspaper Clipping',
      hint: 'Missing persons report — Chandannagar.',
      x: 3.9,
      y: 0.9,
      z: 2.2,
      radius: 2.2,
      mesh: paper
    });

    // Foyer Wardrobe hiding spot
    this._addWardrobeHiding('hide_foyer', 'Foyer Wardrobe', 5.8, 1.0, 0);

    // Decorative grand staircase silhouette tucked in corner (visual storytelling)
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.42), stairMat);
      step.position.set(5.4, 0.12 + i * 0.26, 8.6 - i * 0.42);
      this.root.add(step);
    }
    this._addBoxCollider(5.4, 7.6, 2.3, 2.8, 'stair');
  }

  _buildDrawingProps() {
    // Billowing sheer white curtains beside tall monsoon windows
    const curtMat = new THREE.MeshStandardMaterial({
      color: 0xc5cfda,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      roughness: 0.9
    });
    [3.0, 7.0].forEach((cz, idx) => {
      const curt = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.1, 4, 6), curtMat);
      curt.position.set(-18.4, 1.85, cz);
      curt.rotation.y = Math.PI / 2;
      curt.userData = { baseX: -18.4, phase: idx * 1.9 };
      this.root.add(curt);
      this.curtains.push(curt);
    });

    // Ornate Cracked Wall Mirror (triggers Mourning Veil spectral apparition!)
    const mirrorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 2.1, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x735631, metalness: 0.72, roughness: 0.35 })
    );
    mirrorFrame.position.set(-13, 1.85, 9.72);
    this.root.add(mirrorFrame);
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 1.82),
      new THREE.MeshStandardMaterial({
        color: 0x5c7280,
        metalness: 0.95,
        roughness: 0.12,
        emissive: 0x10202e,
        emissiveIntensity: 0.35
      })
    );
    mirrorGlass.position.set(-13, 1.85, 9.64);
    mirrorGlass.rotation.y = Math.PI;
    this.root.add(mirrorGlass);
    this.mirrorMesh = mirrorGlass;
    this.interactables.push({
      id: 'drawing_mirror',
      type: 'mirror',
      label: 'Cracked Wall Mirror',
      hint: 'Your reflection feels half a second too slow.',
      x: -13,
      y: 1.7,
      z: 8.6,
      radius: 2.6,
      mesh: mirrorGlass
    });

    // Vintage Brass Radio Table (personalized transmission!)
    const rTbl = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.76, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.76 })
    );
    rTbl.position.set(-15.5, 0.38, 5.2);
    this.root.add(rTbl);
    this._addBoxCollider(-15.5, 5.2, 1.1, 0.7, 'prop');
    const radio = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.34, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x6b4d2b, metalness: 0.5, roughness: 0.45 })
    );
    radio.position.set(-15.5, 0.93, 5.2);
    this._addPickupMarker(radio, 0x78b0d6);
    this.root.add(radio);
    this.interactables.push({
      id: 'drawing_radio',
      type: 'radio',
      label: 'Vintage Brass Radio',
      hint: 'Tuned to frequency 03.00 MHz.',
      x: -15.5,
      y: 1.0,
      z: 5.2,
      radius: 2.3,
      mesh: radio
    });

    // Faded Velvet Sofa
    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.75, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x3b1d24, roughness: 0.92 })
    );
    sofa.position.set(-13, 0.375, 5.2);
    sofa.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.25), sofa.material);
    back.position.set(-13, 0.65, 5.6);
    this.root.add(sofa, back);
    this._addBoxCollider(-13, 5.2, 2.6, 1.05, 'prop');

    // Stone Fireplace with Charred Letter
    const fp = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.65, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.94 })
    );
    fp.position.set(-9.4, 0.825, 9.5);
    this.root.add(fp);
    this._addBoxCollider(-9.4, 9.5, 1.9, 0.7, 'prop');
    const letter = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xb09f82, emissive: 0x2b1a0c, emissiveIntensity: 0.4 })
    );
    letter.rotation.x = -Math.PI / 2;
    letter.position.set(-9.4, 1.68, 9.4);
    this.root.add(letter);
    this.interactables.push({
      id: 'doc_charred_letter',
      type: 'document',
      docId: 'charred_letter',
      label: 'Charred Letter',
      hint: 'Contains Safe Hint & Route B clue.',
      x: -9.4,
      y: 1.5,
      z: 8.8,
      radius: 2.3,
      mesh: letter
    });

    // Locked Brass Cabinet containing Heavy Bolt Cutter (Route B!)
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.55, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x3b2c1d, metalness: 0.3, roughness: 0.55 })
    );
    cab.position.set(-16.8, 0.775, 9.4);
    this._addPickupMarker(cab, 0xd49a4e);
    this.root.add(cab);
    this._addBoxCollider(-16.8, 9.4, 1.2, 0.6, 'prop');
    this.interactables.push({
      id: 'brass_cabinet',
      type: 'cabinet',
      label: 'Locked Brass Cabinet',
      hint: 'Requires the Brass Cabinet Key (Dining Hall). Holds Bolt Cutter.',
      x: -16.8,
      y: 1.0,
      z: 8.7,
      radius: 2.3,
      mesh: cab
    });

    this._addWardrobeHiding('hide_drawing', 'Drawing Room Armoire', -10.0, 1.1, 0);
  }

  _buildDiningProps() {
    // Long weathered mahogany dining table
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.84, 1.65),
      new THREE.MeshStandardMaterial({ color: 0x2d1f15, roughness: 0.72 })
    );
    table.position.set(13, 0.42, 5.1);
    table.castShadow = true;
    this.root.add(table);
    this._addBoxCollider(13, 5.1, 5.8, 1.65, 'prop');

    // Overturned chairs for storytelling
    const chMat = new THREE.MeshStandardMaterial({ color: 0x221710, roughness: 0.8 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), chMat);
    c1.position.set(11.6, 0.28, 3.5);
    c1.rotation.set(0.35, 0.5, 1.1);
    const c2 = c1.clone();
    c2.position.set(14.8, 0.28, 6.8);
    c2.rotation.set(-0.2, 0.9, 0.15);
    this.root.add(c1, c2);

    // BREAKABLE PORCELAIN TRAP (loud noise attracts Bone Hound!)
    const plateGroup = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({ color: 0xd0d0cc, roughness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.04, 14), pMat);
      pl.position.set((i - 1) * 0.26, 0.02, (i % 2) * 0.1);
      plateGroup.add(pl);
    }
    plateGroup.position.set(10.6, 0.86, 4.4);
    this.root.add(plateGroup);
    this.breakableTraps.push({
      id: 'dining_plates',
      x: 10.6,
      z: 3.4,
      mesh: plateGroup,
      broken: false
    });

    // Brass Cabinet Key on far end of table
    const keyMesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.11, 0.03, 24, 6),
      new THREE.MeshStandardMaterial({ color: 0xd9a84c, metalness: 0.9, roughness: 0.25, emissive: 0x452d0a })
    );
    keyMesh.position.set(15.3, 0.94, 5.1);
    this._addPickupMarker(keyMesh, 0xd9a84c);
    this.root.add(keyMesh);
    this.interactables.push({
      id: 'pickup_brass_key',
      type: 'pickup',
      itemId: 'brass_key',
      itemLabel: 'Brass Cabinet Key',
      label: 'Brass Cabinet Key',
      hint: 'Unlocks the cabinet in the Drawing Room.',
      x: 15.3,
      y: 0.95,
      z: 5.1,
      radius: 2.35,
      mesh: keyMesh
    });

    // Flashlight Battery Pack
    const batt = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x4d8fb3, metalness: 0.4, roughness: 0.4, emissive: 0x103044 })
    );
    batt.position.set(11.6, 0.92, 5.6);
    this._addPickupMarker(batt, 0x67b5e0);
    this.root.add(batt);
    this.interactables.push({
      id: 'pickup_battery_1',
      type: 'battery',
      label: 'Flashlight Battery',
      hint: 'Restores +60% battery charge.',
      x: 11.6,
      y: 0.92,
      z: 5.6,
      radius: 2.3,
      mesh: batt
    });

    // Bandage / First Aid
    const med = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.2, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xb83838, roughness: 0.5, emissive: 0x380c0c })
    );
    med.position.set(17.5, 0.5, 8.6);
    this._addPickupMarker(med, 0xd45555);
    this.root.add(med);
    this.interactables.push({
      id: 'pickup_medkit_1',
      type: 'medkit',
      label: 'First Aid Bandage',
      hint: 'Restores +50 Health.',
      x: 17.5,
      y: 0.6,
      z: 8.6,
      radius: 2.2,
      mesh: med
    });

    // Tall pantry cupboard hiding spot
    this._addWardrobeHiding('hide_dining', 'Dining Pantry Cupboard', 17.8, 1.8, -Math.PI / 2);
  }

  _buildGalleryProps() {
    // Watching colonial portraits lining the corridor walls
    const positions = [
      [-4.2, 2.05, -0.24, Math.PI],
      [4.2, 2.05, -0.24, Math.PI],
      [-6.76, 2.05, -2.5, Math.PI / 2],
      [6.76, 2.05, -8.2, -Math.PI / 2]
    ];
    positions.forEach(([x, y, z, rotY], i) => {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 1.38),
        new THREE.MeshStandardMaterial({
          map: this.tex.getPortrait(i),
          roughness: 0.72
        })
      );
      p.position.set(x, y, z);
      p.rotation.y = rotY;
      this.root.add(p);
      this.portraits.push(p);
    });

    // Side pedestal with Salt Flare
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.85 })
    );
    ped.position.set(4.5, 0.45, -9.8);
    this.root.add(ped);
    const flare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xc94f38, emissive: 0x52180e })
    );
    flare.position.set(4.5, 1.05, -9.8);
    this._addPickupMarker(flare, 0xe06444);
    this.root.add(flare);
    this.interactables.push({
      id: 'pickup_flare_1',
      type: 'flare',
      label: 'Salt Flare Charm',
      hint: 'Press SPACE (or flare button) to blind & repel nearby entities.',
      x: 4.5,
      y: 1.0,
      z: -9.8,
      radius: 2.2,
      mesh: flare
    });
  }

  _buildStudyProps() {
    // Investigation Corkboard (8 countries linked with red strings)
    const cork = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.75),
      new THREE.MeshStandardMaterial({
        map: this.tex.getCorkboard(),
        roughness: 0.88,
        emissive: 0x160f0b,
        emissiveIntensity: 0.4
      })
    );
    cork.position.set(-13, 2.0, -10.76);
    this.root.add(cork);
    this.interactables.push({
      id: 'doc_investigation_board',
      type: 'document',
      docId: 'investigation_board',
      label: 'Investigation Board',
      hint: 'Red strings linking 8 countries — including your photo.',
      x: -13,
      y: 1.6,
      z: -9.6,
      radius: 2.5,
      mesh: cork
    });

    // Heavy Study Desk + Rotary Mimic Telephone + Green Banker Lamp
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.8, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.68 })
    );
    desk.position.set(-13, 0.4, -5.5);
    desk.castShadow = true;
    this.root.add(desk);
    this._addBoxCollider(-13, -5.5, 2.3, 1.05, 'prop');

    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.2, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x151518, metalness: 0.6, roughness: 0.3 })
    );
    phone.position.set(-12.5, 0.9, -5.5);
    this._addPickupMarker(phone, 0xd49a4e);
    this.root.add(phone);
    this.interactables.push({
      id: 'study_phone',
      type: 'mimic_phone',
      label: 'Rotary Telephone',
      hint: '"Whatever you hear, do not answer."',
      x: -12.5,
      y: 0.95,
      z: -5.5,
      radius: 2.4,
      mesh: phone
    });

    // Towering Bookshelves
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x211711, roughness: 0.88 });
    [-17.5, -15.4].forEach((sx) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.0, 0.55), shelfMat);
      sh.position.set(sx, 1.5, -10.5);
      this.root.add(sh);
      this._addBoxCollider(sx, -10.5, 1.4, 0.6, 'prop');
    });

    // Electrical Breaker / Fuse Box (interactive circuit puzzle!)
    const breaker = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x384044, metalness: 0.72, roughness: 0.4 })
    );
    breaker.position.set(-18.68, 1.65, -2.5);
    this._addPickupMarker(breaker, 0x89b09a);
    this.root.add(breaker);
    this.interactables.push({
      id: 'puzzle_breaker',
      type: 'puzzle_breaker',
      label: 'Electrical Breaker Box',
      hint: 'Restores emergency lights & unbolts the Cellar Door (alerts entities!).',
      x: -17.9,
      y: 1.6,
      z: -2.5,
      radius: 2.4,
      mesh: breaker
    });

    // Brass Wall Safe (3-digit puzzle -> code 3-1-9!)
    const safe = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.78, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x24282b, metalness: 0.8, roughness: 0.35 })
    );
    safe.position.set(-9.0, 1.35, -10.6);
    this._addPickupMarker(safe, 0xd49a4e);
    this.root.add(safe);
    this.interactables.push({
      id: 'puzzle_safe',
      type: 'puzzle_safe',
      label: 'Iron Wall Safe',
      hint: 'Three-digit combination hidden in the Drawing Room letter.',
      x: -9.0,
      y: 1.35,
      z: -9.7,
      radius: 2.3,
      mesh: safe
    });

    this._addWardrobeHiding('hide_study', 'Study Desk Alcove', -17.8, -8.5, Math.PI / 2);
  }

  _buildShrineProps() {
    // Route B EXIT: Rusted Monsoon Drain Grate (x = 18.7)
    const grate = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.5, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.82, roughness: 0.5 })
    );
    grate.position.set(18.78, 1.25, -5.5);
    this.root.add(grate);
    this.interactables.push({
      id: 'exit_drain',
      type: 'exit_drain',
      label: 'Monsoon Drain Grate',
      hint: 'Requires Bolt Cutter (Drawing Room cabinet) for silent escape!',
      x: 18.0,
      y: 1.25,
      z: -5.5,
      radius: 2.5,
      mesh: grate
    });

    // Shrine Clock Gear Mechanism (interactive 03:00 vs 02:59 puzzle!)
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.3, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x2d241c, roughness: 0.78 })
    );
    ped.position.set(13, 0.65, -9.8);
    this.root.add(ped);
    this._addBoxCollider(13, -9.8, 1.2, 0.9, 'prop');
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 24),
      new THREE.MeshStandardMaterial({
        map: this.tex.getClockDial('03:00'),
        emissive: 0x3b2a14,
        emissiveIntensity: 0.45
      })
    );
    face.position.set(13, 1.78, -9.65);
    this._addPickupMarker(face, 0xd49a4e);
    this.root.add(face);
    this.clockDials.push(face);
    this.interactables.push({
      id: 'puzzle_clock',
      type: 'puzzle_clock',
      label: 'Shrine Clock Mechanism',
      hint: 'Align the hands to unseal the cellar latch—choose carefully.',
      x: 13,
      y: 1.5,
      z: -8.9,
      radius: 2.4,
      mesh: face
    });

    // Warm brass oil diya lamps along shrine floor
    const diyaMat = new THREE.MeshStandardMaterial({ color: 0xd9a04e, emissive: 0xc27722, emissiveIntensity: 0.9 });
    [[11.2, -9.5], [14.8, -9.5], [13, -6.2]].forEach(([dx, dz]) => {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.08, 10), diyaMat);
      d.position.set(dx, 0.04, dz);
      this.root.add(d);
    });

    this._addWardrobeHiding('hide_shrine', 'Shrine Closet', 9.2, -1.2, 0);
  }

  _buildCellarProps() {
    // Stone Altar holding Heavy Gate Key + Hollow Hour Tape #01
    const altar = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.95, 1.25),
      new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.9 })
    );
    altar.position.set(0, 0.475, -20.5);
    this.root.add(altar);
    this._addBoxCollider(0, -20.5, 2.1, 1.25, 'prop');

    const gateKey = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.14, 0.038, 28, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8be62, metalness: 0.95, roughness: 0.2, emissive: 0x69470d })
    );
    gateKey.position.set(-0.4, 1.15, -20.5);
    this._addPickupMarker(gateKey, 0xe8be62);
    this.root.add(gateKey);
    this.interactables.push({
      id: 'pickup_gate_key',
      type: 'gate_key',
      label: 'Heavy Gate Key',
      hint: 'Unlocks the Chained Main Gate — taking it wakes the house.',
      x: -0.4,
      y: 1.1,
      z: -20.0,
      radius: 2.5,
      mesh: gateKey
    });

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.07, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3b444b, metalness: 0.5, emissive: 0x152b3b })
    );
    tape.position.set(0.5, 1.0, -20.5);
    this._addPickupMarker(tape, 0x78b0d6);
    this.root.add(tape);
    this.interactables.push({
      id: 'doc_hollow_tape',
      type: 'document',
      docId: 'hollow_tape',
      label: 'Hollow Hour Tape #01',
      hint: 'Audio evidence from the cellar altar.',
      x: 0.5,
      y: 1.0,
      z: -20.0,
      radius: 2.4,
      mesh: tape
    });

    // Atmospheric brick pillars in cellar (great for breaking line-of-sight during chases!)
    const pMat = new THREE.MeshStandardMaterial({ color: 0x202529, roughness: 0.92 });
    [[-4.2, -16.5], [4.2, -16.5]].forEach(([px, pz]) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.0, 1.1), pMat);
      pil.position.set(px, 2.0, pz);
      this.root.add(pil);
      this._addBoxCollider(px, pz, 1.1, 1.1, 'pillar');
    });

    // Cellar Battery Reserve
    const batt = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x4d8fb3, emissive: 0x103044 })
    );
    batt.position.set(-7.6, 0.15, -13.0);
    this._addPickupMarker(batt, 0x67b5e0);
    this.root.add(batt);
    this.interactables.push({
      id: 'pickup_battery_2',
      type: 'battery',
      label: 'Cellar Battery',
      hint: 'Restores +60% flashlight charge.',
      x: -7.6,
      y: 0.3,
      z: -13.0,
      radius: 2.2,
      mesh: batt
    });
  }

  _addHangingLamp(x, z, color, intensity, circuit = 'main', flicker = 0.25) {
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6),
      new THREE.MeshBasicMaterial({ color: 0x0b0b0c })
    );
    cord.position.set(x, WALL_H - 0.48, z);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(x, WALL_H - 0.95, z);
    this.root.add(cord, bulb);

    const light = new THREE.PointLight(color, intensity, 22, 1.35);
    light.position.set(x, WALL_H - 1.1, z);
    this.root.add(light);

    this.lights.push({
      light,
      bulb,
      baseIntensity: circuit === 'emergency' ? intensity * 0.45 : intensity,
      fullIntensity: intensity,
      flicker,
      phase: Math.random() * Math.PI * 2,
      circuit
    });
  }

  _buildLighting() {
    // Rich moody cinematic hemisphere ambient (cool monsoon moonlight vs warm teak bounce)
    const hemi = new THREE.HemisphereLight(0x52739c, 0x3b2c1e, 1.38);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    // Foyer warm colonial brass bulb
    this._addHangingLamp(0, 5.2, 0xe8b266, 26, 'main', 0.25);
    // Drawing Room cool moonlight + dim sepia
    this._addHangingLamp(-13, 5.0, 0x7baee0, 22, 'emergency', 0.2);
    // Dining Hall sickly ochre glow
    this._addHangingLamp(13, 5.1, 0xd8bd72, 24, 'emergency', 0.38);
    // Gallery corridor tension lights
    this._addHangingLamp(0, -5.5, 0x8fb4d4, 20, 'emergency', 0.42);
    // Study warm green banker lamp tone
    this._addHangingLamp(-13, -5.5, 0x7ec994, 24, 'main', 0.14);
    // Shrine warm amber diya glow
    this._addHangingLamp(13, -7.2, 0xe39549, 26, 'main', 0.18);
    // Cellar ominous cold teal depth
    this._addHangingLamp(0, -18.2, 0x78b9c9, 22, 'emergency', 0.48);
  }

  setPowerOn(on) {
    this.powerOn = on;
    for (const l of this.lights) {
      if (l.circuit === 'emergency') {
        l.baseIntensity = on ? l.fullIntensity * 1.45 : l.fullIntensity * 0.45;
      }
    }
    this.hemiLight.intensity = on ? 1.85 : 1.38;
  }

  triggerBlackout(seconds = 2.6) {
    this.blackoutTimer = seconds;
  }

  unlockCellarDoor() {
    if (!this.cellarDoor) return;
    this.cellarDoor.locked = false;
    this.cellarDoor.open = true;
    this.cellarDoor.targetAngle = Math.PI * 0.52;
    this.cellarDoor.collider.active = false;
  }

  setClockDials(timeLabel) {
    const tex = this.tex.getClockDial(timeLabel);
    for (const d of this.clockDials) {
      d.material.map = tex;
      d.material.needsUpdate = true;
    }
  }

  getRoomAt(x, z) {
    for (const r of ROOM_BOUNDS) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        return r;
      }
    }
    return ROOM_BOUNDS[0];
  }

  isCreakyAt(x, z) {
    return this.creakZones.some((c) => x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ);
  }

  isWaterAt(x, z) {
    return this.waterZones.some((w) => x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ);
  }

  update(dt, time, playerPos, { chaseActive = false, reducedFlashing = false } = {}) {
    // Animate swinging doors
    for (const d of this.doors) {
      d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 4.5);
      d.pivot.rotation.y = d.baseRotY + d.angle;
    }

    // Billow sheer monsoon curtains
    for (const c of this.curtains) {
      c.position.x = c.userData.baseX + Math.sin(time * 1.45 + c.userData.phase) * 0.14;
      c.rotation.z = Math.sin(time * 1.1 + c.userData.phase) * 0.08;
    }

    // Flicker lamps / chase blackout pulses
    const blackout = this.blackoutTimer > 0;
    if (blackout) this.blackoutTimer -= dt;

    for (const l of this.lights) {
      if (blackout) {
        l.light.intensity = 0.04;
        continue;
      }
      const fl = reducedFlashing ? 0.05 : l.flicker;
      const chaseMod = chaseActive ? 0.5 + 0.5 * Math.sin(time * 14 + l.phase) : 1;
      const wave = Math.sin(time * 4.2 + l.phase) * Math.sin(time * 11.7 + l.phase);
      const val = l.baseIntensity * chaseMod * (1 - Math.max(0, wave) * fl);
      l.light.intensity = Math.max(0.08, val);
    }

    // Subtle portrait tilt tracking when player walks nearby in Gallery
    if (playerPos) {
      for (const p of this.portraits) {
        const dist = p.position.distanceTo(playerPos);
        if (dist < 4.5) {
          p.rotation.z = Math.sin(time * 0.6) * 0.02;
        }
      }
    }
  }
}
