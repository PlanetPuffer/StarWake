// The page the pictures are taken in: the whole game (src/main.js), and `fortlooks`, which stands one of the three
// redrawn Ringforts in a sector the game is flying, in that sector's light, beside today's ships as the game flies them.
// Each is a few pieces drawn once with the ship kit and moved as a whole (a ring, a segment, a gun house, its barrels).
import '../../../src/main.js';
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { createMoves } from '../../../src/gen/shipkit/motion.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { GUN, house, barrels, flak, mortar } from './guns.js';
import { frame } from './parts.js';
import * as A from './star.js';
import * as B from './siege.js';
import * as C from './gyro.js';

export const UNIT = 10;
const still = createMoves([]);
const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const COMMON = { glass: c(0x0a1118), soot: c(0x0b0c0f), flesh: c(0x888888), mark: c(0x888888), bar: c(0x888888), heat: c(0x3a4048), fire: c(0xff9a3c), lamp: c(0xffdfa0), vein: c(0xffa040) };
/** A navy's greys, one marking each, warm windows and one fire: the first the stone of a fort, the second olive drab, the third blue steel. */
export const PAINTS = {
  star: { ...COMMON, body: c(0x87827a), patch: c(0x6c6862), dark: c(0x33322f), metal: c(0x625f59), accent: c(0xb8862c) },
  siege: { ...COMMON, body: c(0x7f847b), patch: c(0x646962), dark: c(0x2f3330), metal: c(0x5e625d), accent: c(0x74351d) },
  gyro: { ...COMMON, body: c(0x8b8e92), patch: c(0x6d7177), dark: c(0x2f3338), metal: c(0x62666b), accent: c(0xb8862c) },
};
// A piece inside or behind another stands a shade darker than it, to tell them apart.
for (const name of ['star', 'siege', 'gyro']) PAINTS[`${name}-hull`] = Object.fromEntries(Object.entries(PAINTS[name]).map(([slot, hue]) => [slot, ['body', 'patch', 'metal'].includes(slot) ? hue.clone().multiplyScalar(0.62) : hue]));
/** The world's size of each beside its drawing. */
export const SIZE = { star: 0.88, siege: 0.92, gyro: 0.86 };

const made = new Map();
export const keyed = (key, draw) => ({ key, draw });
const HOUSE = keyed('house', house), BARRELS = keyed('barrels', barrels), FLAK = keyed('flak', flak), MORTAR = keyed('mortar', mortar);
/** A piece drawn once: its geometry in `ship`'s paint and its engines. */
function piece(ship, { key, draw }) {
  const id = `${ship}:${key}`;
  if (!made.has(id)) {
    const k = createKit();
    draw(k);
    made.set(id, { geo: bake(k.finish(), PAINTS[ship], UNIT), engines: k.engines.map((e) => [...e.slice(0, 5), -1]), triangles: k.size() });
  }
  return made.get(id);
}
export function paintFor(window = 0.12) {
  const m = hullMaterial({ fill: 0.3, rim: 0x363a44, window });
  for (const w of m.userData.u.uWound.value) w.set(0, 0, 0, 0); // whole: no char anywhere
  m.userData.u.uFire.value = 1.15;
  m.userData.u.uLamp.value = 0.62;
  return m;
}
let count = 0;
export const mesh = (ship, draw, material) => { const p = piece(ship, draw), m = new THREE.Mesh(p.geo, material); count += p.triangles; m.frustumCulled = false; return m; };
/** The flames of a piece's engines, for its group. */
export function flames(ship, draw, long = 120) {
  const f = flameMesh(flamesOf(piece(ship, draw).engines), 0xffb46a, long / UNIT, 24 / UNIT, still);
  f.scale.setScalar(UNIT);
  f.userData.set(0.4);
  return f;
}
const v3 = (p) => new THREE.Vector3(...p);

