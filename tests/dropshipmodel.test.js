// The navies' new dropships as they are drawn (src/gen/shipkit/dropships.js): what they stand on, what fits in them, what
// is hit of them, and what comes off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { LANDINGS, LOTS, SPOTS, WALL } from '../src/gen/baseplan.js';
import { DROPSHIPS, STAGES, UNIT } from '../src/gen/shipkit/dropships.js';
import { PARTS, createKit, pieceOf } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { WOUNDS, placesOn } from '../src/gen/shipkit/spots.js';

const MOST = { hegemony: [9300, 3750], compact: [10700, 4150] }; // triangles, near and far
const RAMP = { hegemony: 'lower-jaw', compact: 'deck' }, ENGINES = { hegemony: ['engine', 'engine-left'], compact: ['fan', 'fan-left', 'fore-fan', 'fore-fan-left'] }; // the parts that let its load out, and that lift it
const LEVEL = 48; // how far out each landing ground is made level (gen/baseplan.js, on branch `vehicles`)
const turned = (yaw, pitch, kick = 0) => Array.from({ length: 4 }, () => ({ yaw, pitch, kick, load: 0 }));

const made = new Map();
function drawn(side, fine = true) {
  const key = `${side} ${fine}`;
  if (!made.has(key)) {
    const k = createKit({ fine });
    DROPSHIPS[side].draw(k);
    made.set(key, { k, geometry: k.finish({ shade: false }), moves: createMoves(k.parts) });
  }
  return made.get(key);
}
/** Every triangle of it as it stands in `state`, in the world's units about its middle: `each(a, b, c, part)`. */
function triangles(side, state, each) {
  const { geometry: { attributes: { position, part } }, moves } = drawn(side), p = [0, 1, 2].map(() => new THREE.Vector3());
  moves.set({ ...restState(), ...state });
  for (let v = 0; v < position.count; v += 3) {
    p.forEach((q, i) => moves.carry(q.fromBufferAttribute(position, v + i), part.getX(v)).multiplyScalar(UNIT));
    each(...p, part.getX(v));
  }
}
/** Points all over it, none further than `gap` from the next: `each(point, part)`. */
function points(side, state, gap, each) {
  const q = new THREE.Vector3();
  triangles(side, state, (a, b, c, part) => {
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / gap));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) each(q.copy(a).multiplyScalar(1 - (i + j) / n).addScaledVector(b, i / n).addScaledVector(c, j / n), part);
  });
}
/** The name of what part `part` came off with: its own, or that of the part it rides on (null: the legs and hull). */
const named = (parts, part) => { for (let i = part; i >= 0; i = parts[i].on) if (parts[i].name) return parts[i].name; return null; };
/** How low part `name` and what rides on it reach (null: the legs and hull), over the ground it lands on. */
function low(side, act, name) {
  const { k } = drawn(side);
  let y = Infinity;
  triangles(side, { act }, (a, b, c, part) => { if (named(k.parts, part) === name) y = Math.min(y, a.y, b.y, c.y); });
  return y + DROPSHIPS[side].foot;
}

