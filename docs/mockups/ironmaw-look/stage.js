// The page the pictures are taken in: the whole game (src/main.js), and `ironmaws`, which stands one of the redesigns in a
// sector the game is flying, in that sector's light, beside today's bosses as the game flies them.
import '../../../src/main.js';
import * as THREE from 'three';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { drawn } from './build.js';
import { createAttack } from './throwfilm.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** Plain pale steel, one rust for its patches of colour, a warm amber in its engines and orange in its furnace. */
const PAINTS = {
  body: c(0xbac2c8), patch: c(0xa4adb7), dark: c(0x5b636d), metal: c(0xa9afb6), accent: c(0xa6522a), glass: c(0x0a1118), soot: c(0x0c0d10),
  fire: c(0xff8a2c), lamp: c(0xffe2a8), vein: c(0xff6a14, 1.05), flesh: c(0x888888), mark: c(0xa6522a), bar: c(0x888888), heat: c(0x3a4048),
};
const UNIT = 10, still = createMoves([]), made = new Map();
const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion() };
const scene = () => starwake.gfx.scene;
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);
const faced = (yaw = 0, pitch = 0, roll = 0) => S.turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')));

function geometry(name, open) {
  const key = `${name}:${open}`;
  if (!made.has(key)) { const d = drawn(name, open); made.set(key, { geo: bake(d.geo, PAINTS, UNIT), engines: d.engines, triangles: d.triangles }); }
  return made.get(key);
}

/** Version `name` at `pos`, turned `yaw`, its bow `open`. Returns its triangles. */
function put(name, pos = [0, 0, 0], yaw = 0, open = 0, key = name) {
  S.ships[key]?.removeFromParent();
  const { geo, engines, triangles } = geometry(name, open), group = new THREE.Group(), material = hullMaterial({ fill: 0.46, rim: 0x39475a, window: 1 });
  material.userData.u.uFire.value = 1.15;
  material.userData.u.uLamp.value = 0.6;
  material.userData.u.uWindow.value = open > 0.02 ? Math.min(1, 0.25 + open) : 0; // the furnace shows only inside an open bow
  const hull = new THREE.Mesh(geo, material);
  hull.frustumCulled = false;
  const flame = flameMesh(flamesOf(engines), 0xffb060, 150 / UNIT, 30 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.45);
  group.add(hull, flame);
  if (open > 0.02) { // the furnace's light on the bow's own plates
    const glow = new THREE.PointLight(0xff6a18, 90 * open, 110, 1);
    glow.position.set(0, 0, name === 'v2' ? -75 : -85);
    group.add(glow);
  }
  group.position.copy(at(pos));
  group.quaternion.copy(faced(yaw));
  S.ships[key] = group;
  scene().add(group);
  return triangles;
}

const clear = () => { for (const g of Object.values(S.ships)) g.removeFromParent(); S.ships = {}; S.cast = []; };
/** The sector's rocks and hulks out of the picture, and a cool fill from the far side of the star. */
function stand({ bearing }) {
  const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  S.origin.set(0, 0, 0);
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos), is = Math.atan2(sun.x, -sun.z);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - is);
  S.fill?.removeFromParent();
  S.fill = new THREE.Group();
  for (const [from, colour, power] of [[bearing - 1.9, 0x9fb4d8, 1.0], [bearing + 0.5, 0xfff0dd, 0.7]]) {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.copy(at([Math.sin(from) * 1000, 450, -Math.cos(from) * 1000]));
    S.fill.add(light, light.target);
  }
  scene().add(S.fill);
}
/** Today's boss `role` as the game flies it, held at `pos`, turned `yaw`. */
function today(role, pos, yaw = 0) { starwake.sim.boss = null; (S.cast ??= []).push({ ship: starwake.sim.spawnBoss(at(pos), role), pos, yaw }); }
/** Your ship at `pos` looking at `look`; then `n` frames flown, nobody but the cast in the sector, all held where they stand. */
function you(pos, look, n = 3) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos), held = new Set((S.cast ?? []).map((s) => s.ship));
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) if (!held.has(e) && !held.has(e.mount?.host)) e.alive = false;
    for (const s of S.cast ?? []) { s.ship.flight.position.copy(at(s.pos)); s.ship.flight.quaternion.copy(faced(s.yaw)); s.ship.flight.velocity.set(0, 0, 0); s.ship.stun = 999; }
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}
/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high, `w` by `h`. */
function snap({ eye, look, fov = 45, w = 1200, h = 800 }) {
  const { gfx, view } = starwake, { camera, renderer } = gfx, was = [camera.fov, camera.aspect, camera.far], size = renderer.getSize(new THREE.Vector2());
  renderer.setSize(w, h, false);
  camera.position.copy(at(eye));
  camera.up.set(0, 1, 0);
  camera.lookAt(at(look));
  camera.fov = fov;
  camera.aspect = w / h;
  camera.far = Math.max(was[2], 12000);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  view.redraw();
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  [camera.fov, camera.aspect, camera.far] = was;
  camera.updateProjectionMatrix();
  renderer.setSize(size.x, size.y, false);
  return url;
}

/** The chosen ship at the stage's middle, ready to act: `attack(t)` stands it at second `t` of the film. */
function ready() {
  clear();
  const group = new THREE.Group(), material = hullMaterial({ fill: 0.46, rim: 0x39475a, window: 0 }), hulls = new Map();
  material.userData.u.uLamp.value = 0.6;
  const ship = (open) => { if (!hulls.has(open)) hulls.set(open, bake(drawn('v2', open, { saws: false, arms: false }).geo, PAINTS, UNIT)); return hulls.get(open); };
  const made = createAttack({ group, ship, paint: (g) => bake(g, PAINTS, UNIT), material });
  const flame = flameMesh(flamesOf(drawn('v2', 0, { saws: false, arms: false }).engines), 0xffb060, 150 / UNIT, 30 / UNIT, still);
  flame.scale.setScalar(UNIT);
  flame.userData.set(0.45);
  group.add(flame);
  group.position.copy(at([0, 0, 0]));
  group.quaternion.copy(faced(0));
  S.ships.film = group;
  scene().add(group);
  S.attack = made;
}
const attack = (t) => S.attack.set(t);

window.ironmaws = { put, clear, stand, today, you, snap, ready, attack };
// The Prism's mockup stands its ships on this same stage.
export { PAINTS, UNIT, S, at, faced, scene, still };
