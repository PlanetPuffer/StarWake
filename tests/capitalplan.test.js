// The Meridian carrier's plan (see src/gen/talonplan.js and docs/superpowers/specs/2026-12-24-capital-look-design.md): the
// Compact's capital, about 900 long, a blunt prow and three shells of armour lying one over the next up to its bridge, their
// fellows under the hull, a gallery of hangar slots down each flank between them that a ship can fly into, big main
// batteries with solid barrels and many small point-defence mounts at named mount points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { PIECES, pieceAt } from '../src/gen/talonplan.js';
import { MERIDIAN, CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { hullOf, shipHit } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { arena } from './simkit.js';

const hull = hullOf(MERIDIAN);
const gapAt = (p) => Math.min(...hull.solids.map((s) => solidGap(s, p)));
const still = { hull, radius: hull.reach, flight: { position: new Vector3(), quaternion: new Quaternion() } };
const PLAYER_BUMP = arena().player.radius * 0.8; // the player's ship bumps hulls at 80% of its radius (world COLLIDE_SCALE)

test('the Meridian carrier is 900 long, the Compact\'s, nearly four times the Ironmaw (about 240), and as tall as it is wide', () => {
  assert.equal(CAPITAL_PLANS.meridian, MERIDIAN);
  assert.equal(MERIDIAN.side, 'compact');
  const length = hull.max.z - hull.min.z, wide = hull.max.x - hull.min.x, tall = hull.max.y - hull.min.y;
  assert.ok(Math.abs(length - 900) < 1e-9, `length ${length}`);
  assert.equal(MERIDIAN.length, 900);
  assert.ok(wide > 370 && wide < 400, `${wide} wide`);
  assert.ok(tall > 360 && tall < 420, `${tall} tall`);
  assert.ok(hull.solids.length <= 230, `${hull.solids.length} solids`);
});

test('it is solid down its length, and steps up over its bow, its waist and its stern: each shell higher and wider than the last', () => {
  for (let z = -440; z <= 430; z += 2) assert.ok(gapAt(new Vector3(0, 0, z)) <= 0, `its middle at z ${z}`);
  /** How high and how wide its hull stands at `z`, its guns apart. */
  const plate = hullOf({ solids: MERIDIAN.solids.filter((s) => s.part === 'shell') });
  const at = (z) => [250 * (1 - shipHit({ ...still, hull: plate, radius: plate.reach }, new Vector3(30, 250, z), new Vector3(30, 0, z), 0, 1)), 250 * (1 - shipHit({ ...still, hull: plate, radius: plate.reach }, new Vector3(250, 45, z), new Vector3(0, 45, z), 0, 1))];
  const [bow, waist, stern] = [-120, 60, 300].map(at);
  assert.ok(waist[0] > bow[0] + 15 && stern[0] > waist[0] + 15, `${bow[0]}, ${waist[0]}, ${stern[0]} high`);
  assert.ok(waist[1] > bow[1] + 15 && stern[1] > waist[1] + 15, `${bow[1]}, ${waist[1]}, ${stern[1]} wide`);
});

test('every solid is of one of its pieces, and each shell comes away whole: its plates, its wells and its lips', () => {
  for (const s of MERIDIAN.solids) assert.ok(PIECES.includes(s.piece), `${s.part} at ${s.center}`);
  assert.deepEqual(MERIDIAN.shells.map((s) => s.piece), ['shell1', 'shell2', 'shell3']);
  for (const { piece, coupling } of MERIDIAN.shells) {
    const own = MERIDIAN.solids.filter((s) => s.piece === piece);
    for (const { pos } of MERIDIAN.partMounts.filter((m) => m.kind === 'emitter' && Math.abs(m.pos[2] - coupling.pos[2]) < 90)) assert.ok(own.some((s) => solidGap(hullOf({ solids: [s] }).solids[0], new Vector3(...pos)) < 4), `${piece}'s emitter at ${pos} stands on it`);
    assert.equal(pieceAt(coupling.pos), piece, 'its coupling hangs on it');
  }
});

test('no crevice of its hull holds a ship: wherever one fits against it there are three ways straight out at the least', () => {
  const ROOM = 2.3, STEP = 5, CELL = 40, near = new Map(), p = new Vector3(), at = new Vector3(), { solids, min, max } = hull; // 2.3: a ship's reach against a hull
  /** How far off the hull `q` is, no more than 12: of the solids near its cell alone. */
  const gap = (q) => {
    const c = q.toArray().map((v) => Math.round(v / CELL)), key = c.join();
    if (!near.has(key)) { const mid = new Vector3(...c).multiplyScalar(CELL); near.set(key, solids.filter((s) => solidGap(s, mid) < 12 + CELL * 0.87)); }
    return near.get(key).reduce((g, s) => Math.min(g, solidGap(s, q)), 12);
  };
  const ways = Array.from({ length: 60 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 60, a = i * 2.39996, r = Math.sqrt(1 - y * y); return new Vector3(r * Math.cos(a), y, r * Math.sin(a)); });
  const caught = [];
  let fit = 0;
  for (let x = 0; x <= max.x + 10; x += STEP) for (let y = min.y - 10; y <= max.y + 10; y += STEP) for (let z = min.z - 10; z <= max.z + 10; z += STEP) { // its other flank is the same
    const room = gap(p.set(x, y, z));
    if (room < ROOM || room > 9) continue;
    fit++;
    let out = 0;
    for (const way of ways) {
      let clear = true;
      for (let d = 4; clear && d <= 60; d += 4) clear = gap(at.copy(p).addScaledVector(way, d)) >= ROOM;
      if (clear && ++out > 2) break;
    }
    if (out < 3) caught.push(p.toArray().map(Math.round));
  }
  assert.ok(fit > 20000, `${fit} places against it`);
  assert.ok(caught.length === 0, `${caught.length}: ${caught.slice(0, 40).join(' | ')}`);
});

test('each slot under its shells\' lips is one to fly down from bow to stern, on both flanks', () => {
  for (const s of [1, -1]) for (let z = -430; z <= 430; z += 5) {
    const i = Math.max(0, MERIDIAN.lane.findLastIndex((p) => p[2] <= z)), [a, b] = [MERIDIAN.lane[Math.min(i, MERIDIAN.lane.length - 2)], MERIDIAN.lane[Math.min(i + 1, MERIDIAN.lane.length - 1)]];
    const t = Math.min(1, Math.max(0, (z - a[2]) / (b[2] - a[2]))), at = new Vector3(s * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, z);
    assert.ok(gapAt(at) >= 20, `${at.toArray().map(Math.round)} is clear by ${gapAt(at).toFixed(1)}`);
  }
});

test('its eight hangar slots, 40 long, 36 tall and 32 deep, are real openings a player ship flies straight into', () => {
  assert.equal(MERIDIAN.bays.length, 8);
  assert.ok(MERIDIAN.bays.some((b) => b.open[0] > 0) && MERIDIAN.bays.some((b) => b.open[0] < 0), 'on both flanks');
  for (const bay of MERIDIAN.bays) {
    assert.deepEqual(bay.half, [16, 18, 20]);
    const c = new Vector3(...bay.center), open = new Vector3(...bay.open);
    assert.ok(Math.abs(c.x) + bay.half[0] === 81, 'open at the flank');
    for (let d = 0; d <= 160; d += 2) { // from deep inside, out through the opening, between the lips and well clear
      const at = c.clone().addScaledVector(open, d);
      assert.ok(gapAt(at) > PLAYER_BUMP + 8, `bay at ${bay.center}: ${d} out is clear by ${gapAt(at).toFixed(1)}`);
    }
    assert.ok(gapAt(c.clone().addScaledVector(open, -(bay.half[0] + 4))) < 0, 'its back wall is solid');
  }
});

test('its engines sit at its stern, its nose is a blunt stem, not a wedge', () => {
  assert.equal(MERIDIAN.engines.length, 3);
  for (const e of MERIDIAN.engines) assert.ok(Math.abs(e.pos[2] - hull.max.z) < 1e-9);
  const stem = MERIDIAN.solids.filter((s) => s.part === 'prow' && s.center[2] < -440);
  assert.ok(stem.length > 0 && gapAt(new Vector3(0, 20, -445)) < 0 && gapAt(new Vector3(0, -25, -445)) < 0, 'upright at its very end');
});

test('its main batteries are named mounts, each a solid turret with solid barrels far longer than any boss gun', () => {
  const mains = MERIDIAN.mounts.filter((m) => m.kind === 'main');
  assert.equal(mains.length, 6);
  assert.ok(mains.filter((m) => m.up[1] < 0).length === 2, 'two of them under its keel');
  for (const m of mains) {
    const turret = MERIDIAN.solids.find((s) => s.mount === m.name && s.part === 'turret');
    const barrels = MERIDIAN.solids.find((s) => s.mount === m.name && s.part === 'barrels');
    assert.ok(turret && barrels, `${m.name} has its turret and barrels as solids`);
    assert.ok(m.size >= 14, `${m.name}'s housing is ${m.size} round`);
    assert.ok(2 * barrels.half[2] >= 60, `${m.name}'s barrels are ${2 * barrels.half[2]} long`);
    const up = new Vector3(...m.up), aim = new Vector3(...m.aim);
    assert.ok(Math.abs(up.length() - 1) < 1e-9 && Math.abs(aim.length() - 1) < 1e-9 && Math.abs(up.dot(aim)) < 1e-9);
    assert.ok(gapAt(new Vector3(...m.pos).addScaledVector(up, -1)) < 0, `${m.name} stands on the hull`);
  }
});

test('its point-defence mounts are eighteen, small beside its mains, named, and sit on the hull\'s surface', () => {
  const pds = MERIDIAN.mounts.filter((m) => m.kind === 'pd');
  assert.equal(pds.length, 18, `${pds.length} point-defence mounts`);
  for (const m of pds) {
    assert.ok(m.size <= 7.2, `${m.name} is ${m.size} round`);
    const at = new Vector3(...m.pos);
    assert.ok(Math.abs(gapAt(at)) < 1, `${m.name} at ${m.pos} is ${gapAt(at).toFixed(2)} off the hull`);
  }
  const names = MERIDIAN.mounts.map((m) => m.name);
  assert.equal(new Set(names).size, names.length, 'every mount name unique');
});

test('no small gun is blind: where its shots start, over it, is clear of the hull, and so is the way it faces', () => {
  for (const m of MERIDIAN.mounts.filter((p) => p.kind === 'pd')) {
    const at = new Vector3(...m.pos), up = new Vector3(...m.up);
    assert.equal(shipHit(still, at.clone().addScaledVector(up, 4), at.clone().addScaledVector(up, 250), 0.6, 1), null, m.name); // 4: world.js COVER_MUZZLE
  }
});
