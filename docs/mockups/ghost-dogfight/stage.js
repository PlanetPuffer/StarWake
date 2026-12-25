// The page the Ghost's pictures are taken in: the whole game (src/main.js) and `window.ghost`, which stands the fighter
// Ghost (ghost.js) in the sector it is flying, piece by piece so what moves on it can move, with your own ship beside it.
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { createTags } from '../arsenal-ghost/fittings.js';
import { BARE, bake, depthOnly, warshipMaterial } from '../arsenal-ghost/paint.js';
import { createTrail } from '../arsenal-ghost/trail.js';
import { BANK, UNIT, ghostShip } from './ghost.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** Slate, no colour at all; the Ghost's paints of docs/mockups/arsenal-ghost. */
const PAINT = { body: c(0x606b78), accent: c(0x8f9aa8), patch: c(0x4e5864), dark: c(0x232930), metal: c(0x6b7580), glass: c(0x0a1118), soot: c(0x08090b), fire: c(0xe0936a), lamp: c(0xffa060), flesh: c(0xb9bdc4), vein: c(0x8f97cc) };
const LOOKS = { ghost: [ghostShip, UNIT, 0.46] }, FLAME = 0xe0936a, still = createMoves([]), REST = { pitch: 0, yaw: 0, roll: 0, boost: 0, brake: 0 };
const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), extras: [], time: 0, trail: null };
const scene = () => starwake.gfx.scene;
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);

