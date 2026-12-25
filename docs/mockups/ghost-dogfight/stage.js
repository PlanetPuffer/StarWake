// The page the Ghost's pictures are taken in: the whole game (src/main.js) and `window.ghost`, which stands the fighter
// Ghost (ghost.js) in the sector it is flying, piece by piece so what moves on it can move, with your own ship beside it.
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { createTags } from '../arsenal-ghost/fittings.js';
import { BARE, WOUNDS, bake, depthOnly, warshipMaterial } from '../arsenal-ghost/paint.js';
import { createTrail } from '../arsenal-ghost/trail.js';
import { BANK, UNIT, lookA, lookB } from './ghost.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** Slate, no colour at all; the Ghost's paints of docs/mockups/arsenal-ghost. */
const PAINT = { body: c(0x606b78), accent: c(0x8f9aa8), patch: c(0x4e5864), dark: c(0x232930), metal: c(0x6b7580), glass: c(0x0a1118), soot: c(0x08090b), fire: c(0xe0936a), lamp: c(0xffa060), flesh: c(0xb9bdc4), vein: c(0x8f97cc) };
const LOOKS = { A: lookA, B: lookB }, FLAME = 0xe0936a, still = createMoves([]), REST = { pitch: 0, yaw: 0, roll: 0, boost: 0, brake: 0 };
const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), extras: [], time: 0, trail: null };
const scene = () => starwake.gfx.scene;
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);

/** Look `name` as a group in the world's units: `userData.pose(state)` stands its pieces, `u` its dials. */
function build(name) {
  const look = LOOKS[name](), group = new THREE.Group(), material = warshipMaterial({ fill: 0.6, window: 0.5 }), depth = depthOnly(material.userData.u), pieces = {}, veils = [];
  let triangles = 0;
  for (const p of look.pieces) {
    const k = createKit(), tags = createTags();
    p.draw(k, tags);
    const geometry = bake(k.finish(), PAINT, UNIT, tags), joint = new THREE.Group(), body = new THREE.Group(), on = p.on ? pieces[p.on] : null, base = on ? on.at : [0, 0, 0];
    const uv = geometry.attributes.uv; for (let i = 0; i < uv.array.length; i++) uv.array[i] *= 0.62; // plates of a fighter's size, not a warship's
    joint.position.set(...p.at.map((v, i) => (v - base[i]) * UNIT));
    joint.rotation.order = 'YXZ';
    body.position.set(...p.at.map((v) => -v * UNIT));
    (on ? on.joint : group).add(joint);
    joint.add(body);
    const hull = new THREE.Mesh(geometry, material), under = new THREE.Mesh(geometry, depth);
    hull.frustumCulled = under.frustumCulled = false; under.renderOrder = 0.5; under.visible = false;
    body.add(under, hull);
    veils.push([hull, under]);
    pieces[p.name] = { at: p.at, joint, body, pose: p.pose };
    if (k.engines.length) {
      const flame = flameMesh(flamesOf(k.engines.map((e) => [...e.slice(0, 5), -1])), FLAME, 46 / UNIT, 11 / UNIT, still);
      flame.scale.setScalar(UNIT); flame.renderOrder = 2; flame.userData.set(0.55);
      body.add(flame);
      pieces[p.name].flame = flame;
    }
    triangles += geometry.attributes.position.count / 3;
  }
  const pose = (state = REST) => {
    for (const q of Object.values(pieces)) { if (q.pose) q.joint.rotation.set(...q.pose({ ...REST, ...state })); q.flame?.userData.set(0.5 + 0.75 * (state.boost ?? 0) - 0.4 * (state.brake ?? 0)); }
    group.updateMatrixWorld(true);
  };
  Object.assign(group.userData, { u: material.userData.u, material, veils, pieces, look, pose, triangles });
  for (const w of material.userData.u.uWound.value) w.set(0, 0, 0, 0);
  pose();
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  group.userData.size = size.toArray().map(Math.round);
  return group;
}

