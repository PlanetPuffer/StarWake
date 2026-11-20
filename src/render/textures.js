// Small textures drawn at runtime on a canvas (no image files).
import * as THREE from 'three';

let glow = null;
let cloud = null;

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