/** Look `name` as a group in the world's units: `userData.pose(state)` stands its pieces, `u` its dials. */
function build(name) {
  const [draw, UNIT, plates] = LOOKS[name], look = draw(), group = new THREE.Group(), material = warshipMaterial({ fill: 0.6, window: 0.5 }), depth = depthOnly(material.userData.u), pieces = {}, veils = [];
  let triangles = 0;
  for (const p of look.pieces) {
    const k = createKit(), tags = createTags();
    p.draw(k, tags);
    const geometry = bake(k.finish(), PAINT, UNIT, tags), joint = new THREE.Group(), body = new THREE.Group(), on = p.on ? pieces[p.on] : null, base = on ? on.at : [0, 0, 0];
    const uv = geometry.attributes.uv; for (let i = 0; i < uv.array.length; i++) uv.array[i] *= plates; // plates of a fighter's size, not a warship's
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
  Object.assign(group.userData, { unit: UNIT, u: material.userData.u, material, veils, pieces, look, pose, triangles });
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
/** The sector's rocks and hulks, and a comet if one is passing, out of the picture. */
function rocks(on) { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = on; const comet = scene().getObjectByName('comet'); if (comet && !on) comet.removeFromParent(); }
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
/** Its veil: how far aft it has come (z), 0 or 1, how near you are, and how much of the last of it is put out (1: nothing is left to see). */
function setVeil(key, [z, on, near, out = 0]) {
  const { u, veils, pieces, material } = ship(key);
  u.uVeil.value.set(z, on, near, out);
  S.ships[key].visible = out < 1;
  material.transparent = on > 0; material.needsUpdate = true;
  for (const [hull, under] of veils) { under.visible = on > 0; hull.renderOrder = on > 0 ? 1 : 0; }
  for (const p of Object.values(pieces)) if (p.flame) p.flame.visible = !(on > 0 && z > 35);
  for (let i = 0; i < BARE; i++) u.uBare.value[i].set(0, 0, 0, 0);
}
/** Its three lines while it can be seen, short and dim, `lit` or gone out; and in the dark `wisp`, one faint breath of its middle engine as it kicks. */
function layTrail(key, lit = true, wisp = false) {
  const { look, pieces, unit } = ship(key), mouth = ([piece, p]) => pieces[piece].body.localToWorld(new THREE.Vector3(...p).multiplyScalar(unit));
  if (!S.trail) {
    S.trail = createTrail({ lines: 3, most: 90, life: 1.3, wide: 1.3, step: 4, hot: 0xffb88a, cool: 0x6b3a28 }); S.trail.material.uniforms.uGlow.value = 0.34;
    S.wisp = createTrail({ lines: 1, most: 40, life: 0.9, wide: 1.5, step: 2, hot: 0x9aa6bc, cool: 0x5b6474 }); S.wisp.material.uniforms.uGlow.value = 0.42;
  }
  for (const t of [S.trail, S.wisp]) if (t.object.parent !== scene()) scene().add(t.object);
  S.trail.lay(look.trail.map((m) => (lit ? mouth(m) : null)), S.time);
  S.wisp.lay([wisp ? mouth(look.trail[1]) : null], S.time);
}
/**
 * The stars bend a little round it as it goes by in the dark. The sky's own shader does it, moving where it looks up its
 * stars inside one small round patch: no pass over the screen, and nothing solid is touched. `at` stage, null: none.
 */
let sky = null;
function bendStars(p, eye, size = 34, much = 0.35) {
  if (!sky) {
    scene().traverse((o) => { if (o.material?.uniforms?.uNebula) sky = o.material; });
    sky.uniforms.uBend = { value: new THREE.Vector4() };
    sky.fragmentShader = sky.fragmentShader.replace('void main() {\n  vec3 dir = normalize(vDir);', `uniform vec4 uBend; // which way it is, and the sine of how wide
      void main() { vec3 dir = normalize(vDir);
        if (uBend.w > 0.0) { vec3 off = dir - uBend.xyz; float r = length(off) / uBend.w; if (r < 1.0) dir = normalize(dir - off * ${much.toFixed(2)} * (1.0 - r * r) * (1.0 - r * r)); }`);
    sky.needsUpdate = true;
  }
  if (!p) { sky.uniforms.uBend.value.w = 0; return; }
  const d = at(p).sub(at(eye)), far = d.length();
  sky.uniforms.uBend.value.set(...d.divideScalar(far).toArray(), Math.min(0.5, size / far));
}
const clear = () => { for (const g of Object.values(S.ships)) g.removeFromParent(); S.ships = {}; unline(); S.trail?.object.removeFromParent(); S.wisp?.object.removeFromParent(); S.trail = S.wisp = null; if (sky) sky.uniforms.uBend.value.w = 0; sky = null; starwake.sim.ordnance.forEachActive((o) => starwake.sim.ordnance.kill(o)); };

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
    S.trail?.update(S.time); S.wisp?.update(S.time);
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
/** A mine at `p` (stage): a small dark ball with studs, its lamp red. */
let ball = null;
function mine(p, lamp = 1) {
  ball ??= [new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: 0x39414c, roughness: 0.6, metalness: 0.5, flatShading: true })];
  const m = new THREE.Mesh(...ball); m.position.copy(at(p)); m.rotation.set(p[0], p[1], 0); m.userData.kept = true; scene().add(m); S.extras.push(m);
  glow(p, 1.5, 0xff4030, 0.25 + 0.75 * lamp); S.extras.at(-1).material.depthTest = false;
}
function unline() { for (const e of S.extras) { e.removeFromParent(); if (e.userData.kept) continue; if (!e.isSprite) e.geometry.dispose(); e.material.dispose(); } S.extras.length = 0; }
const spark = (p) => starwake.view.effects.hullHit(at(p));
/** A point of ship `key`'s piece (kit units) in the stage. */
const onShip = (key, piece, p) => ship(key).pieces[piece].body.localToWorld(new THREE.Vector3(...p).multiplyScalar(ship(key).unit)).sub(S.origin).applyQuaternion(S.turn.clone().invert()).toArray();

