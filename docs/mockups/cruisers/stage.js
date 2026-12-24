// The page the pictures are taken in: the whole game (src/main.js), and `window.cruisers`, which stands a cruiser of this
// mockup in the sector it is flying, in that sector's light, with its real capitals and ships round it.
import '../../../src/main.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { createWreckFire } from '../../../src/render/wreckfire.js';
import { bake, bakeLoose, cruiserMaterial, WOUNDS } from './paint.js';
import { bombardA, bombardB, vigilA, vigilB } from './navy.js';
import { trawlerA, trawlerB } from './bloom.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const PAINTS = {
  compact: { body: c(0xd9d3c2), accent: c(0x2b68b0), patch: c(0xaaa595), dark: c(0x343a44), metal: c(0x8b929b), glass: c(0x0a1118), soot: c(0x07080a), fire: c(0x9fd8ff), lamp: c(0x58c8ff), flesh: c(0x888888), vein: c(0xffd9a0) },
  hegemony: { body: c(0x646b74), accent: c(0xa8763a), patch: c(0x4b5058), dark: c(0x26292e), metal: c(0x80868d), glass: c(0x0b0d10), soot: c(0x07080a), fire: c(0xff8a2c), lamp: c(0xffa21e), flesh: c(0x888888), vein: c(0xffc070) },
};
const SHIPS = {
  'vigil-a': { side: 'compact', draw: vigilA, fill: 0.1 }, 'vigil-b': { side: 'compact', draw: vigilB, fill: 0.1 },
  'bombard-a': { side: 'hegemony', draw: bombardA, fill: 0.24 }, 'bombard-b': { side: 'hegemony', draw: bombardB, fill: 0.24 },
  'trawler-a': { side: 'bloom', loose: trawlerA, fill: 0.22, engines: [[16, 0, 164, 13, 13], [-16, 0, 164, 13, 13]] },
  'trawler-b': { side: 'bloom', loose: trawlerB, fill: 0.22, engines: [[-50, 2, 158, 14, 14], [52, 0, 146, 12, 12]] },
};
const UNIT = 10, still = createMoves([]);

/** Cruiser `name` as a group in the world's units, forward -z: `userData` holds its material's dials, its flames and its geometry. */
function build(name) {
  const spec = SHIPS[name], group = new THREE.Group(), material = cruiserMaterial({ fill: spec.fill, window: spec.side === 'bloom' ? 1.25 : 0.95 });
  let geometry, engines, unit = 1;
  if (spec.draw) {
    const k = createKit();
    spec.draw(k);
    geometry = bake(k.finish(), PAINTS[spec.side], UNIT);
    engines = k.engines.map((e) => [...e.slice(0, 5), -1]);
    unit = UNIT;
  } else {
    const by = spec.loose();
    geometry = mergeGeometries([bakeLoose(by.old), bakeLoose(by.grown, { finish: [0.5, 0.05, 0.2, 0.2] }), bakeLoose(by.lights, { glow: 3 })]);
    engines = spec.engines.map((e) => [...e, -1]);
  }
  const hull = new THREE.Mesh(geometry, material);
  hull.frustumCulled = false;
  group.add(hull);
  const flame = flameMesh(flamesOf(engines), { compact: 0x9fd8ff, hegemony: 0xffc860, bloom: 0x7fe0a8 }[spec.side], 150 / unit, 34 / unit, still);
  flame.scale.setScalar(unit);
  flame.userData.set(0.55);
  group.add(flame);
  group.userData = { u: material.userData.u, hull, flame, triangles: geometry.attributes.position.count / 3, material };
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
  return { height: Math.atan2(sun.y, Math.hypot(sun.x, sun.z)) };
}

/** The sector's rocks and hulks out of the picture, or back in it: they lie anywhere, and across anything. */
function rocks(on) { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = on; }

/** Put cruiser `name` at `pos`, turned by `rot` ([x, y, z] radians), in the stage's frame. */
function put(name, pos = [0, 0, 0], rot = [0, 0, 0], key = name) {
  const g = (S.ships[key] ??= build(name));
  g.position.copy(at(pos));
  g.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')));
  scene().add(g);
  g.visible = true;
  return g.userData.triangles;
}
const away = (key) => { const g = S.ships[key]; if (g) g.removeFromParent(); };
const clear = () => { for (const k of Object.keys(S.ships)) away(k); for (const e of S.extras) e.removeFromParent(); S.extras.length = 0; };

/** The side's own capital at `pos`, turned `yaw`: the game's, with everything on it. */
function capital(design, pos, yaw = 0) {
  const { sim } = starwake, side = { meridian: 'compact', bastion: 'hegemony', hiveark: 'bloom' }[design];
  const q = S.turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  return Boolean(sim.warpCapital(at(pos), q, design, { side, arrived: true }));
}
function noCapitals() { const { sim } = starwake; for (const cap of sim.capitals) cap.alive = false; sim.capitals.length = 0; }

/** Your ship at `pos` looking at `look`; then `n` frames flown, nobody else in the sector. */
function you(pos, look, n = 3, dt = 1 / 60) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos);
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) e.alive = false;
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(dt);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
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
const beam = (a, b, wide, glow, core = 0xffffff) => { line(a, b, wide * 3, glow, 0.22); line(a, b, wide, glow, 0.9); line(a, b, wide * 0.4, core, 2); };

/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high: a JPEG. */
function snap({ eye, look, fov = 45, quality = 0.92, type = 'image/jpeg' }) {
  const { gfx, view } = starwake, { camera } = gfx, was = camera.fov;
  camera.position.copy(at(eye));
  camera.up.set(0, 1, 0);
  camera.lookAt(at(look));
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

window.cruisers = { S, THREE, stand, put, away, clear, rocks, capital, noCapitals, you, beam, line, snap, hurt, build, at, createWreckFire, names: Object.keys(SHIPS) };
