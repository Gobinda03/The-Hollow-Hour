/**
 * CharacterPreview3D.js
 * Renders a live rotating 3D preview of the selected anime protagonist preset
 * inside the Character Introduction screen so players can inspect their identity.
 */

import * as THREE from 'three';
import { Protagonist3D } from '../characters/Protagonist3D.js';
import { TextureFactory } from '../world/TextureFactory.js';

export class CharacterPreview3D {
  constructor(canvas, appearance) {
    this.canvas = canvas;
    this.textures = new TextureFactory();
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
    this.camera.position.set(0, 1.32, 3.35);
    this.camera.lookAt(0, 1.0, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    // Dramatic anime rim lighting
    const hemi = new THREE.HemisphereLight(0xa4c8eb, 0x3a2c20, 1.65);
    const key = new THREE.DirectionalLight(0xf6d59e, 2.2);
    key.position.set(2.5, 4, 3);
    const rim = new THREE.DirectionalLight(0x78b0e8, 1.85);
    rim.position.set(-2.5, 2.5, -2.5);
    this.scene.add(hemi, key, rim);

    // Subtle floor pedestal ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.72, 36),
      new THREE.MeshBasicMaterial({ color: 0xd49a4e, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);

    this.character = null;
    this.setAppearance(appearance);
    this.time = 0;
    this.active = true;
    this.resize();
    this._loop();
  }

  setAppearance(ap) {
    if (this.character) this.scene.remove(this.character.root);
    this.character = new Protagonist3D(ap, this.textures.getToonGradient());
    this.scene.add(this.character.root);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(200, parent.clientWidth);
    const h = Math.max(280, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _loop = () => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this._loop);
    this.time += 0.016;
    if (this.character) {
      this.character.root.rotation.y = Math.sin(this.time * 0.55) * 0.48;
      this.character.update(0.016, { speed: 0, flashlightOn: true });
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.renderer.dispose();
  }
}
