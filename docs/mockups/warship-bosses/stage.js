// The page the pictures are taken in: the whole game (src/main.js), and `window.warships`, which stands a warship of this
// mockup, its guns, bays and armour each a piece of its own, in the sector the game is flying, in that sector's light.
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { createWreckFire } from '../../../src/render/wreckfire.js';
import { WOUNDS, bake, hullMaterial } from './paint.js';
import { carrierBay, carrierHull } from './carrier.js';
import { cheek, dreadnoughtHull, greatGun, slab } from './dreadnought.js';
import { filmFrame, filmLength } from './film.js';
import { flakGun, twinGun } from './parts.js';
import { CARRIER, DREADNOUGHT } from './plan.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** One steel for each ship, whoever flies it; the stripe and the engines are its holder's. */
const HOLDER = {
  compact: { accent: c(0x2f6db5), fire: c(0x9fd8ff), lamp: c(0xffe6a0) },
  hegemony: { accent: c(0x94683a), fire: c(0xffb050), lamp: c(0xffe6a0) },
  rogue: { accent: c(0x9c7a28), fire: c(0xffc860), lamp: c(0xffe6a0) },
};
const STEEL = {
  carrier: { body: c(0x7f8a94), patch: c(0x5d6670), dark: c(0x2c3138), metal: c(0x949aa0), glass: c(0x0a1118), soot: c(0x07080a), flesh: c(0x888888), vein: c(0xffd9a0) },
  dreadnought: { body: c(0x7d7b77), patch: c(0x585857), dark: c(0x2a2b2e), metal: c(0x8c8a86), glass: c(0x0a0d10), soot: c(0x07080a), flesh: c(0x888888), vein: c(0xffc880) },
};
const UNIT = 10, still = createMoves([]), made = new Map();

/** Kit drawing `draw` as a geometry in `paints` (kept by `key`), and the engines it drew. */
function geometry(key, paints, draw) {
  if (!made.has(key)) { const k = createKit(); draw(k); made.set(key, { geo: bake(k.finish(), paints, UNIT), engines: k.engines.map((e) => [...e.slice(0, 5), -1]) }); }
  return made.get(key);
}

/** A warship as a group in the world's units, forward -z: `userData` its hull's dials, its parts by name, its flames, its triangles. */
function build(name, { form = 3, side = 'rogue', fore = true, bridge = 'shut', bare = false } = {}) {
  const group = new THREE.Group(), paints = { ...STEEL[name], ...HOLDER[side] }, parts = {}, id = `${name}${form}${side}`;
  const add = (key, draw, material) => { const { geo, engines } = geometry(`${id}${key}`, paints, draw), m = new THREE.Mesh(geo, material); m.frustumCulled = false; return { m, engines }; };
  const material = hullMaterial({ fill: name === 'carrier' ? 0.13 : 0.17 }), small = hullMaterial({ fill: name === 'carrier' ? 0.13 : 0.17 });
  const { m: hull, engines } = add(`hull${fore}${bridge}${bare}`, (k) => (name === 'carrier' ? carrierHull(k, { form, fore, bridge }) : dreadnoughtHull(k, { form, bare })), material);
  group.add(hull);
  let triangles = hull.geometry.attributes.position.count / 3;
  const part = (key, kind, draw, pos, yaw = 0) => { const { m } = add(kind, draw, small); m.position.set(...pos); m.rotation.y = yaw; group.add(m); parts[key] = m; triangles += m.geometry.attributes.position.count / 3; };
  if (name === 'carrier') {
    const has = CARRIER.forms[form];
    CARRIER.guns.slice(0, has.guns).forEach((p, i) => { if (fore || p[2] > -90) part(`gun${i}`, 'gun', (k) => twinGun(k, 1.05), p, Math.sign(-p[0]) * 0.5); });
    CARRIER.bays.slice(0, has.bays).forEach((p, i) => { for (const [kind, o] of [['bay', {}], ['bayopen', { open: true }], ['baydead', { dead: true }]]) { part(`${kind}${i}`, kind, (k) => carrierBay(k, o), p, -Math.sign(p[0]) * Math.PI / 2); parts[`${kind}${i}`].visible = kind === 'bay'; } });
    CARRIER.flak.forEach((p, i) => { part(`flak${i}`, 'flak', (k) => flakGun(k, 0.62), p, Math.sign(-p[0]) * 1.1); if (p[1] < 0) parts[`flak${i}`].rotation.z = Math.PI; });
  } else {
    DREADNOUGHT.turrets.forEach((p, i) => { part(`turret${i}`, 'turret', (k) => twinGun(k, 0.86, { accent: 'patch' }), p, [Math.PI, 0, 0, Math.PI][i]); if (p[1] < 0) parts[`turret${i}`].rotation.z = Math.PI; });
    for (const s of [1, -1]) {
      for (const i of DREADNOUGHT.forms[form].guns) { const [x, y, z] = DREADNOUGHT.guns[i]; part(`gun${s}${i}`, 'gun', (k) => greatGun(k), [s * x, y, z], -s * Math.PI / 2); }
      DREADNOUGHT.slabs.forEach(([x, y, z], i) => part(`slab${s}${i}`, `slab${s}`, (k) => slab(k, s, DREADNOUGHT.slabLong), [s * x, y, z]));
      const [x, y, z] = DREADNOUGHT.cheeks[0];
      part(`cheek${s}`, `cheek${s}`, (k) => cheek(k, s), [s * x, y, z]);
      if (bare) parts[`cheek${s}`].visible = false;
    }
  }
  const flame = flameMesh(flamesOf(engines), HOLDER[side].fire.getHex(), 150 / UNIT, 34 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.5);
  group.add(flame);
  group.userData = { u: material.userData.u, us: small.userData.u, hull, parts, flame, triangles, material };
  return group;
}

