// The page warshiplook.mjs and `gpuframe --stage` open: the whole game (src/main.js), and `window.warships`, which stands
// a warship of src/gen/warships in the sector it is flying, in that sector's light, though no run of the game meets one.
import '../../src/main.js';
import * as THREE from 'three';
import { ARSENAL } from '../../src/gen/warships/arsenal.js';
import { CARRIERS } from '../../src/gen/warships/carrier.js';
import { OVARCH } from '../../src/gen/warships/ovarch.js';
import { MAELSTROM } from '../../src/gen/warships/maelstrom.js';
import { DREADNOUGHTS } from '../../src/gen/warships/dreadnought.js';
import { PRISM, PRISM_SHIPS } from '../../src/gen/warships/prism.js';
import { GHOST } from '../../src/gen/warships/ghost.js';
import { STORMFORT } from '../../src/gen/warships/stormfort.js';
import { BARGE } from '../../src/gen/warships/barge.js';
import { ORGAN, ORGAN_PAINTS } from '../../src/gen/warships/organ.js';
import { capitalPerks } from '../../src/sim/capitalstate.js';
import { createWarship } from '../../src/render/warship.js';
import { createCruiser } from '../../src/render/cruiser.js';
import { createWreckFire } from '../../src/render/wreckfire.js';

const DESIGNS = { maelstrom: MAELSTROM, prism: PRISM, ...PRISM_SHIPS, carrier: CARRIERS[3], 'carrier-1': CARRIERS[1], 'carrier-2': CARRIERS[2], ovarch: OVARCH, arsenal: ARSENAL, stormfort: STORMFORT, organ: ORGAN, barge: BARGE, ghost: GHOST, dreadnought: DREADNOUGHTS[3], 'dreadnought-1': DREADNOUGHTS[1], 'dreadnought-2': DREADNOUGHTS[2] };
const S = { ship: null, fire: null, time: 0, turn: new THREE.Quaternion() };
const scene = () => starwake.gfx.scene;
/** A point of the stage in the world: its middle is the world's, the star `bearing` round from its -z (stand). */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(S.turn);

/** The sector's rocks and hulks out of the picture: they lie anywhere, and across anything. */
function bare() { const all = scene().children[0].children, i = all.findIndex((o) => o.isHemisphereLight); for (const o of all.slice(i + 1, i + 4)) o.visible = false; }

/** The stage stood empty so the star lies `bearing` radians round from its -z toward +x. */
function stand(bearing) {
  S.ship?.dispose();
  S.fire?.dispose();
  S.ship = S.fire = null;
  const { pos } = starwake.sim.plan.star;
  S.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bearing - Math.atan2(pos[0], -pos[2]));
  bare();
}

/** Warship `name` on the stage at its middle, leaning `roll`, in `paints` over its own: the ship (render/warship.js), its fittings and its wounds the caller's to set. */
function put(name, roll = 0, paints = {}) {
  S.ship?.dispose();
  S.ship = createWarship(DESIGNS[name], { paints });
  S.ship.object.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  scene().add(S.ship.object);
  S.fire ??= createWreckFire(scene(), 200, new THREE.Vector3(...starwake.sim.plan.star.pos));
  return S.ship;
}

/** Cruiser `name` on the stage at its middle, `paints` over its side's own. */
function cruiser(name, paints = {}) {
  S.ship?.dispose();
  S.ship = createCruiser(name, { paints });
  S.ship.object.quaternion.copy(S.turn);
  scene().add(S.ship.object);
}

/** Boss `name` as a run meets it, on the stage, at rest where a warship would stand. */
function boss(name) {
  const { sim } = starwake, b = sim.spawnBoss(at([0, 0, 0]), name);
  b.arrival = 0;
  for (const part of b.parts) part.arrival = 0;
  b.flight.quaternion.copy(S.turn);
  b.flight.velocity.set(0, 0, 0);
}

/** Capital `design` whole and at rest on the stage, `levels` what it is improved to (sim/capitalstate.js; what flies round it is not put out). */
function capital(design, levels = {}) {
  const { sim } = starwake;
  sim.capitals.length = 0;
  const cap = sim.warpCapital(at([0, 0, 0]), S.turn.clone(), design, { arrived: true });
  cap.improved = capitalPerks({ broken: [], levels }).improved;
  cap.flight.velocity.set(0, 0, 0);
  return cap;
}

/** The Ghost a run meets, flown along `path(t)` (where it is and how it is turned, `{ at, turn }`, of the stage) for `seconds`, in `mind` (its mode and the rest) all the while, you held at `me` looking at `look`. */
function ghost(mind, path, seconds, me, look) {
  const { sim } = starwake, dt = 1 / 60;
  if (sim.boss?.role !== 'ghost') { boss('ghost'); hold(me, look, 40); }
  const b = sim.boss, n = Math.max(1, Math.round(seconds / dt)), was = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = i / 60 - seconds, { at: p, turn } = path(t);
    Object.assign(b.ai, mind(t));
    b.stun = 1e-6; // held limp for this step: it is flown here
    was.copy(at(path(t - dt).at));
    b.flight.position.copy(at(p));
    b.flight.velocity.copy(b.flight.position).sub(was).divideScalar(dt);
    b.flight.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')));
    hold(me, look, 1, dt);
  }
}

/** Fittings `names` of the ship set to `to` ({ open, heat, spent, yaw, pitch, kick }). */
function set(names, to) { for (const n of [names].flat()) Object.assign(S.ship.fittings[n], to); S.ship.pose(); }

/** Your ship held at `me` looking at `look`, nobody else about but its own, for `n` steps of `dt` seconds; the warship's fire with it. */
function hold(me, look, n = 3, dt = 1 / 60) {
  const { sim, aim } = starwake, f = sim.player.flight, p = at(me);
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) if (e !== sim.boss && e.mount?.host !== sim.boss && !e.riot && !(e.ai.fort && e.ai.fort === sim.boss)) e.alive = false;
    f.position.copy(p);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, at(look), new THREE.Vector3(0, 1, 0)));
    aim.reset(f.quaternion);
    starwake.advance(dt);
    S.time += dt;
    S.ship?.update(dt, p, () => {}); // (a cruiser also asks where it is seen from)
  }
  S.fire?.sync(S.ship?.fires ?? [], S.time, starwake.gfx.quality);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

/** The camera at `eye` looking at `look`, `fov` high. */
function view({ eye, look, fov = 42 }) {
  const { camera } = starwake.gfx;
  camera.position.copy(at(eye));
  camera.up.set(0, 1, 0);
  camera.lookAt(at(look));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/** The picture from `eye` (view), as a JPEG. */
function snap(from) {
  view(from);
  starwake.view.redraw();
  return starwake.gfx.renderer.domElement.toDataURL('image/jpeg', 0.94);
}

window.warships = { THREE, PAINTS: { organ: ORGAN_PAINTS }, S, stand, put, cruiser, boss, capital, ghost, set, hold, view, snap };
