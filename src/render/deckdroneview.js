// The drones of the Compact's destroyer (sim/deckdrones.js), drawn: one instanced mesh for all of them, hanging in their
// racks, flying, adrift and breaking up, and one for their lights, so that none is ever seen to change as it leaves its cell.
import * as THREE from 'three';
import { DECK_PAINTS, DESTROYERS } from '../gen/shipkit/destroyers.js';
import { DECK_DRONE_UNIT } from '../gen/warships/swarm.js';
import { DRONES, OUT, risen } from '../sim/deckdrones.js';
import { get, use, want } from './kitbuild.js';
import { WRECK_LIFE, droneLights, hullMaterial, lightsMaterial } from './swarmlook.js';

const MOST = 36;         // drawn at once: six of a ship, and what is adrift of the ones before
const NEAR = 470;        // the nearest of them closer than this, they are drawn whole: 150 at most from a hull itself whole to 620, so never whole beside a plain one
const FLASH = 0.9;       // how wide the light at its muzzle grows as it is about to fire (a Swarm drone's is 1.7: six of these hang side by side)
const RISE = 9;          // how far inside the hull a new one starts
const LAMPS = { idle: 0.35, warns: 0.8, warms: 2 }; // how lit its gun is, how long before a shot it brightens (s), and how fast a new one's light (a second)
const ADRIFT = { lasts: 16, fades: 2, spin: 0.35 }; // one gone dead tumbles so long (s), shrinking over its last
const NAMES = ['rack-r', 'rack-l'], SIDES = [1, -1];
const FORE = new THREE.Vector3(0, 0, -1);
const SPECS = [{ swarm: 'deck' }], UNIT = DESTROYERS.compact.unit;
const _at = new THREE.Vector3(), _q = new THREE.Quaternion(), _size = new THREE.Vector3(), _m = new THREE.Matrix4(), _nose = new THREE.Vector3();

/** What prepares their shapes: wanted here, built by kitbuild's `buildSlices`. */
export const wantDeckDrones = () => { for (const fine of [true, false]) want(SPECS[0], fine); };