// --- The stage -------------------------------------------------------------------------------------------------------

const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), extras: [] };
const scene = () => starwake.gfx.scene;
/** A point of the stage's own frame in the world. */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);

/** The stage stood so the star lies `bearing` radians round from its -z toward +x; `origin` where its middle is. */
function stand({ bearing = 2.4, origin = [0, 0, 0] } = {}) {
  S.origin.set(...origin);
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos).sub(S.origin), is = Math.atan2(sun.x, -sun.z);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - is);
}

/** The sector's rocks and hulks out of the picture, or back in it. */
function rocks(on) { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = on; }

/** Put warship `name` at `pos`, turned by `rot` ([x, y, z] radians), in the stage's frame, as `opts` (build). Returns its triangles. */
function put(name, pos = [0, 0, 0], rot = [0, 0, 0], opts = {}, key = name) {
  away(key);
  const g = (S.ships[key] = build(name, opts));
  g.position.copy(at(pos));
  g.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')));
  scene().add(g);
  return g.userData.triangles;
}
const away = (key) => { S.ships[key]?.removeFromParent(); delete S.ships[key]; };
const drop = () => { for (const e of S.extras) e.removeFromParent(); S.extras.length = 0; };
const clear = () => { for (const k of Object.keys(S.ships)) away(k); drop(); };
/** Loose piece `kind` of a warship (its geometry by name) at `pos`, turned `rot`. */
function piece(key, part, pos, rot) {
  const from = S.ships[key].userData.parts[part], m = new THREE.Mesh(from.geometry, from.material);
  m.position.copy(at(pos)); m.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')));
  m.frustumCulled = false; scene().add(m); S.extras.push(m);
  return m;
}
const hide = (key, ...parts) => { for (const p of parts) if (S.ships[key].userData.parts[p]) S.ships[key].userData.parts[p].visible = false; }; // one gone with the fore deck is not there to hide
const show = (key, ...parts) => { for (const p of parts) S.ships[key].userData.parts[p].visible = true; };

/** A side's capital at `pos`, turned `yaw`: the game's. */
function capital(design, pos, yaw = 0) {
  const { sim } = starwake, side = { meridian: 'compact', bastion: 'hegemony', hiveark: 'bloom' }[design];
  return Boolean(sim.warpCapital(at(pos), S.turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)), design, { side, arrived: true }));
}

const faced = (yaw = 0, pitch = 0, roll = 0) => S.turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')));
/** One of the game's raiders held at `pos`, turned `rot` ([yaw, pitch, roll]), flown by `side` (the rogues). */
function cast(role, pos, rot = [0], side = 'rogue') {
  const ship = starwake.sim.spawnEnemy(role, at(pos), faced(...rot), undefined, { fenced: true, side });
  if (ship) (S.cast ??= []).push({ ship, pos, rot });
  return Boolean(ship);
}
/** Move cast member `i` to `pos`, turned `rot`; or take it away with no `pos`. */
function move(i, pos, rot) { const s = S.cast[i]; if (!pos) { s.pos = [0, -9000, 0]; return; } s.pos = pos; if (rot) s.rot = rot; }
/** Today's boss `role` as the game flies it, held at `pos`, turned `yaw`. */
function today(role, pos, yaw = 0) {
  const ship = starwake.sim.spawnBoss(at(pos), role);
  (S.cast ??= []).push({ ship, pos, rot: [yaw] });
}
/** Your ship at `pos` looking at `look`; then `n` frames flown, nobody but the cast in the sector, all held where they stand. */
function you(pos, look, n = 3, dt = 1 / 60) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos), held = new Set((S.cast ?? []).map((s) => s.ship));
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) if (!held.has(e) && !held.has(e.host)) e.alive = false;
    for (const s of S.cast ?? []) { s.ship.flight.position.copy(at(s.pos)); s.ship.flight.quaternion.copy(faced(...s.rot)); s.ship.flight.velocity.set(0, 0, 0); }
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(dt);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}
/** The picture as you see it from your seat at `me`, aiming at `look`: the camera behind and over your ship. */
function seat({ me, look, back = 17, up = 5.5, fov = 62, roll = 0 }) {
  const m = new THREE.Vector3(...me), d = new THREE.Vector3(...look).sub(m).normalize(), e = m.clone().addScaledVector(d, -back);
  return snap({ eye: [e.x, e.y + up, e.z], look: m.addScaledVector(d, 300).toArray(), fov, roll });
}

