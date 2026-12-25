// The three as plain black outlines beside today's Ironmaw, the Dreadnought's length and the Arsenal's, one scale.
import * as THREE from 'three';
import { drawn } from './build.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { BOSS_DRAW } from '../../../src/gen/shipkit/bosses.js';
import { dreadnoughtHull } from '../warship-bosses/dreadnought.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
scene.background = new THREE.Color(0xffffff);
const VIEWS = { side: [1, 0, 0], front: [0, 0, -1], top: [0.0001, 1, 0], quarter: [0.75, 0.32, -0.72] };
function mesh(name, open) {
  if (name.startsWith('v')) return new THREE.Mesh(drawn(name, open, { shade: false }).geo, black);
  const k = createKit();
  if (name === 'today') BOSS_DRAW.ironmaw(k); else dreadnoughtHull(k);
  const m = new THREE.Mesh(k.finish({ shade: false }), black);
  if (name === 'today') m.scale.setScalar(0.1);
  return m;
}
window.outline = (name, open, view, w, h, span) => {
  r.setPixelRatio(1); r.setSize(w, h);
  scene.clear(); scene.add(mesh(name, open));
  const d = new THREE.Vector3(...VIEWS[view]).normalize(), c = new THREE.OrthographicCamera((-span * w) / h / 2, (span * w) / h / 2, span / 2, -span / 2, 1, 900);
  c.position.copy(d).multiplyScalar(300);
  if (view === 'top') c.up.set(1, 0, 0);
  c.lookAt(0, 0, 0);
  r.render(scene, c);
  return r.domElement.toDataURL('image/png');
};
