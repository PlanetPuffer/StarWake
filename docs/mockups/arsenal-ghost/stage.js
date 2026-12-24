// The page the pictures are taken in: the whole game (src/main.js), and `window.warships`, which stands the Arsenal or the
// Ghost of this mockup in the sector it is flying, in that sector's light, with your own ship, real missiles and real blasts.
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { createWreckFire } from '../../../src/render/wreckfire.js';
import { ENEMY_MISSILE } from '../../../src/sim/world.js';
import { arsenalA, arsenalB } from './arsenal.js';
import { ghostA, ghostB } from './ghost.js';
import { hash } from './fittings.js';
import { BANKS, BARE, WOUNDS, bake, depthOnly, warshipMaterial } from './paint.js';
import { createTrail } from './trail.js';
import { FILMS } from './film.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** The Arsenal's: a navy's grey-green gone dull, ochre on its door edges, bone-white warheads. The Ghost's: slate, no colour at all. */
const PAINTS = {
  arsenal: { body: c(0x69756e), accent: c(0x96702f), patch: c(0x4b5852), dark: c(0x2b3230), metal: c(0x6f7678), glass: c(0x0a1118), soot: c(0x0b0b0c), fire: c(0xffa35c), lamp: c(0xff9a3a), flesh: c(0xd9d4c6), vein: c(0xffd9a4) },
  ghost: { body: c(0x4a535f), accent: c(0x717d8c), patch: c(0x3a424d), dark: c(0x232930), metal: c(0x6b7580), glass: c(0x0a1118), soot: c(0x08090b), fire: c(0xe0936a), lamp: c(0xffa060), flesh: c(0xb9bdc4), vein: c(0x8f97cc) },
};
const SHIPS = {
  'arsenal-a': { paint: 'arsenal', draw: arsenalA, fill: 0.16, window: 0.9, flame: 0xffa35c }, 'arsenal-b': { paint: 'arsenal', draw: arsenalB, fill: 0.16, window: 0.9, flame: 0xffa35c },
  'ghost-a': { paint: 'ghost', draw: ghostA, fill: 0.36, window: 0.5, flame: 0xe0936a, veiled: true }, 'ghost-b': { paint: 'ghost', draw: ghostB, fill: 0.36, window: 0.5, flame: 0xe0936a, veiled: true },
};
export const UNIT = 8;
const still = createMoves([]);

/** Warship `name` as a group in the world's units, forward -z: `userData` holds its dials (`u`), its flames, where its banks and ports are. */
function build(name) {
  const spec = SHIPS[name], group = new THREE.Group(), material = warshipMaterial(spec), k = createKit(), made = spec.draw(k);
  const geometry = bake(k.finish(), PAINTS[spec.paint], UNIT, made.tags), hull = new THREE.Mesh(geometry, material);
  hull.frustumCulled = false;
  if (spec.veiled) { const depth = new THREE.Mesh(geometry, depthOnly(material.userData.u)); depth.frustumCulled = false; depth.renderOrder = 0.5; depth.visible = false; group.add(depth); group.userData.depth = depth; }
  group.add(hull);
  const flame = flameMesh(flamesOf(k.engines.map((e) => [...e.slice(0, 5), -1])), spec.flame, 120 / UNIT, 24 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.55);
  flame.renderOrder = 2;
  group.add(flame);
  Object.assign(group.userData, { u: material.userData.u, hull, flame, made, triangles: geometry.attributes.position.count / 3 });
  const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
  group.userData.size = box.getSize(new THREE.Vector3()).toArray().map(Math.round);
  return group;
}

// --- The stage -------------------------------------------------------------------------------------------------------

const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), extras: [], time: 0, fire: null, trail: null };
const scene = () => starwake.gfx.scene;
/** A point of the stage's own frame in the world, and one of the world's in the stage. */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);

/** The stage stood so the star lies `bearing` radians round from its -z toward +x; `origin` where its middle is. */
function stand({ bearing = 2.4, origin = [0, 0, 0] } = {}) {
  S.origin.set(...origin);
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos).sub(S.origin), is = Math.atan2(sun.x, -sun.z);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - is);
  return { height: Math.atan2(sun.y, Math.hypot(sun.x, sun.z)) };
}

