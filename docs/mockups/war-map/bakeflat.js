// The simple map's ships: the game's own models as flat shapes in two tones (their outline, and the faces the light
// strikes), small fittings smoothed away. Bundled and run by bake.mjs: `node docs/mockups/war-map/bake.mjs bakeflat.js`.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { createCapitalView } from '../../../src/render/capitalview.js';
import { createWarship } from '../../../src/render/warship.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { CARRIERS } from '../../../src/gen/warships/carrier.js';

const YOURS = ['#4f86d6', '#a9ccff'], THEIRS = ['#b87a62', '#f3c1a9'], ME = ['#9db4cc', '#ffffff'];
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `object` from `from` with no perspective, `w` pixels across (twice what the map shows), in the two `tones`; `soft` pixels of its outline's detail and `calm` of its shading's smoothed away; the light from `sun`. */
function flat(object, from, [dark, light], { w = 320, soft = 7, calm = 14, sun = [0, 1, 0.35], cut = 0.42, up = [0, 1, 0] } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1e5), lamp = new THREE.DirectionalLight(0xffffff, Math.PI);
  object.traverse((o) => { if (o.material && (o.material.transparent || o.material.blending === THREE.AdditiveBlending || o.isSprite || o.isPoints || o.isLine)) o.visible = false; });
  scene.overrideMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  lamp.position.set(...sun);
  scene.add(object, lamp);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object, true), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length();
  cam.up.set(...up);
  cam.position.copy(c).addScaledVector(new THREE.Vector3(...from).normalize(), r * 2);
  cam.lookAt(c); cam.far = r * 5; cam.left = cam.bottom = -r * 0.55; cam.right = cam.top = r * 0.55;
  cam.updateProjectionMatrix();
  const n = 1400, k = document.createElement('canvas'), q = k.getContext('2d', { willReadFrequently: true });
  renderer.setSize(n, n, false);
  renderer.render(scene, cam);
  k.width = k.height = n;
  const blurred = (px) => { q.clearRect(0, 0, n, n); q.filter = `blur(${px}px)`; q.drawImage(renderer.domElement, 0, 0); return q.getImageData(0, 0, n, n); };
  const lit = blurred(calm).data, im = blurred(soft), d = im.data, D = rgb(dark), L = rgb(light), step = (x, at, wide) => Math.min(1, Math.max(0, (x - at) / wide + 0.5));
  let [x0, y0, x1, y1] = [n, n, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    const a = step(d[i + 3] / 255, 0.45, 0.16), t = step(lit[i] / 255, cut, 0.06);
    for (let j = 0; j < 3; j++) d[i + j] = D[j] + (L[j] - D[j]) * t;
    d[i + 3] = 255 * a;
    if (a > 0) { const x = (i / 4) % n, y = Math.floor(i / 4 / n); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  q.filter = 'none';
  q.putImageData(im, 0, 0);
  const out = document.createElement('canvas'), W = x1 - x0 + 1, H = y1 - y0 + 1;
  out.width = Math.min(w, W); out.height = Math.round((H * out.width) / W);
  const o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  o.drawImage(k, x0, y0, W, H, 0, 0, out.width, out.height);
  return out.toDataURL('image/webp', 0.95);
}

const capital = (design) => { const v = createCapitalView({ design, broken: [] }); v.frame(0.016, 760, 420); return v.model; };
const boss = (design) => { const v = createWarship(design); v.pose?.(); return v.object; };
const fighter = (worn) => buildShipMesh(planShip(createRng(3), 'wayfarer', null, null), wornPalette(createRng(3), worn));

export async function bakeAll() {
  const right = [1, 0.2, 0.1], left = [-1, 0.2, 0.1], // which way its bow points
    above = { up: [0, 0, -1], sun: [-0.7, 0.9, -0.3], soft: 7, calm: 16, w: 88 };
  return {
    'flat-meridian': flat(capital('meridian'), right, YOURS, { w: 220 }),
    'flat-bastion': flat(capital('bastion'), left, THEIRS, { w: 220 }),
    'flat-dreadnought': flat(boss(DREADNOUGHTS[2]), left, THEIRS),
    'flat-carrier': flat(boss(CARRIERS[2]), left, THEIRS),
    'flat-you': flat(fighter('compact'), [0, 1, 0], ME, above),
    'flat-wing': flat(fighter('compact'), [0, 1, 0], YOURS, above),
  };
}
window.bakeAll = bakeAll;
