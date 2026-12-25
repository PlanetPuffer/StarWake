// The page the turret pictures are taken in: the whole game (src/main.js) for its ships and capitals, stood in a scene
// of its own under the preview's lights, and `guns`, which builds each ship with today's guns or the family's (family.js).
import '../../../src/main.js';
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { restState } from '../../../src/gen/shipkit/motion.js';
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { RAIDER_FINISH } from '../../../src/gen/palettes.js';
import { MERIDIAN, BASTION } from '../../../src/gen/capitalplan.js';
import { buildKitShip, paintsOf } from '../../../src/render/kitship.js';
import { raiderPaints } from '../../../src/render/raiderlook.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { createCapitalView } from '../../../src/render/capitalview.js';
import { previewLights } from '../../../src/render/preview.js';
import * as F from './family.js';

const PAINT = {
  compact: { body: 0x93a0b4, accent: 0x2f6db5, dark: 0x3b4350, glow: 0x9fd8ff },
  hegemony: { body: 0x49525f, accent: 0xea882c, dark: 0x20242b, patch: 0x56606d, glow: 0xffc860 },
  rogue: { body: 0x2c2e35, accent: 0xffd23a, dark: 0x141416, patch: 0xdcd8cc, mark: 0xe0242c, glow: 0xff6a4a },
};
const paints = (p) => paintsOf({ patch: p.body, ...p, engine: p.glow });

/** A kit drawing put together: a mesh pair, its pose, and its triangles. */
function kitShip(draw, look, { fine = true, flame } = {}) {
  const kit = createKit({ fine }), made = draw(kit) ?? {};
  const ship = buildKitShip(kit, { palette: { glow: 0xffc860 }, paints: look, radius: 10, flame: flame ?? made.flame, seed: 1 });
  for (const w of ship.wounds) w.set(0, 0, 0);
  const state = restState(0);
  state.turrets = Array.from({ length: 4 }, () => ({ yaw: 0, pitch: 0, kick: 0, load: 0 }));
  const set = (lays = []) => { lays.forEach((l, n) => Object.assign(state.turrets[n], l)); ship.pose(state, 1); };
  set();
  return { object: ship.object, set, triangles: ship.hull.geometry.attributes.position.count / 3, mounts: made.mounts };
}

/** A raider with today's guns, or with the family's in their place. */
function raider(role, side, fresh) {
  const palette = pickSidePalette(createRng(3), side, role);
  globalThis.__turret = fresh ? F.light : null;
  const ship = kitShip((k) => drawRaider(k, { role, side }), raiderPaints(palette, role).paints);
  globalThis.__turret = null;
  return ship;
}

/** The family's gun in the place of a turret part whose plan is `plan`: matched to its ring, its axis and its muzzles. */
function fitted(kind, side, plan, look, { fine = true } = {}) {
  const pivot = plan.pivots[0], quad = plan.design === 'quad', reach = pivot.at[2] - Math.min(...plan.guns.map((g) => g[2]));
  const axis = quad ? 0.3 : 0.4, xs = quad ? [0.3, 0.7] : [0.35];
  const long = kind === 'pd' ? 1.46 : quad ? 1.8 : 2.2, s = reach / long, trunnion = kind === 'pd' ? axis + 0.1 : axis;
  const draw = kind === 'pd' ? (k) => F.pointDefence(k, side, { axis, quad }) : kind === 'medium' ? (k) => F.medium(k, side, { axis, long, xs }) : (k) => F.heavy(k, side, { axis, long, tips: true, xs: xs.flatMap((x) => [x, -x]) });
  const gun = kitShip(draw, look, { fine });
  if (kind !== 'medium') gun.object.traverse((o) => { if (o.material?.userData.u) o.material.userData.u.uLamp.value = 2.6; }); // a capital's guns are found by their lamps
  gun.object.scale.setScalar(s);
  gun.object.position.set(pivot.at[0], pivot.at[1] - trunnion * s, pivot.at[2]);
  const group = new THREE.Group().add(gun.object);
  return { ...gun, object: group };
}

/** A main battery of the family's at capital mount `m`: three barrels, as long as today's housing's. */
function battery(side, m, look, { fine = true } = {}) {
  const s = 15, gun = kitShip((k) => F.heavy(k, side, { axis: 0.6, long: 70 / s, xs: [-0.42, 0, 0.42] }), look, { fine });
  gun.object.scale.set(s, s * 0.74, s);
  const up = new THREE.Vector3(...m.up), aim = new THREE.Vector3(...m.aim), group = new THREE.Group().add(gun.object);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(aim.clone().negate()), up, aim.clone().negate()));
  group.position.set(...m.pos);
  return { ...gun, object: group };
}

let spawned = null;
/** A carrier and its parts as the game spawns them, its turrets today's or the family's. */
function carrier(side, fresh) {
  const sim = starwake.sim;
  sim.boss = null;
  const boss = (spawned ??= sim.spawnBoss(new THREE.Vector3(0, 0, 0), 'carrier')), inverse = boss.flight.quaternion.clone().invert(), object = new THREE.Group(), guns = [], spots = [];
  const add = (e, m) => {
    m.position.copy(e.flight.position).sub(boss.flight.position).applyQuaternion(inverse);
    m.quaternion.copy(inverse).multiply(e.flight.quaternion);
    object.add(m);
  };
  const colours = { ...PAINT[side], ...RAIDER_FINISH };
  add(boss, buildShipMesh(boss.plan, colours));
  for (const e of sim.enemies.filter((x) => x.mount?.host === boss)) {
    if (e.role === 'turret' && fresh) { const g = fitted('medium', side, e.plan, paints(PAINT[side])); add(e, g.object); guns.push(g); spots.push(g.object); }
    else {
      const m = buildShipMesh(e.plan, colours);
      add(e, m);
      if (e.role === 'turret') { guns.push({ set: ([l]) => m.userData.setPivot(0, l.yaw, l.pitch, 0) }); spots.push(m); }
    }
  }
  return { object, guns, spots, triangles: sim.enemies.find((e) => e.role === 'turret' && e.mount.host === boss).plan };
}