/** The sector's rocks and hulks out of the picture, or back in it: they lie anywhere, and across anything. */
function rocks(on) { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = on; }

/** Put warship `name` at `pos`, turned by `rot` ([x, y, z] radians), in the stage's frame. */
function put(name, pos = [0, 0, 0], rot = [0, 0, 0], key = name) {
  const g = (S.ships[key] ??= build(name));
  g.position.copy(at(pos));
  g.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')));
  if (g.parent !== scene()) scene().add(g);
  g.updateMatrixWorld(true);
  return { triangles: g.userData.triangles, size: g.userData.size };
}
const away = (key) => S.ships[key]?.removeFromParent();
const clear = () => { for (const k of Object.keys(S.ships)) away(k); for (const e of S.extras) e.removeFromParent(); S.extras.length = 0; S.trail?.object.removeFromParent(); S.trail = null; S.wave?.object.removeFromParent(); S.wave = null; noMissiles(); burn([]); };
const ship = (key) => S.ships[key].userData;

/** Bank `i` of ship `key`: `[open, gone, how hot its light, the share of it fired]`. */
const setBank = (key, i, v) => ship(key).u.uBank.value[i].set(...v);
const hurt = (key, wounds) => { for (let i = 0; i < WOUNDS; i++) ship(key).u.uWound.value[i].set(...(wounds[i] ?? [0, 0, 0, 0])); };
/** The Ghost's veil: how far aft it has come (z), 0 or 1, how near you are; and what stays bare. */
function setVeil(key, [z, on, near], bare = []) { const { u, flame, hull, depth } = ship(key); u.uVeil.value.set(z, on, near, 0); hull.material.transparent = depth.visible = on > 0; hull.material.needsUpdate = true; hull.renderOrder = on > 0 ? 1 : 0; for (let i = 0; i < BARE; i++) u.uBare.value[i].set(...(bare[i] ?? [0, 0, 0, 0])); flame.visible = !(on > 0 && z > 90); }
/** A kit point of ship `key` in the world. */
const onShip = (key, p) => new THREE.Vector3(...p).multiplyScalar(UNIT).applyMatrix4(S.ships[key].matrixWorld);
const alongShip = (key, n) => new THREE.Vector3(...n).applyQuaternion(S.ships[key].quaternion);

/** Your ship at `pos` looking at `look` and nobody else in the sector, for `n` frames; `each(i)` before every one. */
function you(pos, look, n = 3, dt = 1 / 60, { fly = false, each = null } = {}) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos);
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) e.alive = false;
    each?.(i, dt);
    if (!fly || i === 0) { f.position.copy(p); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0))); aim.reset(f.quaternion); }
    starwake.advance(dt);
    tick(dt);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}
/** What the mockup adds, `dt` on. */
function tick(dt) {
  S.time += dt;
  for (const k of Object.keys(S.ships)) ship(k).u.uTime.value = S.time;
  S.trail?.update(S.time);
  layMissiles();
}

