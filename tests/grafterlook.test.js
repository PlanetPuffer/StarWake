// How the Grafter is drawn (gen/shipkit/grafter.js, render/lash.js): what it carries is seen from the chase camera and in
// the dock whatever it has stolen, no stolen gun turns into what it carries, and what is fitted leaves its size alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { PRIMARIES, SECONDARIES } from '../src/gen/shipkit/arsenal.js';
import { restOf } from '../src/sim/pivots.js';
import { STOLEN_KINDS } from '../src/sim/rack.js';
import { get, kitScale, specOf } from '../src/render/kitbuild.js';
import { GUN_SIZE } from '../src/render/lash.js';
import { BASE_FOV } from '../src/render/camera.js';
import { DEEP, createKit } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { STOLEN_MODELS } from '../src/gen/shipkit/grafter.js';

stubCanvas();
const item = (id) => id && { id, level: 5 };
const loadout = (primary, secondaries = [], modules = [], count = 3) => ({ rack: { count }, primary: item(primary), secondarySlots: 2, secondaries: secondaries.map(item), shield: item('bulwark'), moduleSlots: 2, modules: modules.map(item) });
const planned = (...kit) => planShip(createRng(3), 'grafter', null, loadout(...kit));

const V = THREE.Vector3;

/** Where `geometry`'s corners stand with its `parts` posed for `state`, as its shader puts them (render/kitmoves.js). */
function corners(geometry, parts, state = restState()) {
  const moves = createMoves(parts), { uAt, uTurn, uSlide } = moves.uniforms, { position, part } = geometry.attributes;
  moves.set(state);
  return Array.from({ length: position.count }, (_, i) => {
    const p = new V().fromBufferAttribute(position, i);
    for (let k = part.getX(i), n = 0; k >= 0 && n < DEEP; k = uAt.value[k].w, n++) {
      const at = uAt.value[k], s = uSlide.value[k];
      p.sub(at).applyQuaternion(uTurn.value[k]).add(at).add(s);
    }
    return p;
  });
}

/** `plan`'s ship as drawn, in its own units: `{ at: [corner, …], slotOf(triangle) }`. */
function shipOf(plan) {
  const built = get(specOf(plan), true), scale = kitScale(plan);
  const at = corners(built.geometry, built.parts).map((p) => p.multiplyScalar(scale));
  const slots = Object.entries(built.ranges).filter(([slot]) => slot !== 'hull');
  return { at, slotOf: (t) => slots.find(([, spans]) => spans.some(([from, to]) => t >= from && t < to))?.[0] ?? 'hull' };
}

/** The corners of a stolen gun of `kind` on `plan`'s mount `k`, turned to `yaw` and `pitch`. */
function gunOf(plan, kind, k, yaw = 0, pitch = 0) {
  const kit = createKit({ fine: true }), spec = plan.pivots[k], rest = restOf(spec);
  STOLEN_MODELS[kind](kit);
  return corners(kit.finish(), kit.parts, { ...restState(), yaw, pitch }).map((p) => p.multiplyScalar(GUN_SIZE * plan.radius).applyQuaternion(rest).add(_at.fromArray(spec.at)));
}
const _at = new V();

const W = 640, H = 360; // a third of a 1080p screen each way: a point here is nine there
/** How many points of a 1080p screen each slot's triangles take, seen from `eye`, `guns` (lists of corners) standing in front of them or behind. */
function seen({ at, slotOf }, eye, target, fov, guns = []) {
  const camera = new THREE.PerspectiveCamera(fov, W / H, 0.1, 100);
  camera.position.copy(eye);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  const depth = new Float32Array(W * H).fill(Infinity), who = new Array(W * H).fill(null), p = [new V(), new V(), new V()];
  const draw = (list, name) => {
    for (let t = 0; t < list.length / 3; t++) {
      for (let i = 0; i < 3; i++) { p[i].copy(list[t * 3 + i]).project(camera); p[i].x = (p[i].x + 1) * W / 2; p[i].y = (1 - p[i].y) * H / 2; }
      const [a, b, c] = p, area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), slot = name(t);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5)); y + 0.5 <= Math.min(H, Math.max(a.y, b.y, c.y)); y++) for (let x = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 0.5)); x + 0.5 <= Math.min(W, Math.max(a.x, b.x, c.x)); x++) {
        const u = ((b.x - x - 0.5) * (c.y - y - 0.5) - (b.y - y - 0.5) * (c.x - x - 0.5)) / area, v = ((c.x - x - 0.5) * (a.y - y - 0.5) - (c.y - y - 0.5) * (a.x - x - 0.5)) / area, w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = u * a.z + v * b.z + w * c.z, i = y * W + x;
        if (z < depth[i]) { depth[i] = z; who[i] = slot; }
      }
    }
  };
  draw(at, slotOf);
  for (const gun of guns) draw(gun, () => 'stolen');
  const count = {};
  for (const slot of who) if (slot) count[slot] = (count[slot] ?? 0) + 9;
  return count;
}
const chase = (ship, guns) => seen(ship, new V(0, 3.2, 11), new V(0, 3.2, -100), BASE_FOV, guns);
/** The dock turns the ship: the best it shows each slot in a turn. */
const DOCK = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
function dock(ship, radius, guns) {
  const best = {};
  for (const a of DOCK) for (const [slot, n] of Object.entries(seen(ship, new V(Math.sin(a) * 3.2, 0.9, Math.cos(a) * 3.2).multiplyScalar(radius), new V(), 40, guns))) best[slot] = Math.max(best[slot] ?? 0, n);
  return best;
}
const MODULES = ['drone', 'cloak'], SLOTS = ['primary', 'secondary-1', 'secondary-2', 'module-1', 'module-2'];
/** Points of a 1080p screen a slot must show at least; the chase camera sees the bow gun over the whole ship. */
const LEAST = { chase: 250, dock: 1500 };
/** What stolen guns may hide of a slot, at most. */
const HIDDEN = 0.1;