/** All of them under `root`: `hang(ship, racks)` fills a ship's racks, `fly(drone)` gives one that is out its pose; the rest is what becomes of them. */
export function createDeckDrones(root) {
  const holds = [], flying = [], adrift = [];
  let set = null, n = 0, nearest = Infinity;

  function build() {
    const light = new THREE.InstancedBufferAttribute(new Float32Array(4 * MOST), 4), broken = new THREE.InstancedBufferAttribute(new Float32Array(2 * MOST), 2);
    const builts = [true, false].map((fine) => get(SPECS[0], fine));
    const shapes = builts.map((built) => {
      use(built);
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(built.geometry.attributes)) g.setAttribute(name, a);
      return g.setIndex(built.geometry.index).setAttribute('light', light).setAttribute('broken', broken);
    });
    const points = droneLights(FLASH).setAttribute('light', light);
    const hulls = new THREE.InstancedMesh(shapes[0], hullMaterial(DECK_PAINTS, DECK_PAINTS.lamp, LAMPS.idle), MOST), lights = new THREE.InstancedMesh(points, lightsMaterial(DECK_PAINTS.fire, DECK_PAINTS.lamp, LAMPS.idle), MOST);
    lights.instanceMatrix = hulls.instanceMatrix;
    hulls.name = 'deck drones';
    lights.name = 'deck drone lights';
    const sent = [hulls.instanceMatrix, light, broken]; // each frame
    for (const a of sent) a.setUsage(THREE.DynamicDrawUsage);
    for (const x of [hulls, lights]) { x.count = 0; x.visible = x.frustumCulled = false; root.add(x); }
    return {
      hulls, lights, light, broken, shapes, sent, meshes: [hulls, lights],
      dispose() {
        for (const built of builts) use(built, -1);
        for (const x of [hulls, lights]) { root.remove(x); x.material.dispose(); x.dispose(); }
        points.dispose();
        for (const g of shapes) { for (const name of Object.keys(g.attributes)) if (name !== 'light' && name !== 'broken') g.deleteAttribute(name); g.dispose(); }
      },
    };
  }
  /** One more this frame, at `at` turned `q`, `size` of its own: its gun `lit`, its engines at `burn`, with `power` or none, `age` s broken up by its own `number`. */
  function put(at, q, size, lit, burn, power, age, number, eye) {
    if (n === MOST) return;
    set.hulls.setMatrixAt(n, _m.compose(at, q, _size.setScalar(DECK_DRONE_UNIT * size)));
    set.light.setXYZW(n, lit, 0, burn, power);
    set.broken.setXY(n, age, number);
    nearest = Math.min(nearest, at.distanceTo(eye));
    n++;
  }
  /** The three of a rack, hung on `object`, which was `size` big as the cells were measured from `from` in it. */
  function hang(h, dt, eye) {
    const { rack, racks, object } = h, warms = racks.at >= 0 && racks.list[racks.at] === rack;
    if (!h.dead) h.up = risen(rack);
    const to = h.dead || h.up < 1 ? 0 : warms ? 1 - (1 - LAMPS.idle) * Math.max(0, racks.t / DRONES.lights) : LAMPS.idle;
    h.lit = h.dead ? Math.max(0, h.lit - dt) : h.up < 1 ? 0 : warms ? Math.max(h.lit, to) : h.lit + Math.max(-dt * LAMPS.warms, Math.min(dt * LAMPS.warms, to - h.lit));
    if (h.up <= 0) return;
    const shrunk = object.scale.x / h.size;
    _q.copy(object.quaternion).multiply(OUT[h.r]);
    for (let i = 0; i < DRONES.cells.length; i++) { // (by number: taken apart in a `for of` each leaves its iterators behind)
      const cell = DRONES.cells[i];
      _at.set((cell[0] - RISE * (1 - h.up)) * SIDES[h.r], cell[1], cell[2]).sub(h.from).multiplyScalar(shrunk).applyQuaternion(object.quaternion).add(object.position);
      put(_at, _q, shrunk, h.lit, 0, h.lit / LAMPS.idle > 1 ? 1 : h.lit / LAMPS.idle, 0, 0, eye);
    }
  }
  function fly({ drone: { deck }, pose }, eye) {
    _nose.copy(FORE).applyQuaternion(pose.quaternion);
    const left = deck.out ? 0 : 1 - (deck.way - deck.from) / (DRONES.out - deck.from), soon = deck.there ? Math.max(0, 1 - deck.next / LAMPS.warns) : 0; // (as it leaves its cell its lamp is as hot as the rack's were, and cools on the way out)
    const push = deck.out ? Math.max(0, deck.vel.dot(_nose)) : deck.pace;
    put(pose.position, pose.quaternion, 1, LAMPS.idle + (1 - LAMPS.idle) * Math.max(left, soon), 0.25 + 0.6 * Math.min(1, push / DRONES.speed), 1, 0, 0, eye);
  }
  function drift(dt, eye) {
    for (let i = adrift.length - 1; i >= 0; i--) {
      const a = adrift[i];
      a.left -= dt;
      if (a.left <= 0) { adrift.splice(i, 1); continue; }
      a.at.addScaledVector(a.vel, dt);
      if (a.broken) a.age += dt; else a.q.premultiply(_q.setFromAxisAngle(a.axis, ADRIFT.spin * dt));
      a.lit = Math.max(0, a.lit - 2 * dt);
      put(a.at, a.q, a.broken ? 1 : Math.min(1, a.left / ADRIFT.fades), a.lit, 0, a.lit, a.age, a.number, eye);
    }
  }
  const letGo = (pose) => { const i = flying.findIndex((f) => f.pose === pose); return i < 0 ? null : flying.splice(i, 1)[0]; };
  const view = {
    /** What is drawn now, for tests: how many, and the two meshes (null before the first). */
    get drawn() { return n; },
    get meshes() { return set?.meshes ?? []; },
    ready() { set ??= build(); },
    hang(ship, racks, off) {
      view.ready();
      racks.list.forEach((rack, r) => { if (!off(NAMES[r])) holds.push({ of: ship, racks, rack, r, object: ship.object, from: new THREE.Vector3(), size: ship.object.scale.x, up: 0, lit: rack.full ? LAMPS.idle : 0, dead: false }); });
    },
    /** Rack `name` of `ship` is off it, and is `object` now, which stands at `at` of it: what hung there goes along, dark. */
    tornOff(ship, name, object, at) {
      for (const h of holds) if (h.of === ship && NAMES[h.r] === name) Object.assign(h, { of: object, object, from: at.clone(), size: object.scale.x, dead: true });
    },
    /** `ship` is dead: what hangs on it is dark. */
    dead(ship) { for (const h of holds) if (h.of === ship) h.dead = true; },
    /** …and it has parted into `pieces` (`{ object, at }`): each three goes with the one it is in. */
    parted(ship, pieces) {
      for (const h of holds) {
        if (h.of !== ship) continue;
        const z = DRONES.cells[1][2], in_ = pieces.reduce((best, p) => (Math.abs(p.at.z - z) < Math.abs(best.at.z - z) ? p : best));
        Object.assign(h, { object: in_.object, from: in_.at.clone(), size: UNIT });
      }
    },
    /** What hung on `of`, a ship or what was torn off one, is gone. */
    drop(of) { for (let i = holds.length - 1; i >= 0; i--) if (holds[i].of === of) holds.splice(i, 1); },
    /** A pose for `drone`, which the actors place as they do a ship's mesh. */
    fly(drone) {
      view.ready();
      const pose = new THREE.Object3D();
      Object.assign(pose.userData, { setEngines() {}, setGlow() {}, dispose: () => letGo(pose) });
      flying.push({ drone, pose });
      return pose;
    },
    /** The one at `pose` is done: `broken` up where it is, or whole and dark, adrift as it was going. */
    ends(pose, broken) {
      const f = letGo(pose);
      if (!f) return;
      const { x, y, z } = pose.position;
      adrift.push({ at: pose.position.clone(), q: pose.quaternion.clone(), vel: f.drone.flight.velocity.clone(), axis: new THREE.Vector3(Math.sin(x), Math.sin(y) + 0.3, Math.cos(z)).normalize(), left: broken ? WRECK_LIFE : ADRIFT.lasts, broken, age: 0, number: Math.abs(x + y + z) % 1, lit: 0.6 });
    },
    update(dt, eye) {
      if (!set) return;
      n = 0;
      nearest = Infinity;
      for (const h of holds) hang(h, dt, eye);
      for (const f of flying) fly(f, eye);
      drift(dt, eye);
      set.hulls.geometry = set.shapes[nearest < NEAR ? 0 : 1];
      for (const x of set.meshes) { x.count = n; x.visible = n > 0; }
      for (const a of set.sent) a.needsUpdate = true;
    },
    clear() { holds.length = flying.length = adrift.length = 0; if (set) view.update(0, _at); },
    dispose() { view.clear(); set?.dispose(); set = null; },
  };
  return view;
}