/** Bank `i` of ship `key` looses missiles `list` (which of its cells), each up out of its cell and then at you: real ones, by the game's own rules. */
function launch(key, i, count, { speed = ENEMY_MISSILE.speed, life = 8, spread = 0.25, turnRate = ENEMY_MISSILE.turnRate, seed = 1 } = {}) {
  const { sim } = starwake, b = ship(key).made.banks[i], rnd = (n) => { const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x) - 0.5; };
  const n = alongShip(key, b.n), long = alongShip(key, [0, 0, -1]), up = new THREE.Vector3().crossVectors(n, long);
  const cols = Math.ceil(count / 2);
  for (let j = 0; j < count; j++) {
    const a = ((Math.floor(j / 2) + 0.5) / cols - 0.5) * b.size[0] * UNIT * 0.86, v = (j % 2 ? 0.25 : -0.25) * b.size[1] * UNIT;
    const pos = onShip(key, b.at).addScaledVector(long, a).addScaledVector(up, v);
    const vel = n.clone().addScaledVector(long, rnd(j) * spread * 2 + 0.2).addScaledVector(up, rnd(j + 40) * spread * 2).normalize().multiplyScalar(speed);
    sim.ordnance.spawn({ kind: 'missile', pos, vel, damage: 0, life, turnRate: turnRate * (0.8 + 0.5 * (rnd(j + 9) + 0.5)), speed, target: sim.player, targetId: sim.player.id, owner: 'enemy', source: -1, side: null });
  }
}
/** Every missile flying lays its line: one draw for them all, where the game's own puffs would be hundreds of sprites. */
const LINES = 36, lineOf = new Map();
function layMissiles() {
  if (!S.wave) { S.wave = createTrail({ lines: LINES, most: 90, life: 2.6, wide: 1.6, hot: 0xffc890, cool: 0x6f625c, step: 4 }); lineOf.clear(); S.next = 0; }
  if (S.wave.object.parent !== scene()) scene().add(S.wave.object);
  const points = Array(LINES).fill(null);
  starwake.sim.ordnance.forEachActive((o) => { if (o.kind !== 'missile') return; if (!lineOf.has(o)) lineOf.set(o, S.next++ % LINES); points[lineOf.get(o)] = new THREE.Vector3().copy(o.pos); });
  S.wave.lay(points, S.time);
  S.wave.update(S.time);
}
const missiles = () => { let n = 0; starwake.sim.ordnance.forEachActive((o) => { if (o.kind === 'missile') n++; }); return n; };
const noMissiles = () => starwake.sim.ordnance.forEachActive((o) => starwake.sim.ordnance.kill(o));
/**
 * Ship `key` flown along `points` (stage) from `t0` to `t1` of the way in `seconds`, leaning into its turns, its engines
 * laying their trails; `each(t)` before every step. Your ship is held at `me` looking at `look(t)` or at the ship.
 */
function fly(key, points, seconds, { t0 = 0, t1 = 1, me, look = null, dt = 1 / 30, each = null } = {}) {
  const g = S.ships[key], curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = Math.round(seconds / dt), m = new THREE.Matrix4(), O = new THREE.Vector3();
  let lean = 0;
  if (!S.trail) { S.trail = createTrail({ lines: ship(key).made.trail.length, most: 260, life: 7, wide: 2.2, step: 5 }); scene().add(S.trail.object); }
  for (let i = 1; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n, p = curve.getPointAt(t), a = curve.getTangentAt(Math.max(0, t - 0.01)), b = curve.getTangentAt(Math.min(1, t + 0.01)), turn = a.x * b.z - a.z * b.x;
    lean += (Math.max(-0.5, Math.min(0.5, turn * 9)) - lean) * (i === 1 ? 1 : Math.min(1, dt * 1.6));
    g.quaternion.setFromRotationMatrix(m.lookAt(O, curve.getTangentAt(t), new THREE.Vector3(0, 1, 0))).premultiply(S.turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lean));
    g.position.copy(at(p.toArray()));
    g.updateMatrixWorld(true);
    S.trail.lay(ship(key).made.trail.map((q) => onShip(key, q)), S.time + dt);
    each?.(t, i);
    you(me, look ? look(t) : p.toArray(), 1, dt);
  }
}
/** Ship `key`'s flank guns fire at `target` (stage) from port `i`: one shell a muzzle, `ahead` units already flown. */
function volley(key, i, target, { ahead = 0, spread = 0.03, seed = 1, speed = 200, heavy = true } = {}) {
  const to = at(target);
  for (const [j, m] of ship(key).made.ports[i].muzzles.entries()) {
    const from = onShip(key, m), way = to.clone().sub(from).normalize().add(new THREE.Vector3(hash(j, seed) - 0.5, hash(j, seed + 1) - 0.5, hash(j, seed + 2) - 0.5).multiplyScalar(spread * 2)).normalize();
    from.addScaledVector(way, ahead);
    if (heavy) { line(from, from.clone().addScaledVector(way, 13), 1.1, 0xff5a2c, 0.8); line(from.clone().addScaledVector(way, 3), from.clone().addScaledVector(way, 12), 0.5, 0xffd9b0, 1.2); } else bolt(from, way, speed);
  }
}
/** A bolt of the enemy's from world point `from` along `way`. */
const bolt = (from, way, speed = 260) => starwake.sim.projectiles.spawn({ pos: from, vel: way.clone().multiplyScalar(speed), damage: 0, life: 4, owner: 'enemy', kind: 'bolt' });