for (const count of [3, 4]) test(`every primary and secondary shows from the chase camera and in the dock, whatever ${count} guns it has stolen`, () => {
  const kits = [...Object.keys(PRIMARIES).map((id) => [id, ['seeker', 'mines']]), ...Object.keys(SECONDARIES).map((id) => ['pulse', [id, id]])];
  for (const [primary, secondaries] of kits) {
    const plan = planned(primary, secondaries, MODULES, count), ship = shipOf(plan), label = `${primary} ${secondaries}`;
    const bare = { chase: chase(ship), dock: dock(ship, plan.radius) };
    for (const view of ['chase', 'dock']) for (const slot of SLOTS) assert.ok(bare[view][slot] >= LEAST[view], `${label}: ${bare[view][slot]} of ${slot} seen from the ${view}`);
    if (secondaries[1] === 'mines' && primary !== 'pulse') continue; // the primaries stand in one place: one of them says it for all
    for (const kind of STOLEN_KINDS) {
      const guns = plan.pivots.map((_, k) => gunOf(plan, kind, k)), worn = { chase: chase(ship, guns), dock: dock(ship, plan.radius, guns) };
      for (const view of ['chase', 'dock']) for (const slot of SLOTS) assert.ok(worn[view][slot] >= (1 - HIDDEN) * bare[view][slot], `${count} of ${kind}, ${label}: ${worn[view][slot]} of ${bare[view][slot]} of ${slot} seen from the ${view}`);
    }
  }
});

test('no stolen gun, turned any way it turns, reaches what the ship carries', () => {
  const plan = planned('rail', ['swarm', 'swarm'], MODULES, 4), ship = shipOf(plan), at = {};
  assert.equal(plan.pivots.length, 4);
  ship.at.forEach((p, i) => { const slot = ship.slotOf(Math.floor(i / 3)); if (slot !== 'hull') (at[slot] ??= []).push(p); });
  const boxes = Object.entries(at).flatMap(([slot, all]) => [all.filter((p) => p.x < 0), all.filter((p) => p.x >= 0)].filter((l) => l.length > 0).map((l) => [slot, new THREE.Box3().setFromPoints(l)])); // each side of a pair on its own
  assert.ok(boxes.length >= 6);
  const wrong = new Set();
  plan.pivots.forEach((spec, k) => {
    for (const kind of STOLEN_KINDS) for (let y = 0; y < 48; y++) for (let t = 0; t <= 4; t++) {
      const yaw = (y * Math.PI) / 24, pitch = spec.pitch[0] + ((spec.pitch[1] - spec.pitch[0]) * t) / 4;
      for (const p of gunOf(plan, kind, k, yaw, pitch)) for (const [slot, box] of boxes) if (box.containsPoint(p)) wrong.add(`${kind} on ${k} at ${yaw.toFixed(2)}, ${pitch.toFixed(2)} in ${slot}`);
    }
  });
  assert.deepEqual([...wrong], []);
});

test('whatever is fitted leaves its size alone, and nothing is drawn outside it', () => {
  const sizes = new Set();
  for (const [primary, secondaries, count] of [['pulse', []], ['rail', ['swarm', 'swarm']], ['acidsprayer', ['mines', 'sporepod']], ['pulse', [], 4]]) {
    const plan = planned(primary, secondaries, MODULES, count);
    sizes.add(plan.radius);
    for (const p of shipOf(plan).at) assert.ok(p.length() <= plan.radius + 1e-9, `${primary}: ${p.length()} of ${plan.radius}`);
  }
  assert.equal(sizes.size, 1);
});