for (const [side, ship] of Object.entries(DROPSHIPS)) {
  test(`${side}: it is inside its triangles and its moving parts, near and far, and as big as it says`, () => {
    [true, false].forEach((fine, i) => { const { k } = drawn(side, fine); assert.ok(k.size() <= MOST[side][i], `${k.size()}`); assert.ok(k.parts.length <= PARTS); });
    let far = 0;
    for (const act of [0, 0.75, 1]) triangles(side, { act }, (...p) => { for (const q of p.slice(0, 3)) far = Math.max(far, q.length()); });
    assert.ok(far <= ship.reach * 1.05 && far > ship.reach * 0.9, `${far}`);
  });

  test(`${side}: its legs take the ground before it opens, and its ramp meets it`, () => {
    assert.ok(low(side, 0, null) > 0.8, 'its legs are up as it flies');
    assert.ok(Math.abs(low(side, STAGES.open[0], null)) < 0.02, 'it stands on its legs');
    assert.ok(low(side, STAGES.open[0], RAMP[side]) > 1.4, 'shut till then');
    const ramp = low(side, 1, RAMP[side]);
    assert.ok(ramp > -0.02 && ramp < 0.15, `${ramp}`);
    // A vehicle drives off its end: no step higher than a track.
    let step = 0;
    const [, end] = ship.hold.way;
    points(side, { act: 1 }, 1, (p) => { if (Math.abs(p.x) < 6 && Math.abs(p.z - end[2]) < 0.4 && p.y + ship.foot < 4) step = Math.max(step, p.y + ship.foot); });
    assert.ok(step > 0.2 && step < 0.9, `${step}`);
    for (const act of [0.6, 0.8, 0.95]) assert.ok(low(side, act, RAMP[side]) > -0.02, 'nor does it go into the ground on its way');
    for (const act of [0.1, 0.35, 0.5]) for (const engine of ENGINES[side]) assert.ok(low(side, act, engine) > 1, 'its engines clear it as they stand up');
  });

  // The vehicles of branch `vehicles` as they are drawn packed, about the place each stands: [half its width, height, ahead, behind], and
  // how much further its barrels reach, between 3.4 and 6.6 up; the noses of their tracks are 0.8 up.
  // The Compact's stalker is H of docs/mockups/vehicle-look/round-3 (branch `vehicle-look`), folded.
  const TANK = [5.3, 9.3, 10.1, 6.9, 1.2], SIEGE = [6.3, 9, 10.2, 9.9], FLAK = [5.3, 10.2, 10.2, 6.9], STALKER = [7.3, 11.6, 8.7, 7.3];
  const LANCE = [5.45, 7.1, 9.7, 7.9, 3.6], BOLT = [5.75, 6.4, 10.7, 8], SWIFT = [7.2, 8.8, 9.7, 7.9], STRIDER = [5.4, 10.1, 14.1, 10.8];
  const LOADS = { hegemony: { three: [[TANK, TANK, SIEGE], [TANK, TANK, FLAK]], stalker: [[STALKER]] }, compact: { three: [[LANCE, SWIFT, BOLT], [LANCE, LANCE, LANCE]], stalker: [[STRIDER]] } };
  test(`${side}: what it carries stands in it shut, clear of its walls, its ramp and each other`, () => {
    const { places, lift = 0 } = ship.hold;
    for (const [load, squads] of Object.entries(LOADS[side])) for (const squad of squads) {
      const at = places[load];
      assert.equal(at.length, squad.length);
      const apart = (i, j) => Math.max(Math.abs(at[i][0] - at[j][0]) - squad[i][0] - squad[j][0], at[j][2] - squad[j][2] - (squad[j][4] ?? 0) - at[i][2] - squad[i][3]);
      squad.forEach((_, j) => { for (let i = 0; i < j; i++) assert.ok(apart(i, j) > 0, `${load} ${i} and ${j}: ${apart(i, j)}`); });
      for (const [act, up] of lift ? [[0, lift], [1, 0]] : [[0, 0]]) points(side, { act }, 1, (p, part) => squad.forEach(([wide, high, ahead, behind, barrel = 0], i) => {
        const [x, floor, z] = at[i], y = floor + up;
        assert.ok(!(Math.abs(p.x - x) < wide && p.y > y + 0.75 && p.y < y + high && p.z > z - ahead && p.z < z + behind) && !(barrel && Math.abs(p.x - x) < 1.2 && Math.abs(p.y - y - 5) < 1.6 && p.z > z - ahead - barrel && p.z < z), `${load} ${i}: part ${part} at ${p.toArray().map((v) => v.toFixed(1))}`);
      }));
    }
  });

  // How far off its place's line, and how high, what drives out reaches: a vehicle, and a stalker (the Compact's standing, for it may unfold on the deck).
  const OUT = { hegemony: [7.3, 11.6, 7.3], compact: [5.75, 12.4, 9] };
  test(`${side}: open, nothing stands in the way out`, () => {
    const { way, wide, places } = ship.hold, [half, tall, walker] = OUT[side], reach = Math.max(...places.three.map(([x]) => Math.abs(x)));
    assert.ok(wide >= 2 * (half + reach));
    const [lip, foot] = way, on = (z) => (z > lip[2] ? lip[1] : z < foot[2] ? -ship.foot : foot[1] + ((lip[1] - foot[1]) * (z - foot[2])) / (lip[2] - foot[2]));
    const lines = [...places.three.map(([x]) => [x, half]), [0, walker]], back = Math.max(...Object.values(places).flat().map(([, , z]) => z)) + 6;
    points(side, { act: 1 }, 1, (p) => { if (p.z < back) for (const [x, w] of lines) assert.ok(!(Math.abs(p.x - x) < w && p.y > on(p.z) + 0.6 && p.y < on(p.z) + tall), `${p.toArray().map((v) => v.toFixed(1))}`); });
  });

  test(`${side}: its solids are where it is drawn, flying and open`, () => {
    for (const [state, act] of [['flying', 0], ['landed', 1]]) {
      const list = [...ship.solids.hull, ...ship.solids[state]], used = list.map(() => 0);
      let out = 0, all = 0;
      points(side, { act }, 1.5, (p) => {
        all++;
        const off = list.map(([x, y, z, a, b, c]) => Math.hypot(Math.max(0, Math.abs(p.x - x) - a), Math.max(0, Math.abs(p.y - y) - b), Math.max(0, Math.abs(p.z - z) - c)));
        off.forEach((d, i) => { if (d === 0) used[i]++; });
        if (Math.min(...off) > 1.6) out++;
      });
      assert.ok(out / all < 0.04, `${state}: ${((100 * out) / all).toFixed(1)}% of it stands outside them`);
      used.forEach((n, i) => assert.ok(n > 40, `${state}: box ${list[i]} holds nothing`));
    }
  });

  test(`${side}: its guns turn, lift and fire where it says`, () => {
    const { k, moves } = drawn(side), p = new THREE.Vector3();
    ship.guns.forEach(({ at, hinge, yaw, pitch, muzzles }, n) => {
      const house = k.parts.findIndex((q) => q.name === `turret${n}`), barrels = k.parts.findIndex((q) => q.on === house);
      assert.ok(new THREE.Vector3(...k.parts[house].at).multiplyScalar(UNIT).distanceTo(new THREE.Vector3(...at)) < 1e-6);
      assert.ok(new THREE.Vector3(...k.parts[barrels].at).multiplyScalar(UNIT).distanceTo(new THREE.Vector3(...hinge)) < 1e-6);
      for (const [y, x] of [[0, 0], [yaw[0], pitch[1]], [yaw[1], pitch[0]]]) {
        moves.set({ ...restState(), turrets: turned(y, x) });
        const way = moves.carry(p.fromArray(hinge).add(new THREE.Vector3(0, 0, -4)).divideScalar(UNIT).clone(), barrels).sub(moves.carry(p.fromArray(hinge).divideScalar(UNIT).clone(), barrels)).normalize();
        const want = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(x, y, 0, 'YXZ'));
        assert.ok(way.distanceTo(want) < 1e-6, `gun ${n}: ${way.toArray()} for ${want.toArray()}`);
      }
      // Its muzzles: the furthest of it ahead, at rest, is there.
      let ahead = Infinity;
      triangles(side, {}, (a, b, c, part) => { if (part === barrels) ahead = Math.min(ahead, a.z, b.z, c.z); });
      for (const m of muzzles) assert.ok(Math.abs(m[2] - ahead) < 0.05, `${m[2]} ${ahead}`);
    });
    // No barrel turns into the ship it stands on, however far it turns: only the box its own gun is in holds any of it.
    ship.guns.forEach(({ hinge, yaw, pitch, muzzles }, n) => {
      const barrels = k.parts.findIndex((q) => q.on === k.parts.findIndex((o) => o.name === `turret${n}`)), within = (q, [x, y, z, a, b, c]) => Math.abs(q.x - x) < a && Math.abs(q.y - y) < b && Math.abs(q.z - z) < c, own = new THREE.Vector3(...hinge);
      const others = [...ship.solids.hull, ...ship.solids.flying].filter((box) => !within(own, box));
      for (let i = 0; i <= 12; i++) for (const lift of [Math.max(0, pitch[0]), pitch[0]]) {
        moves.set({ ...restState(), turrets: turned(yaw[0] + ((yaw[1] - yaw[0]) * i) / 12, lift) });
        for (const m of muzzles) for (const t of [0.7, 0.85, 1]) { const q = moves.carry(p.fromArray(hinge.map((v, c) => (c === 0 ? m[0] : v + (m[c] - v) * t))).divideScalar(UNIT), barrels).multiplyScalar(UNIT); for (const box of others) assert.ok(!within(q, box), `gun ${n}, ${i} of 12, ${lift}: ${q.toArray().map((v) => v.toFixed(1))} in ${box}`); }
      }
    });
  });

  test(`${side}: what can be shot off it comes away whole, and it may be wounded anywhere else`, () => {
    const { k, geometry } = drawn(side), names = k.parts.map((p) => p.name);
    for (const [target, { takes, at, wide }] of Object.entries(ship.targets)) for (const name of takes) {
      const piece = pieceOf(geometry, k.parts, names.indexOf(name));
      assert.ok(names.includes(name) && piece.attributes.position.count > 60, `${target}: ${name}`);
      const off = new THREE.Vector3(...k.parts[names.indexOf(name)].at).multiplyScalar(UNIT).distanceTo(new THREE.Vector3(...at));
      assert.ok(off <= wide, `${target}: its wound is ${off} from the hinge`);
    }
    for (const name of names) if (name) assert.ok(Object.values(ship.targets).some(({ takes }) => takes.includes(name)), `${name} is no target`);
    const places = placesOn(geometry.clone(), createRng(5), { parts: k.parts, unit: 3 });
    assert.ok(places.length >= WOUNDS);
  });

  test(`${side}: it stands clear on every landing ground, whichever way it faces, and its load drives out on it`, () => {
    let wide = 0;
    for (const act of [0.5, 0.75, 1]) triangles(side, { act }, (...p) => { for (const q of p.slice(0, 3)) wide = Math.max(wide, Math.hypot(q.x, q.z)); });
    assert.ok(wide < LEVEL, `${wide}`);
    for (const { id, x, z, r } of LANDINGS) {
      for (const [across] of ship.hold.places.three) assert.ok(Math.hypot(across, ship.hold.way.at(-1)[2]) < r, id);
      for (const [list, name] of [[SPOTS.map((s) => [s.x, s.z, s.r]), 'a gun'], [LOTS.map((l) => [l.x, l.z, 27]), 'a building'], [WALL.map(([a, b]) => [a, b, 8]), 'the wall']]) for (const [a, b, d] of list) assert.ok(Math.hypot(a - x, b - z) > wide + d, `${id}: ${name}`);
    }
  });
}