/** A gun house at `seat` on `parent`, with `kind` of barrels: `lay(target)` turns it to a world place, as far as it goes (to straight up; not under its deck). */
function gunAt(ship, parent, seat, material, kind = BARRELS) {
  const stand = new THREE.Group(), yaw = new THREE.Group(), lift = new THREE.Group();
  stand.position.copy(v3(seat.p)).multiplyScalar(UNIT);
  stand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...frame(seat.n, seat.ahead).map(v3)));
  stand.scale.setScalar(seat.s);
  lift.position.set(0, GUN.y * UNIT, GUN.z * UNIT);
  lift.add(mesh(ship, kind, material));
  yaw.add(mesh(ship, HOUSE, material), lift);
  stand.add(yaw);
  parent.add(stand);
  const lay = (target) => {
    yaw.rotation.y = lift.rotation.x = 0;
    if (!target) return false;
    stand.updateWorldMatrix(true, false);
    const d = stand.worldToLocal(target.clone()).sub(new THREE.Vector3(0, GUN.y * UNIT, 0)).normalize(), low = d.y < -0.09;
    yaw.rotation.y = Math.atan2(-d.x, -d.z);
    lift.rotation.x = low ? 0.02 : Math.min(1.53, Math.asin(d.y));
    return !low;
  };
  /** Its muzzles' middle and the way they look, in the world. */
  const muzzle = (side = 0) => { lift.updateWorldMatrix(true, false); return [lift.localToWorld(new THREE.Vector3(side * GUN.x * UNIT, 0, -GUN.long * UNIT)), new THREE.Vector3(0, 0, -1).transformDirection(lift.matrixWorld)]; };
  return { lay, muzzle };
}

// ---------- the three ---------------------------------------------------------------------------------------------------

function star() {
  const group = new THREE.Group(), material = paintFor(1.1), keep = keyed('keep', A.keep), outer = new THREE.Group(), inner = new THREE.Group();
  group.add(mesh('star', keep, material), flames('star', keep, 60), outer, inner);
  outer.add(mesh('star', keyed('outer', A.outer), material));
  inner.add(mesh('star-hull', keyed('inner', A.inner), material));
  const guns = A.HOUSES.map((seat) => ({ battery: seat.battery, ...gunAt('star', outer, seat, material, [BARRELS, FLAK, MORTAR][seat.battery]) }));
  const small = A.INNER.map((seat) => gunAt('star', inner, seat, material, FLAK));
  /** `turn` [outer, inner], `aim` a world place its guns that can bear look at. */
  const set = ({ turn = [0, 0], aim }) => { outer.rotation.y = turn[0]; inner.rotation.y = turn[1]; group.updateMatrixWorld(true); for (const g of guns) g.bears = g.lay(aim); for (const g of small) g.lay(aim); };
  return { group, set, guns };
}

function siege() {
  const group = new THREE.Group(), material = paintFor(), hull = keyed('hull', B.hull), seg = keyed('segment', B.segment);
  group.add(mesh('siege-hull', hull, material), flames('siege-hull', hull, 150));
  const bow = B.HOUSES.map((seat) => gunAt('siege', group, seat, material));
  const segments = Array.from({ length: 6 }, (_, i) => {
    const g = new THREE.Group(), flame = flames('siege', seg, 60);
    g.add(mesh('siege', seg, material), flame);
    group.add(g);
    return { g, flame, home: i * 60 * (Math.PI / 180), guns: B.SEATS.map((seat, n) => gunAt('siege', g, seat, material, n ? FLAK : BARRELS)) };
  });
  /** `out`: null locked home, else for each segment where its middle stands ([x, y, z], the stage's) and the place it faces; `aim` for the hull's guns and the locked ones'. */
  const set = ({ out = null, aim }) => {
    group.updateMatrixWorld(true);
    segments.forEach((s, i) => {
      const o = out?.[i];
      s.g.position.set(0, 0, 0);
      s.g.rotation.set(0, 0, s.home);
      if (o) { // its middle put at `at`, its great gun's face turned to `to`, its curve lying round that place
        const face = v3(o.at), to = v3(o.to), z = face.clone().sub(to).normalize(), x = v3(o.along ?? [0, 1, 0]).cross(z).normalize(), y = z.clone().cross(x);
        s.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
        s.g.position.copy(face.divideScalar(SIZE.siege)).sub(new THREE.Vector3(0, B.RING * UNIT, 0).applyQuaternion(s.g.quaternion));
      }
      s.flame.visible = !!o;
      s.g.updateMatrixWorld(true);
      const target = o ? group.localToWorld(v3(o.to).divideScalar(SIZE.siege)) : aim;
      for (const g of s.guns) g.bears = g.lay(target);
    });
    for (const g of bow) g.bears = g.lay(aim);
  };
  return { group, set, segments };
}

