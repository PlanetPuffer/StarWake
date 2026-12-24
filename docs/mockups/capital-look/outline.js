// The ships as plain black outlines: `outline(name, view)` a picture.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { MERIDIAN, BASTION } from '../../../src/gen/capitalplan.js';
import { PLACES } from './ships.js';
import { UNIT } from './shapes.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
scene.background = new THREE.Color(0xffffff);
document.body.append(r.domElement);
const made = {};
const VIEWS = { side: [1, 0.0, 0], front: [0, 0, -1], top: [0.0001, 1, 0], quarter: [0.75, 0.32, -0.72] };
function solids(plan) {
  const g = new THREE.Group();
  for (const s of plan.solids) {
    const geo = s.type === 'box' ? new THREE.BoxGeometry(...s.half.map((v) => 2 * v)) : s.type === 'cylinder' ? new THREE.CylinderGeometry(s.radius, s.radius, 2 * s.half, 48).rotateX(Math.PI / 2) : new THREE.ExtrudeGeometry(Object.assign(new THREE.Shape().absarc(0, 0, s.outer, 0, Math.PI * 2), { holes: [new THREE.Path().absarc(0, 0, s.inner, 0, Math.PI * 2)] }), { depth: 2 * s.half, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -s.half);
    if (s.turn) geo.applyQuaternion(s.turn);
    g.add(new THREE.Mesh(geo.translate(...s.center), black));
  }
  return g;
}
const get = (n) => (made[n] ??= n === 'meridian' ? solids(MERIDIAN) : n === 'bastion' ? solids(BASTION) : (() => { const k = createKit(); PLACES[n].draw(k); const m = new THREE.Mesh(k.finish({ shade: false }), black); m.scale.setScalar(UNIT); m.userData.tris = k.size(); return m; })());
window.outline = (n, view, w = 700, h = 340) => {
  r.setPixelRatio(1); r.setSize(w, h);
  scene.clear(); const m = get(n); scene.add(m);
  const d = new THREE.Vector3(...VIEWS[view]).normalize(), c = new THREE.PerspectiveCamera(20, w / h, 10, 9000);
  c.position.copy(d).multiplyScalar(2300).add(new THREE.Vector3(0, 20, 0)); c.lookAt(0, 20, 0);
  if (view === 'top') { c.up.set(1, 0, 0); c.lookAt(0, 0, 0); }
  r.render(scene, c);
  return { url: r.domElement.toDataURL('image/png'), tris: m.userData.tris };
};
window.ready = true;