/** A straight glowing line from `a` to `b` (stage frame), `wide` across, `color` burning at `k`. */
function line(a, b, wide, color, k = 2) {
  const A = at(a), B = at(b), g = new THREE.CylinderGeometry(wide / 2, wide / 2, A.distanceTo(B), 10, 1, true).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  m.position.copy(A).lerp(B, 0.5);
  m.lookAt(B);
  scene().add(m);
  S.extras.push(m);
  return m;
}
const beam = (a, b, wide, glow, core = 0xffffff) => { line(a, b, wide * 2.4, glow, 0.07); line(a, b, wide, glow, 0.3); line(a, b, wide * 0.35, core, 0.7); };
/** A gun's bolt from `a` toward `b`, `t` of the way, `long` behind it. */
function bolt(a, b, t, { long = 26, wide = 1.6, color = 0xffa040, core = 0xffb868 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), p = A.lerp(B, t), q = p.clone().addScaledVector(d, -long);
  line(q.toArray(), p.toArray(), wide * 2, color, 0.1); line(q.toArray(), p.toArray(), wide * 0.7, core, 0.6);
}

/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high: a JPEG. */
function snap({ eye, look, fov = 45, roll = 0, quality = 0.92, type = 'image/jpeg' }) {
  const { gfx, view } = starwake, { camera } = gfx, was = camera.fov;
  camera.position.copy(at(eye));
  camera.up.set(0, 1, 0);
  camera.lookAt(at(look));
  camera.rotateZ(roll);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  view.redraw();
  const url = gfx.renderer.domElement.toDataURL(type, quality);
  camera.fov = was;
  camera.updateProjectionMatrix();
  return url;
}

/** Hurt ship `key`: `wounds` [x, y, z, r] in its own frame. */
const hurt = (key, wounds) => { const u = S.ships[key].userData.u; for (let i = 0; i < WOUNDS; i++) u.uWound.value[i].set(...(wounds[i] ?? [0, 0, 0, 0])); };
/** Flames and smoke: `[{ key, wind, k, tongues: [[x, y, z, long]], trails: [[x, y, z, long]] }]`, each in its ship's own frame. */
function burn(list, time = 3) {
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos), q = S.turn;
  if (!S.fire || S.fire.scene !== scene()) S.fire = { scene: scene(), ...createWreckFire(scene(), 160, sun) };
  S.fire.sync(list.map(({ key, wind, k = 2, tongues = [], trails = [] }) => {
    const g = S.ships[key], local = (p) => new THREE.Vector3(p[0], p[1], p[2]).divideScalar(k);
    return {
      mesh: { position: g.position, quaternion: g.quaternion, scale: new THREE.Vector3(k, k, k) }, wind: new THREE.Vector3(...wind).applyQuaternion(q).normalize(), age: 9,
      tongues: tongues.map((t, i) => ({ at: local(t), out: new THREE.Vector3(t[4] ?? 0, t[5] ?? 1, t[6] ?? 0).normalize(), long: t[3] / k, seed: (i * 0.37) % 1 })),
      trails: trails.map((t, i) => ({ at: local(t), long: t[3] / k, seed: (i * 0.61 + 0.2) % 1 })),
    };
  }), time, 'high');
}
/** A blast at `pos` (stage), `size` times a ship's. */
const boom = (pos, size) => starwake.view.effects.explosion(at(pos), size);
/** Dials of ship `key`'s paint, hull and parts both: `{ uFire: 2, uKeep: [z0, z1] ... }`. */
function dial(key, dials, only = null) {
  for (const u of only === 'hull' ? [S.ships[key].userData.u] : [S.ships[key].userData.u, S.ships[key].userData.us]) for (const [n, v] of Object.entries(dials)) {
    if (n === 'uKeep' && u !== S.ships[key].userData.u) continue;
    if (Array.isArray(v)) u[n].value.fromArray([...v, 0, 0]); else u[n].value = v;
  }
}
const flame = (key, k) => { const f = S.ships[key].userData.flame; f.userData.set(k); f.visible = k > 0; };
/** Turn part `part` of ship `key` to `yaw`. */
const aimPart = (key, part, yaw) => { S.ships[key].userData.parts[part].rotation.y = yaw; };
/** A plain block of `size` at `pos`: a stand-in, for size alone. */
function block(size, pos, yaw = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.9 }));
  m.position.copy(at(pos)); m.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)); scene().add(m); S.extras.push(m);
}

window.warships = { S, THREE, CARRIER, DREADNOUGHT, stand, rocks, put, away, drop, clear, piece, hide, show, capital, you, line, beam, bolt, snap, hurt, burn, boom, dial, flame, aimPart, block, cast, move, today, seat, at, scene, filmFrame, filmLength };