function gyro() {
  const group = new THREE.Group(), material = paintFor(), yoke = keyed('yoke', C.yoke), keep = keyed('keep', C.keep), hot = [paintFor(), paintFor()];
  group.add(mesh('gyro-hull', yoke, material), flames('gyro-hull', yoke, 150));
  const outer = new THREE.Group(), inner = new THREE.Group(), core = new THREE.Group();
  outer.add(mesh('gyro', keyed('ring0', (k) => C.ring(k, 0)), hot[0]), inner);
  inner.add(mesh('gyro-hull', keyed('ring1', (k) => C.ring(k, 1)), hot[1]), core);
  core.add(mesh('gyro', keep, material), flames('gyro', keep, 30));
  group.add(outer);
  const guns = C.HOUSES.map((seat) => gunAt('gyro', group, seat, material)), roof = C.KEEPGUNS.map((seat) => gunAt('gyro', core, seat, material, FLAK));
  /** `tilt` [the outer ring about the beam, the inner about its axle in the outer]; `at` two world places: each ring laid so its plane runs through one, instead; `heat` how bright each ring's guns stand. */
  const set = ({ tilt = [0, 0], at, heat = [0.03, 0.03], aim }) => {
    const wants = at ? at.map((p) => p && group.worldToLocal(v3(p))) : [];
    outer.rotation.x = wants[0] ? Math.atan2(-wants[0].y, wants[0].z) + (wants[0].z < 0 ? Math.PI : 0) : tilt[0];
    outer.updateMatrixWorld(true);
    const w = at?.[1] && outer.worldToLocal(v3(at[1]));
    inner.rotation.z = w ? Math.atan2(w.y, w.x) - (w.x < 0 ? Math.PI : 0) : tilt[1];
    inner.updateMatrixWorld(true);
    const d = inner.worldToLocal(aim ? aim.clone() : group.localToWorld(new THREE.Vector3(0, 0, -900)));
    core.rotation.x = Math.atan2(d.y, -d.z);
    hot.forEach((m, i) => { m.userData.u.uWindow.value = heat[i]; });
    material.userData.u.uWindow.value = 0.5;
    group.updateMatrixWorld(true);
    for (const g of [...guns, ...roof]) g.bears = g.lay(aim);
  };
  return { group, set, rings: [outer, inner], guns };
}

// ---------- the stage ---------------------------------------------------------------------------------------------------

export const BUILD = { star, siege, gyro };
export const S = { ships: {}, origin: new THREE.Vector3(), turn: new THREE.Quaternion(), cast: [], fire: null };
export const scene = () => starwake.gfx.scene;
export const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn).add(S.origin);
export const back = (p) => p.clone().sub(S.origin).applyQuaternion(S.turn.clone().invert()).toArray();
export const faced = (yaw = 0, pitch = 0) => S.turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')));

/** The redrawn `name` at `pos`, turned `yaw` and `pitch`, doing `state` (its `aim` and `at` in the stage's places). Returns its triangles. */
function put(name, state = {}, pos = [0, 0, 0], yaw = 0, pitch = 0) {
  if (!S.ships[name]) { count = 0; S.ships[name] = BUILD[name](); S.ships[name].triangles = count; scene().add(S.ships[name].group); }
  const ship = S.ships[name];
  ship.group.position.copy(at(pos));
  ship.group.quaternion.copy(faced(yaw, pitch));
  ship.group.scale.setScalar(SIZE[name]);
  ship.group.updateMatrixWorld(true);
  ship.set({ ...state, aim: state.aim && at(state.aim), at: state.at?.map((p) => p && at(p).toArray()) });
  ship.group.updateMatrixWorld(true);
  return ship.triangles;
}
const clear = () => { for (const s of Object.values(S.ships)) s.group.removeFromParent(); S.ships = {}; S.cast = []; S.fire?.removeFromParent(); S.fire = null; };
/** The sector's rocks and hulks out of the picture, and a cool fill from the far side of the star. */
function stand({ bearing }) {
  const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  S.origin.set(0, 0, 0);
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos), is = Math.atan2(sun.x, -sun.z);
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - is);
  S.fill?.removeFromParent();
  S.fill = new THREE.Group();
  for (const [from, colour, power] of [[bearing - 1.9, 0x9fb4d8, 1.05], [bearing + 0.5, 0xfff0dd, 0.8]]) {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.copy(at([Math.sin(from) * 1000, 450, -Math.cos(from) * 1000]));
    S.fill.add(light, light.target);
  }
  const under = new THREE.DirectionalLight(0x6f7f9c, 0.45);
  under.position.copy(at([200, -900, -300]));
  S.fill.add(under, under.target);
  scene().add(S.fill);
}
/** Today's ship `role` as the game flies it, held at `pos`, turned `yaw`. */
function today(role, pos, yaw = 0) { starwake.sim.boss = null; S.cast.push({ ship: starwake.sim.spawnBoss(at(pos), role), pos, yaw }); }
/** Your ship at `pos` looking at `look`; then `n` frames flown, nobody but the cast in the sector, all held where they stand. */
function you(pos, look, n = 3) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(pos), held = new Set(S.cast.map((s) => s.ship));
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) if (!held.has(e) && !held.has(e.mount?.host)) e.alive = false;
    for (const s of S.cast) { s.ship.flight.position.copy(at(s.pos)); s.ship.flight.quaternion.copy(faced(s.yaw)); s.ship.flight.velocity.set(0, 0, 0); s.ship.stun = 999; }
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