function stand({ bearing = 2.4 } = {}) {
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos);
  S.origin.set(0, 0, 0);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - Math.atan2(sun.x, -sun.z));
}
/** The sector's rocks and hulks out of the picture. */
function rocks(on) { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = on; }
const quat = (rot) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'));
/** Look `name` at `pos`, turned by `rot` ([x, y, z] radians, or a quaternion's four), its pieces standing as `state` says. */
function put(name, pos = [0, 0, 0], rot = [0, 0, 0], state = REST, key = name) {
  const g = (S.ships[key] ??= build(name));
  g.position.copy(at(pos));
  g.quaternion.copy(S.turn).multiply(rot.length === 4 ? new THREE.Quaternion(...rot) : quat(rot));
  if (g.parent !== scene()) scene().add(g);
  g.userData.pose(state);
  return { triangles: g.userData.triangles, size: g.userData.size };
}
const ship = (key) => S.ships[key].userData;
const setBank = (key, i, v) => ship(key).u.uBank.value[i].set(...v);
const hurt = (key, wounds) => { for (let i = 0; i < WOUNDS; i++) ship(key).u.uWound.value[i].set(...(wounds[i] ?? [0, 0, 0, 0])); };
/** Its veil: how far aft it has come (z), 0 or 1, how near you are. */
function setVeil(key, [z, on, near]) {
  const { u, veils, pieces, material } = ship(key);
  u.uVeil.value.set(z, on, near, 0);
  material.transparent = on > 0; material.needsUpdate = true;
  for (const [hull, under] of veils) { under.visible = on > 0; hull.renderOrder = on > 0 ? 1 : 0; }
  for (const p of Object.values(pieces)) if (p.flame) p.flame.visible = !(on > 0 && z > 35);
  for (let i = 0; i < BARE; i++) u.uBare.value[i].set(0, 0, 0, 0);
}
/** Its three lines, laid from its engines' mouths as they stand: half as bright as the first film's, gone in four seconds. */
function layTrail(key) {
  const { look, pieces } = ship(key);
  if (!S.trail) S.trail = createTrail({ lines: 3, most: 260, life: 4, wide: 2.4, step: 4, hot: 0xffb88a, cool: 0x7d4430 });
  S.trail.material.uniforms.uGlow.value = 0.62;
  if (S.trail.object.parent !== scene()) scene().add(S.trail.object);
  S.trail.lay(look.trail.map(([piece, p]) => pieces[piece].body.localToWorld(new THREE.Vector3(...p).multiplyScalar(UNIT))), S.time);
}
const clear = () => { for (const g of Object.values(S.ships)) g.removeFromParent(); S.ships = {}; unline(); S.trail?.object.removeFromParent(); S.trail = null; starwake.sim.ordnance.forEachActive((o) => starwake.sim.ordnance.kill(o)); };

/** Your ship at `pos` turned as `q` (four numbers) or looking at `look`, for `n` frames; nobody else in the sector unless `keep`. */
function you(pos, look, n = 3, dt = 1 / 60, { q = null, vel = null, keep = false, controls = null } = {}) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos);
  for (let i = 0; i < n; i++) {
    if (!keep) for (const e of sim.enemies) e.alive = false;
    f.position.copy(p);
    if (q) f.quaternion.copy(S.turn).multiply(new THREE.Quaternion(...q)); else f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    f.velocity.set(...(vel ?? [0, 0, 0])).applyQuaternion(S.turn);
    Object.assign(f, controls);
    aim.reset(f.quaternion);
    starwake.advance(dt);
    S.time += dt;
    for (const k of Object.keys(S.ships)) ship(k).u.uTime.value = S.time;
    S.trail?.update(S.time);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}
/** A shot from `a` to `b` (stage), `wide` across, burning `color`. */
function line(a, b, wide, color, k = 2) {
  const A = at(a), B = at(b), g = new THREE.CylinderGeometry(wide / 2, wide / 2, A.distanceTo(B), 10, 1, true).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  m.position.copy(A).lerp(B, 0.5); m.lookAt(B); m.frustumCulled = false;
  scene().add(m); S.extras.push(m);
}
/** A soft round glow at `p` (stage), `r` across: a shell, a muzzle, a mine's lamp. */
let dot = null;
function glow(p, r, color, k = 1.5) {
  if (!dot) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dot = new THREE.CanvasTexture(cv); }
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  m.position.copy(at(p)); m.scale.setScalar(r); scene().add(m); S.extras.push(m);
}
function unline() { for (const e of S.extras) { e.removeFromParent(); if (!e.isSprite) e.geometry.dispose(); e.material.dispose(); } S.extras.length = 0; }
const boom = (p, size) => starwake.view.effects.explosion(at(p), size);
const spark = (p) => starwake.view.effects.hullHit(at(p));
/** A point of ship `key`'s piece (kit units) in the stage. */
const onShip = (key, piece, p) => ship(key).pieces[piece].body.localToWorld(new THREE.Vector3(...p).multiplyScalar(UNIT)).sub(S.origin).applyQuaternion(S.turn.clone().invert()).toArray();

/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high: a JPEG. */
function snap({ eye, look, fov = 45, quality = 0.92, up = [0, 1, 0], words = null, size = 36 }) {
  const { gfx, view } = starwake, { camera } = gfx, was = camera.fov;
  camera.position.copy(at(eye)); camera.up.set(...up).applyQuaternion(S.turn); camera.lookAt(at(look)); camera.fov = fov;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  view.redraw();
  let from = gfx.renderer.domElement;
  if (words) { // written under the picture, large enough for a phone
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = from.width; cv.height = from.height;
    x.drawImage(from, 0, 0); x.fillStyle = 'rgba(4,6,10,0.72)'; x.fillRect(0, cv.height - 2 * size, cv.width, 2 * size);
    x.fillStyle = '#eef2f6'; x.font = `600 ${size}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(words, cv.width / 2, cv.height - size + 1);
    from = cv;
  }
  const url = from.toDataURL('image/jpeg', quality);
  camera.fov = was; camera.updateProjectionMatrix();
  return url;
}
window.ghost = { S, THREE, BANK, UNIT, at, stand, rocks, put, ship, setBank, hurt, setVeil, layTrail, clear, you, line, glow, unline, boom, spark, onShip, snap };