/** The capital `design` with its small guns and batteries today's, or the family's. */
function capital(design, fresh) {
  const plan = design === 'meridian' ? MERIDIAN : BASTION, side = plan.side;
  globalThis.__nomain = fresh;
  const show = createCapitalView({ design, broken: [] });
  globalThis.__nomain = false;
  const look = paints({ ...PAINT[side], ...plan.partColors, patch: plan.partColors.body }), spots = { pd: [], terrace: [], main: [] };
  const meshes = show.model.children.filter((o) => o.userData.setPivot);
  for (const at of plan.partMounts.filter((p) => p.kind === 'pdturret' || p.kind === 'terracegun')) {
    const want = new THREE.Vector3(...at.pos);
    const mesh = meshes.reduce((a, b) => (a.position.distanceTo(want) <= b.position.distanceTo(want) ? a : b));
    const kind = at.kind === 'pdturret' ? 'pd' : 'terrace';
    const turretPlan = buildPlan(mesh);
    let gun;
    if (fresh) {
      gun = fitted(kind === 'pd' ? 'pd' : 'heavy', side, turretPlan, look);
      gun.object.position.copy(mesh.position);
      gun.object.quaternion.copy(mesh.quaternion);
      show.model.add(gun.object);
      mesh.visible = false;
    } else gun = { object: mesh, set: ([l]) => mesh.userData.setPivot(0, l.yaw, l.pitch, 0) };
    spots[kind].push(gun);
  }
  for (const m of plan.mounts.filter((x) => x.kind === 'main')) {
    if (!fresh) { spots.main.push({ object: { position: new THREE.Vector3(...m.pos) }, set() {} }); continue; }
    const gun = battery(side, m, look);
    show.model.add(gun.object);
    spots.main.push(gun);
  }
  return { show, object: show.model, spots, plan };
}
/** The plan the part drawn as `mesh` was built from (noted by draw.mjs's build of buildShipMesh). */
const buildPlan = (mesh) => mesh.userData.plan;

// ---------- the picture ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const stars = (() => {
  const p = [];
  const rnd = createRng(5);
  for (let i = 0; i < 1400; i++) { const v = new THREE.Vector3(rnd.range(-1, 1), rnd.range(-1, 1), rnd.range(-1, 1)).normalize().multiplyScalar(4000); p.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8d97ad, size: 1.4, sizeAttenuation: false }));
})();
let scene = null;
/** A fresh scene (or a capital's own) holding `objects`. */
function stage(...objects) {
  scene = new THREE.Scene();
  const fill = new THREE.DirectionalLight(0xc8d6f0, 1.3), top = new THREE.DirectionalLight(0xfff0dd, 0.8);
  fill.position.set(-4, 3, -5);
  top.position.set(1, 8, -2);
  scene.add(...previewLights(), fill, top, ...objects);
  scene.background = new THREE.Color(0x0b0e16);
  scene.add(stars);
}
const add = (o) => scene.add(o);
/** The picture from `dir` of the point `look`, `radius` of it filling the height. */
function snap({ look, radius, dir, w = 700, h = 700, fov = 30 }) {
  renderer.setSize(w, h, false);
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 9000), to = new THREE.Vector3(...dir).normalize();
  camera.position.set(...look).addScaledVector(to, radius / Math.sin((fov * Math.PI) / 360));
  camera.lookAt(...look);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.93);
}
/** Bearing and elevation of the world point `target` from a turret standing as `object` (its origin, its frame). */
function lay(object, target, rise = 0) {
  object.updateWorldMatrix(true, false);
  const q = object.getWorldQuaternion(new THREE.Quaternion()), d = new THREE.Vector3(...target).sub(object.getWorldPosition(new THREE.Vector3())).applyQuaternion(q.invert());
  d.y -= rise;
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.max(-0.08, Math.atan2(d.y, Math.hypot(d.x, d.z))), kick: 0 };
}
/** A small ship for the guns to follow. */
function dart(size) {
  const ship = kitShip((k) => {
    k.hull([[-1.6, 0.05, 0.05, 0.05], [-0.4, 0.35, 0.3, 0.25], [1.2, 0.3, 0.25, 0.2]], { section: 'fold', paint: 'body' });
    k.wing([[0.3, 0, -0.2, 1.0, 0.12], [1.5, -0.1, 0.7, 1.1, 0.04]], { paint: 'accent' });
    k.box([0.3, 0.3, 0.1], [0, 0, 1.25], { paint: 'lamp', both: false, cut: 0 });
  }, paints({ body: 0xe6e8ee, accent: 0xd8433a, dark: 0x30343c, glow: 0xffb060 }));
  ship.object.scale.setScalar(size);
  return ship.object;
}

window.guns = { THREE, kitShip, raider, carrier, capital, fitted, battery, stage, add, snap, lay, dart, paints, PAINT, F };
