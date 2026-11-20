// Small textures drawn at runtime on a canvas (no image files).
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

let glow = null;
let cloud = null;
const hulls = {};

const HULL_TEX = 512;
/** How each finish is drawn: panel rows, seams, how many panels are a shade off, rivets, and whether it is worn. */
const FINISHES = {
  worn: { rows: 7, seam: 'rgba(40,34,28,0.75)', seamWidth: 1.6, shade: 0.35, rivets: 0.25, worn: true },
  clean: { rows: 6, seam: 'rgba(8,10,13,0.85)', seamWidth: 2, shade: 0.25, rivets: 0, worn: false },
};

/**
 * A hull surface, drawn once per finish and shared by every ship: near-white panels (the material's colour
 * tints them) split unevenly, with seams and rivets; a worn one adds grime streaks, scorch, chipped paint and
 * stencil marks, a clean one a few lit seams. It serves as both colour and bump map.
 */
export function hullTexture(finish) {
  if (hulls[finish]) return hulls[finish];
  const o = FINISHES[finish];
  const r = createRng(0x5eed).fork(finish);
  const size = HULL_TEX;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#e4e4e4';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) { // soft tonal variation, so panels are not one flat colour
    g.fillStyle = `rgba(0,0,0,${r.range(0.02, 0.08)})`;
    g.fillRect(r.range(0, size), r.range(0, size), r.range(30, 140), r.range(30, 140));
  }
  const h = size / o.rows;
  for (let y = 0; y < o.rows; y++) {
    for (let x = 0; x < size;) {
      const w = Math.min(size - x, r.range(h * 0.8, h * 2.6));
      if (r.chance(o.shade)) {
        g.fillStyle = `rgba(${r.chance(0.5) ? '0,0,0' : '255,255,255'},${r.range(0.03, 0.09)})`;
        g.fillRect(x, y * h, w, h);
      }
      g.strokeStyle = o.seam;
      g.lineWidth = o.seamWidth;
      g.strokeRect(x + 0.5, y * h + 0.5, w, h);
      if (r.chance(o.rivets)) {
        g.fillStyle = o.seam;
        for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 6, y * h + 4, 2, 2);
      }
      x += w;
    }
  }
  if (o.worn) {
    for (let i = 0; i < 70; i++) { // grime streaks running back from panel edges
      const x = r.range(0, size), y = r.range(0, size), len = r.range(20, 120);
      const grad = g.createLinearGradient(x, y, x, y + len);
      grad.addColorStop(0, `rgba(30,22,14,${r.range(0.12, 0.35)})`);
      grad.addColorStop(1, 'rgba(30,22,14,0)');
      g.fillStyle = grad;
      g.fillRect(x, y, r.range(2, 7), len);
    }
    for (let i = 0; i < 14; i++) { // scorch
      const x = r.range(0, size), y = r.range(0, size), rad = r.range(14, 60);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(20,14,10,${r.range(0.25, 0.5)})`);
      grad.addColorStop(1, 'rgba(20,14,10,0)');
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 260; i++) { // chipped paint
      g.fillStyle = `rgba(250,250,245,${r.range(0.3, 0.7)})`;
      g.fillRect(r.range(0, size), r.range(0, size), r.range(1, 4), r.range(1, 3));
    }
    g.fillStyle = 'rgba(30,26,22,0.55)';
    for (let i = 0; i < 10; i++) { // stencil marks
      const x = r.range(0, size - 40), y = r.range(0, size - 10);
      for (let k = 0; k < r.int(2, 5); k++) g.fillRect(x + k * 7, y, 5, 7);
    }
  } else {
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = Math.floor(r.range(0, size)) + 0.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(size, y);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  hulls[finish] = tex;
  return tex;
}

/** A soft white radial falloff, shared by every glow sprite. */
export function glowTexture() {
  if (glow) return glow;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  glow = new THREE.CanvasTexture(canvas);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

// A cloud is a few overlapping soft blobs: [x, y, radius, alpha], in a 0–1 square.
const CLOUD_BLOBS = [[0.5, 0.5, 0.42, 0.5], [0.36, 0.42, 0.26, 0.45], [0.64, 0.56, 0.28, 0.4], [0.46, 0.66, 0.22, 0.35], [0.6, 0.34, 0.2, 0.35]];

/** A lumpy, soft white cloud with fully clear edges, shared by every cloud sprite. */
export function cloudTexture() {
  if (cloud) return cloud;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (const [x, y, r, a] of CLOUD_BLOBS) {
    const g = ctx.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  cloud = new THREE.CanvasTexture(canvas);
  cloud.colorSpace = THREE.SRGBColorSpace;
  return cloud;
}
