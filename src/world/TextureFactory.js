/**
 * TextureFactory.js
 * Procedural hand-painted horror-anime style CanvasTextures so every wall,
 * floorboard, clock face, corkboard, mirror, rug, and cellar brick feels rich
 * and cinematic with zero flat untextured cubes and instant mobile loading.
 */

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class TextureFactory {
  constructor() {
    this.cache = new Map();
  }

  getToonGradient() {
    if (this.cache.has('toon')) return this.cache.get('toon');
    const data = new Uint8Array([
      48, 48, 48, 255,
      118, 118, 118, 255,
      195, 195, 195, 255,
      255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    this.cache.set('toon', tex);
    return tex;
  }

  /** Colonial Chandannagar cracked peeling plaster wall */
  getPlaster(variant = 'teal', rx = 2, ry = 1) {
    const key = `plaster_${variant}_${rx}_${ry}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const { c, ctx } = makeCanvas(512, 512);

    const palettes = {
      teal: ['#2a3c40', '#203034', '#3d4f50', '#162124'],
      ochre: ['#423929', '#322b1e', '#574a34', '#231e15'],
      study: ['#2e2725', '#211c1a', '#3f3530', '#161311'],
      shrine: ['#2d2830', '#211d24', '#403842', '#17141a'],
      gallery: ['#263036', '#1b2429', '#354249', '#12181c']
    };
    const [base, dark, light, stain] = palettes[variant] || palettes.teal;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle painterly mottling
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 === 0 ? light : dark;
      ctx.globalAlpha = 0.14 + Math.random() * 0.12;
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 512,
        Math.random() * 512,
        30 + Math.random() * 80,
        24 + Math.random() * 75,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Monsoon vertical damp streaks
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * 512;
      const w = 10 + Math.random() * 34;
      const grad = ctx.createLinearGradient(0, 0, 0, 260 + Math.random() * 220);
      grad.addColorStop(0, stain);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, 512);
    }

    // Hand-painted jagged exposed colonial brick patches peeking through peeling plaster
    for (let p = 0; p < 3; p++) {
      const px = 70 + Math.random() * 340;
      const py = 110 + Math.random() * 210;
      ctx.save();
      ctx.beginPath();
      const lobes = 11;
      for (let i = 0; i <= lobes; i++) {
        const ang = (i / lobes) * Math.PI * 2;
        const rx = 38 + Math.sin(i * 3.1 + p) * 14 + Math.random() * 10;
        const ry = 22 + Math.cos(i * 2.7 + p) * 9 + Math.random() * 6;
        const vx = px + Math.cos(ang) * rx;
        const vy = py + Math.sin(ang) * ry;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fillStyle = '#120b09';
      ctx.globalAlpha = 0.72;
      ctx.fill();
      ctx.clip();

      ctx.globalAlpha = 0.9;
      const bw = 20;
      const bh = 10;
      for (let row = -5; row <= 5; row++) {
        const off = (row % 2) * (bw / 2);
        for (let col = -5; col <= 5; col++) {
          const r = 64 + Math.floor(Math.random() * 28);
          ctx.fillStyle = `rgb(${r}, ${Math.floor(r * 0.45)}, ${Math.floor(r * 0.36)})`;
          ctx.fillRect(px + col * bw + off + 1, py + row * bh + 1, bw - 2, bh - 2);
        }
      }
      ctx.restore();
    }

    // Lower wooden wainscot dado rail
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a1512';
    ctx.fillRect(0, 380, 512, 132);
    ctx.fillStyle = '#2d231b';
    ctx.fillRect(0, 376, 512, 12);
    ctx.strokeStyle = '#120e0b';
    ctx.lineWidth = 3;
    for (let x = 0; x < 512; x += 64) {
      ctx.strokeRect(x + 8, 398, 48, 96);
    }

    // Hand-drawn anime ink cracks
    ctx.strokeStyle = '#0e1112';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      let cx = Math.random() * 512;
      let cy = Math.random() * 360;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 42;
        cy += Math.random() * 34;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    const tex = finalizeTexture(c, { repeatX: rx, repeatY: ry });
    this.cache.set(key, tex);
    return tex;
  }

  /** Aged teak wooden floorboards */
  getWoodFloor(rx = 4, ry = 3) {
    const key = `wood_${rx}_${ry}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#1d1610';
    ctx.fillRect(0, 0, 512, 512);

    const plankH = 42;
    for (let y = 0; y < 512; y += plankH) {
      const shade = 28 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 2}, ${shade - 8})`;
      ctx.fillRect(0, y + 1, 512, plankH - 2);

      // Wood grain streaks
      ctx.strokeStyle = 'rgba(10,6,3,0.32)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = y + 5 + Math.random() * (plankH - 10);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(170, gy + (Math.random() - 0.5) * 6, 340, gy + (Math.random() - 0.5) * 6, 512, gy);
        ctx.stroke();
      }

      // Cross seams + rusted nails
      const seamX = Math.floor(((y * 7) % 410) + 50);
      ctx.fillStyle = '#0c0805';
      ctx.fillRect(seamX, y, 3, plankH);
      ctx.fillStyle = '#090705';
      ctx.fillRect(seamX - 10, y + 10, 3, 3);
      ctx.fillRect(seamX - 10, y + plankH - 12, 3, 3);
      ctx.fillRect(seamX + 10, y + 10, 3, 3);
      ctx.fillRect(seamX + 10, y + plankH - 12, 3, 3);
    }

    // Dust & grime vignette blotches
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(8, 10, 12, 0.16)';
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 24 + Math.random() * 50, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = finalizeTexture(c, { repeatX: rx, repeatY: ry });
    this.cache.set(key, tex);
    return tex;
  }

  /** Wet cellar brick / stone tiles */
  getCellarStone(rx = 4, ry = 4) {
    const key = `cellar_${rx}_${ry}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#14191b';
    ctx.fillRect(0, 0, 512, 512);

    const bw = 64;
    const bh = 32;
    for (let row = 0; row < 512 / bh; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 512 / bw + 1; col++) {
        const s = 24 + Math.floor(Math.random() * 20);
        ctx.fillStyle = `rgb(${s}, ${s + 4}, ${s + 6})`;
        ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    // Damp moss patches
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = 'rgba(18, 36, 26, 0.34)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 44, 14 + Math.random() * 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = finalizeTexture(c, { repeatX: rx, repeatY: ry });
    this.cache.set(key, tex);
    return tex;
  }

  /** Hallway faded crimson colonial runner rug */
  getRug() {
    if (this.cache.has('rug')) return this.cache.get('rug');
    const { c, ctx } = makeCanvas(256, 512);
    ctx.fillStyle = '#3b191c';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#8b6a42';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 220, 476);
    ctx.strokeStyle = '#5c3b2e';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 184, 440);
    // Ornamental diamonds
    ctx.fillStyle = '#241014';
    for (let y = 90; y < 440; y += 84) {
      ctx.beginPath();
      ctx.moveTo(128, y - 34);
      ctx.lineTo(176, y);
      ctx.lineTo(128, y + 34);
      ctx.lineTo(80, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7d5f3a';
      ctx.stroke();
    }
    const tex = finalizeTexture(c);
    this.cache.set('rug', tex);
    return tex;
  }

  /** Grandfather clock dial frozen at 03:00 */
  getClockDial(timeLabel = '03:00') {
    const key = `clock_${timeLabel}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#d8ccb2';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d2217';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Roman numerals
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#1b1510';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    numerals.forEach((n, i) => {
      const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(n, 128 + Math.cos(ang) * 86, 128 + Math.sin(ang) * 86);
    });

    // Hour & minute hands
    ctx.strokeStyle = '#120e0b';
    ctx.lineCap = 'round';
    if (timeLabel === '02:59') {
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(182, 128); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(118, 46); ctx.stroke();
    } else {
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(184, 128); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 42); ctx.stroke();
    }
    ctx.fillStyle = '#7a1c1c';
    ctx.beginPath(); ctx.arc(128, 128, 8, 0, Math.PI * 2); ctx.fill();

    const tex = finalizeTexture(c);
    this.cache.set(key, tex);
    return tex;
  }

  /** Study corkboard with red strings linking 8 countries */
  getCorkboard() {
    if (this.cache.has('cork')) return this.cache.get('cork');
    const { c, ctx } = makeCanvas(512, 320);
    ctx.fillStyle = '#3b2b1d';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#1d150e';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 512, 320);

    const pts = [
      [75, 80], [160, 62], [250, 95], [355, 70],
      [430, 110], [120, 210], [275, 225], [400, 230]
    ];
    // Photos
    pts.forEach(([x, y], i) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((i % 2 === 0 ? -1 : 1) * 0.08);
      ctx.fillStyle = '#c8beaa';
      ctx.fillRect(-26, -30, 52, 62);
      ctx.fillStyle = i === 0 ? '#2b3d46' : '#1b1d22';
      ctx.fillRect(-22, -26, 44, 42);
      ctx.fillStyle = '#a32424';
      ctx.beginPath(); ctx.arc(0, -24, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    // Red connecting yarn
    ctx.strokeStyle = '#a82222';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1] - 22);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1] - 22);
      ctx.stroke();
    }
    // Center Polaroid
    ctx.fillStyle = '#ded7c8';
    ctx.fillRect(222, 122, 68, 82);
    ctx.fillStyle = '#0e1418';
    ctx.fillRect(228, 128, 56, 56);
    ctx.fillStyle = '#d49a4e';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('03:00', 238, 160);

    const tex = finalizeTexture(c);
    this.cache.set('cork', tex);
    return tex;
  }

  /** Ornate portrait texture with uncanny pale eyes */
  getPortrait(index = 0) {
    const key = `portrait_${index}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const { c, ctx } = makeCanvas(200, 260);
    ctx.fillStyle = '#151417';
    ctx.fillRect(0, 0, 200, 260);
    ctx.strokeStyle = '#6b5332';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 200, 260);

    // Silhouette figure
    ctx.fillStyle = '#252122';
    ctx.beginPath(); ctx.ellipse(100, 230, 58, 75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa0a3';
    ctx.beginPath(); ctx.ellipse(100, 118, 30, 38, 0, 0, Math.PI * 2); ctx.fill();
    // Hair
    ctx.fillStyle = '#0e0e11';
    ctx.beginPath(); ctx.arc(100, 108, 32, Math.PI, Math.PI * 2); ctx.fill();
    // Hollow dark sockets + pinprick glowing eyes
    ctx.fillStyle = '#050506';
    ctx.beginPath(); ctx.arc(88, 116, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(112, 116, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath(); ctx.arc(88, 116, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(112, 116, 2, 0, Math.PI * 2); ctx.fill();
    if (index % 2 === 1) {
      ctx.strokeStyle = '#181012';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(100, 128, 16, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    const tex = finalizeTexture(c);
    this.cache.set(key, tex);
    return tex;
  }

  /** Bloodstain / dark damp decal on floor */
  getStain() {
    if (this.cache.has('stain')) return this.cache.get('stain');
    const { c, ctx } = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 100);
    g.addColorStop(0, 'rgba(62, 10, 12, 0.85)');
    g.addColorStop(0.55, 'rgba(42, 8, 10, 0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(128, 128, 92, 68, 0.35, 0, Math.PI * 2);
    ctx.fill();
    const tex = finalizeTexture(c);
    this.cache.set('stain', tex);
    return tex;
  }
}