test('compact: its fans clear all that stands still through their whole tilt, turn by `spin`, and leave a torn socket', () => {
  const { k, moves, geometry } = drawn('compact'), axis = new Map();
  for (const name of ENGINES.compact) {
    const id = k.parts.findIndex((p) => p.name === name), [hx, hy, hz] = k.parts[id].at.map((v) => v * UNIT), out = Math.sign(hx);
    // How far each slice of it across the ship swings from the line it tilts about.
    const far = new Map();
    points('compact', { act: 0 }, 0.4, (p, part) => { if (named(k.parts, part) === name) { const c = Math.floor((p.x - hx) * out * 2); far.set(c, Math.max(far.get(c) ?? 0, Math.hypot(p.y - hy, p.z - hz))); } });
    axis.set(name, [hx, hy, hz, out, far]);
  }
  let near = Infinity, at = null;
  points('compact', { act: 0 }, 0.8, (p, part) => {
    if (part >= 0 && ENGINES.compact.includes(named(k.parts, part))) return;
    for (const [hx, hy, hz, out, far] of axis.values()) { const c = Math.floor((p.x - hx) * out * 2); if (c >= 3) for (const q of [c - 1, c, c + 1]) if (far.has(q)) { const gap = Math.hypot(p.y - hy, p.z - hz) - far.get(q); if (gap < near) [near, at] = [gap, p.toArray()]; } }
  });
  assert.ok(near > 0.3, `${near} at ${at}`);
  // Its blades: a part that rides on each ring, and goes round its middle without leaving it.
  const rotors = k.parts.filter((p) => ENGINES.compact.includes(k.parts[p.on]?.name));
  assert.equal(rotors.length, 4);
  for (const [spin, turn] of [[0, 0], [1.3, 1.3]]) for (const r of rotors) assert.ok(Math.abs(r.pose({ ...restState(), spin }).turn[2] - turn) < 1e-9);
  moves.set({ ...restState(), spin: 1.3 });
  // With it gone, more shows of its arm's end than a plain cap: lines torn off past where it hung.
  const [hx] = axis.get('fan');
  let torn = 0;
  const { position, part } = geometry.attributes;
  for (let v = 0; v < position.count; v++) if (part.getX(v) < 0 && position.getX(v) * UNIT > hx + 0.4 && Math.abs(position.getY(v) * UNIT - 0.5) < 2.5 && Math.abs(position.getZ(v) * UNIT - 15) < 2.5) torn++;
  assert.ok(torn > 12, `${torn}`);
});

test('compact: its cables are at the edges of its deck, and its deck hangs on them all the way down', () => {
  const { hold: { lift, places }, targets: { deck: { torn } } } = DROPSHIPS.compact, half = Math.max(...places.three.map(([x]) => x)) + 5.75; // past the widest that stands at its side
  for (const act of [0, 0.7, 1]) {
    const seen = new Set();
    points('compact', { act }, 1, (p, part) => { if (named(drawn('compact').k.parts, part) === 'deck' && p.y > 0 && p.y < 4) { assert.ok(Math.abs(p.x) > half, `${p.x}`); seen.add(`${Math.sign(p.x)} ${Math.round(p.z)}`); } });
    assert.ok(seen.size >= 8, `${act}: ${seen.size}`);
  }
  assert.ok(Math.abs(low('compact', 0, 'deck') - low('compact', 1, 'deck') - lift) < 1.2);
  // What it hung from stays on the ship: the winches, where its loss is seen.
  for (const [x, y, z] of torn) {
    let near = Infinity;
    points('compact', { act: 0 }, 1, (p, part) => { if (part < 0) near = Math.min(near, Math.hypot(p.x - x, p.y - y, p.z - z)); });
    assert.ok(near < 1.5, `${near}`);
  }
});