const ORB = new THREE.SphereGeometry(1, 18, 12);
/** Shells and lights: `shots` [from, to] bright lengths, `glows` [place, radius, strength], both in the stage's places. */
function fire({ shots = [], glows = [], color = 0xffb867 }) {
  S.fire?.removeFromParent();
  S.fire = new THREE.Group();
  const lit = (opacity, hex = color) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = lit(0.95, 0xffe2b0), haze = lit(0.3);
  for (const [from, to, r = 1.1] of shots) {
    const a = at(from), b = at(to), d = b.clone().sub(a);
    for (const [k, m] of [[0.55, core], [1.5, haze]]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k * 0.25, d.length(), 10), m);
      rod.position.copy(a).addScaledVector(d, 0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      rod.frustumCulled = false;
      S.fire.add(rod);
    }
  }
  for (const [p, r, k = 1] of glows) for (const [s, m] of [[0.4, lit(0.9 * k, 0xffe2b0)], [1, lit(0.28 * k)], [1.7, lit(0.12 * k)]]) { const o = new THREE.Mesh(ORB, m); o.position.copy(at(p)); o.scale.setScalar(r * s); o.frustumCulled = false; S.fire.add(o); }
  scene().add(S.fire);
}
/** Where the guns of `name` that bear have their muzzles: [[place, way], ...], in the stage's places. */
function muzzles(name) {
  const ship = S.ships[name], guns = [...(ship.guns ?? []), ...(ship.segments ?? []).map((s) => s.guns[0])], turn = S.turn.clone().invert();
  return guns.map((g) => ({ bears: g.bears, battery: g.battery, at: [-1, 1].map((s) => back(g.muzzle(s)[0])), way: g.muzzle()[1].applyQuaternion(turn).toArray() }));
}
/** Ring `i` of the gyroscope: a point `r` units out from its middle at `a` round its own plane. */
const onRing = (i, r, a) => back(S.ships.gyro.rings[i].localToWorld(new THREE.Vector3(-Math.sin(a) * r * UNIT, 0, -Math.cos(a) * r * UNIT)));

/** The picture as the camera at `eye` sees it, looking at `look`, `fov` high, `w` by `h`. */
function snap({ eye, look, fov = 45, w = 1600, h = 1067, up = [0, 1, 0] }) {
  const { gfx, view } = starwake, { camera, renderer } = gfx, was = [camera.fov, camera.aspect, camera.far], size = renderer.getSize(new THREE.Vector2());
  renderer.setSize(w, h, false);
  camera.position.copy(at(eye));
  camera.up.set(...up).applyQuaternion(S.turn);
  camera.lookAt(at(look));
  camera.fov = fov;
  camera.aspect = w / h;
  camera.far = Math.max(was[2], 12000);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  view.redraw();
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  camera.up.set(0, 1, 0);
  [camera.fov, camera.aspect, camera.far] = was;
  camera.updateProjectionMatrix();
  renderer.setSize(size.x, size.y, false);
  return url;
}

window.fortlooks = { put, clear, stand, today, you, fire, muzzles, onRing, snap };