/**
 * Flames and smoke on the ships of `list`: `{ key, wind (stage), k (times a wreck's size), tongues: [[x, y, z, long, out]],
 * trails: [[x, y, z, long]] }`, places in the ship's own frame in kit units, `out` the way a tongue stands.
 */
function burn(list) {
  if (!S.fire || S.fire.scene !== scene()) { if (!list.length) return; S.fire = { scene: scene(), ...createWreckFire(scene(), 160, new THREE.Vector3(...starwake.sim.plan.star.pos)) }; }
  S.fire.sync(list.map(({ key, wind, k = 2, tongues = [], trails = [] }) => {
    const g = S.ships[key], local = (p) => new THREE.Vector3(p[0], p[1], p[2]).multiplyScalar(UNIT / k);
    return {
      mesh: { position: g.position, quaternion: g.quaternion, scale: new THREE.Vector3(k, k, k) }, wind: new THREE.Vector3(...wind).applyQuaternion(S.turn).normalize(), age: 9,
      tongues: tongues.map((t, i) => ({ at: local(t), out: new THREE.Vector3(...(t[4] ?? [0, 1, 0])).normalize(), long: t[3] / k, seed: (i * 0.37) % 1 })),
      trails: trails.map((t, i) => ({ at: local(t), long: t[3] / k, seed: (i * 0.61 + 0.2) % 1 })),
    };
  }), S.time, 'high');
}
/** A blast on ship `key` at kit point `p`, `size` times a ship's; `n` torn plates thrown off along `out` (kit). */
function boom(key, p, size, { plates = 0, out = [1, 0.6, 0], seed = 1 } = {}) {
  const { effects } = starwake.view, c0 = onShip(key, p), way = alongShip(key, out).normalize(), rnd = (n) => hash(n, seed) - 0.5;
  effects.explosion(c0, size);
  for (let i = 0; i < plates; i++) {
    const q = c0.clone().add(new THREE.Vector3(rnd(i), rnd(i + 20), rnd(i + 40)).multiplyScalar(26));
    effects.panel(q, way.clone().multiplyScalar(25 + 50 * (rnd(i + 60) + 0.5)).add(new THREE.Vector3(rnd(i + 80), rnd(i + 100), rnd(i + 120)).multiplyScalar(70)), 0x4b5852, 3 + 6 * (rnd(i + 140) + 0.5));
  }
}

/** A straight glowing line from `a` to `b` (world points), `wide` across, `color` burning at `k`. */
function line(A, B, wide, color, k = 2) {
  const g = new THREE.CylinderGeometry(wide / 2, wide / 2, A.distanceTo(B), 10, 1, true).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  m.position.copy(A).lerp(B, 0.5);
  m.lookAt(B);
  scene().add(m);
  S.extras.push(m);
  return m;
}

/** The lines drawn so far, gone: a shot in flight is drawn anew every frame. */
const unline = () => { for (const e of S.extras) { e.removeFromParent(); e.geometry.dispose(); e.material.dispose(); } S.extras.length = 0; };

/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high: a JPEG. */
function snap({ eye, look, fov = 45, quality = 0.92, up = [0, 1, 0], world = false }) {
  const { gfx, view } = starwake, { camera } = gfx, was = camera.fov;
  camera.position.copy(world ? new THREE.Vector3(...eye) : at(eye));
  camera.up.set(...up);
  camera.lookAt(world ? new THREE.Vector3(...look) : at(look));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  view.redraw();
  const url = gfx.renderer.domElement.toDataURL('image/jpeg', quality);
  camera.fov = was;
  camera.updateProjectionMatrix();
  return url;
}
/** The picture as you see it, from the chase camera. */
const seen = (quality = 0.92) => { starwake.view.redraw(); return starwake.gfx.renderer.domElement.toDataURL('image/jpeg', quality); };

window.warships = { FILMS, unline, S, THREE, UNIT, BANKS, stand, put, away, clear, rocks, ship, setBank, hurt, setVeil, onShip, alongShip, you, tick, launch, missiles, noMissiles, fly, volley, bolt, burn, boom, line, snap, seen, build, at, createTrail, names: Object.keys(SHIPS) };