/** What the game itself shows a pilot, plainly: the crosshair, the boss's hull, an arrow at the edge while it can be seen but is out of view, a torpedo's warning. */
function instruments(x, cv, camera, { aim, it, seen, hull, torps }) {
  const W = cv.width, H = cv.height - 72, on = (p) => { const v = at(p).applyMatrix4(camera.matrixWorldInverse), front = v.z < 0; v.applyMatrix4(camera.projectionMatrix); return { x: (v.x * (front ? 1 : -1) + 1) / 2 * W, y: (1 - v.y * (front ? 1 : -1)) / 2 * cv.height, front }; };
  const c0 = on(aim); x.lineWidth = 2; x.strokeStyle = 'rgba(150,235,220,0.8)';
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.beginPath(); x.moveTo(c0.x + 7 * dx, c0.y + 7 * dy); x.lineTo(c0.x + 15 * dx, c0.y + 15 * dy); x.stroke(); }
  x.fillStyle = 'rgba(160,175,190,0.25)'; x.fillRect(W / 2 - 170, 30, 340, 6); x.fillStyle = 'rgba(225,232,240,0.85)'; x.fillRect(W / 2 - 170, 30, 340 * hull, 6);
  x.font = '600 17px system-ui, sans-serif'; x.fillText('GHOST', W / 2, 17);
  if (seen) { const s = on(it); if (!s.front || s.x < 20 || s.x > W - 20 || s.y < 50 || s.y > H - 10) { const a = Math.atan2(s.y - H / 2, s.x - W / 2), r = Math.min((W / 2 - 60) / Math.abs(Math.cos(a)), (H / 2 - 60) / Math.abs(Math.sin(a))); x.save(); x.translate(W / 2 + r * Math.cos(a), H / 2 + r * Math.sin(a)); x.rotate(a + Math.PI / 2); x.fillStyle = Math.sin(S.time * 14) > -0.3 ? '#ff6a4c' : 'rgba(255,106,76,0.35)'; x.beginPath(); x.moveTo(0, -15); x.lineTo(12, 12); x.lineTo(0, 5); x.lineTo(-12, 12); x.fill(); x.restore(); } }
  for (const p of torps) { const s = on(p); if (!s.front) continue; x.strokeStyle = '#ff6a4c'; x.beginPath(); x.moveTo(s.x, s.y - 12); x.lineTo(s.x + 12, s.y); x.lineTo(s.x, s.y + 12); x.lineTo(s.x - 12, s.y); x.closePath(); x.stroke(); }
  if (torps.length && Math.sin(S.time * 12) > -0.4) { x.fillStyle = '#ff6a4c'; x.font = '700 22px system-ui, sans-serif'; x.fillText(torps.length > 1 ? `MISSILE ×${torps.length}` : 'MISSILE', W / 2, 66); }
}
/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high: a JPEG. */
function snap({ eye, look, fov = 45, quality = 0.92, up = [0, 1, 0], words = null, size = 36, seat = null }) {
  const { gfx, view } = starwake, { camera } = gfx, was = camera.fov;
  camera.position.copy(at(eye)); camera.up.set(...up).applyQuaternion(S.turn); camera.lookAt(at(look)); camera.fov = fov;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  view.redraw();
  let from = gfx.renderer.domElement;
  if (words || seat) { // written under the picture, large enough for a phone
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = from.width; cv.height = from.height;
    x.drawImage(from, 0, 0); x.textAlign = 'center'; x.textBaseline = 'middle';
    if (seat) instruments(x, cv, camera, seat);
    if (words) { x.fillStyle = 'rgba(4,6,10,0.72)'; x.fillRect(0, cv.height - 2 * size, cv.width, 2 * size); x.fillStyle = '#eef2f6'; x.font = `600 ${size}px system-ui, sans-serif`; x.fillText(words, cv.width / 2, cv.height - size + 1); }
    from = cv;
  }
  const url = from.toDataURL('image/jpeg', quality);
  camera.fov = was; camera.updateProjectionMatrix();
  return url;
}
window.ghost = { S, THREE, BANK, UNIT, at, stand, rocks, put, ship, setBank, setVeil, layTrail, bendStars, clear, you, line, glow, mine, unline, spark, onShip, snap };
