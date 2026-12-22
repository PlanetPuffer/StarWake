// The Bastion's plan (see src/gen/capitalplan.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md §1 and
// "Built: PR 3"): the Hegemony's capital, about 900 long and bulky, a terraced fortress with armoured hangar bays on
// both flanks behind doors, a forge core glowing in a canyon at its heart and forward prongs; the same field names as
// the Meridian's, so whatever reads a capital's plan reads either.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BASTION, CAPITAL_PLANS, MERIDIAN } from '../src/gen/capitalplan.js';
import { hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { arena } from './simkit.js';

const hull = hullOf(BASTION);
const doors = hullOf({ solids: BASTION.doors });
const gapAt = (p, solids = hull.solids) => Math.min(...solids.map((s) => solidGap(s, p)));
const PLAYER_BUMP = arena().player.radius * 0.8; // the player's ship bumps hulls at 80% of its radius (world COLLIDE_SCALE)

test('the Bastion is the Hegemony\'s, 900 long, bulkier than the Meridian and nearly as wide', () => {
  assert.equal(CAPITAL_PLANS.bastion, BASTION);
  assert.equal(BASTION.side, 'hegemony');
  assert.equal(BASTION.design, 'bastion');
  const length = hull.max.z - hull.min.z;
  assert.ok(Math.abs(length - 900) < 1e-9, `length ${length}`);
  assert.equal(BASTION.length, 900);
  const wide = hull.max.x - hull.min.x, tall = hull.max.y - hull.min.y;
  assert.ok(wide >= 380 && wide <= 420, `${wide} across`);
  assert.ok(tall >= 250, `${tall} tall`);
  assert.ok(hull.solids.length <= 90, `${hull.solids.length} solids`);
  for (const k of ['solids', 'bays', 'engines', 'mounts', 'partMounts', 'guns', 'core', 'colors', 'sections', 'where', 'fireEvery']) assert.ok(k in BASTION && k in MERIDIAN, `both plans have ${k}`);
});

test('it is a terraced fortress: each terrace narrower than the one under it, stepping up from the keel to the citadel', () => {
  const at = (x, y, z) => gapAt(new Vector3(x, y, z));
  const z = -180; // the fore terraces
  // From the top down, a step out at every terrace: solid just inside each edge, open just outside it.
  const steps = BASTION.terraces;
  assert.ok(steps.length >= 3, `${steps.length} terraces`);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i].half > steps[i - 1].half, 'each lower terrace wider');
  for (const t of steps) {
    assert.ok(at(t.half - 2, t.top - 2, z) < 0, `terrace ${t.top} is solid inside its edge`);
    assert.ok(at(t.half + 2, t.top + 2, z) > 0, `terrace ${t.top} steps in above its edge`);
  }
  assert.ok(at(0, -100, 0) < 0, 'the keel steps down under it');
  for (let zz = -448; zz <= 448; zz += 4) assert.ok(gapAt(new Vector3(zz < -300 ? 85 : zz > 426 ? 26 : 0, -20, zz)) <= 0, `solid down its length at z ${zz}`);
});

test('not a wedge: it is as wide at its prongs and its stern as at its middle', () => {
  const widthAt = (z) => {
    let x = 250; // in from well outside to its outermost solid
    while (x > 0 && gapAt(new Vector3(x, -30, z)) > 0 && gapAt(new Vector3(x, 0, z)) > 0) x--;
    return x;
  };
  const prongs = widthAt(-420), middle = widthAt(-160), stern = widthAt(400);
  assert.ok(prongs >= 0.6 * middle && stern >= 0.55 * middle, `half-width ${prongs} at the prongs, ${middle} amidships, ${stern} at the stern`);
});

test('its forward prongs leave a slot between them to fly through, open above, below and ahead', () => {
  for (const [x, y, z] of [[0, -25, -440], [0, -25, -330], [0, 30, -380], [0, -80, -380]]) {
    const g = gapAt(new Vector3(x, y, z));
    assert.ok(g > PLAYER_BUMP + 10, `the slot at ${[x, y, z]} is clear by ${g.toFixed(1)}`);
  }
  assert.ok(gapAt(new Vector3(85, -25, -400)) < 0 && gapAt(new Vector3(-85, -25, -400)) < 0, 'the prongs themselves are solid');
});

test('its forge core sits at its heart in a canyon across its back, open to fly through from flank to flank', () => {
  const core = new Vector3(...BASTION.core);
  assert.ok(Math.abs(core.z) < 1e-9 && Math.abs(core.x) < 1e-9, 'amidships, on the centreline');
  assert.ok(BASTION.solids.some((s) => s.part === 'forge'), 'a forge solid');
  assert.ok(gapAt(core.clone().add(new Vector3(0, -4, 0))) < 0, 'the core is in the hull');
  for (let x = -120; x <= 120; x += 4) {
    const g = gapAt(new Vector3(x, 75, 0));
    assert.ok(g > PLAYER_BUMP + 10, `the canyon at x ${x} is clear by ${g.toFixed(1)}`);
  }
  // Fire that stops on the hull within 90 of the core strikes it (capitalfight.js CORE_REACH): the canyon's floor and walls.
  assert.ok(gapAt(core.clone().add(new Vector3(0, 30, 0))) > 0, 'open above the core');
});

test('its eight hangar bays, the Meridian\'s size, sit in armoured sponsons on both flanks, each a real opening behind its door', () => {
  assert.equal(BASTION.bays.length, 8);
  assert.equal(BASTION.doors.length, BASTION.bays.length, 'a door at every bay');
  assert.ok(BASTION.bays.some((b) => b.open[0] > 0) && BASTION.bays.some((b) => b.open[0] < 0), 'on both flanks');
  BASTION.bays.forEach((bay, i) => {
    assert.deepEqual(bay.half, MERIDIAN.bays[0].half);
    const c = new Vector3(...bay.center), open = new Vector3(...bay.open);
    for (let d = 0; d <= 80; d += 2) { // from deep inside, out through the opening and well clear, its door open
      const at = c.clone().addScaledVector(open, d);
      assert.ok(gapAt(at) > PLAYER_BUMP + 8, `bay ${i}: ${d} out is clear by ${gapAt(at).toFixed(1)}`);
    }
    assert.ok(gapAt(c.clone().addScaledVector(open, -(bay.half[0] + 4))) < 0, 'its back wall is solid');
    const mouth = c.clone().addScaledVector(open, bay.half[0] - 1);
    assert.ok(gapAt(mouth, doors.solids) < 0, `bay ${i}'s door shuts its mouth`);
    const door = BASTION.doors[i];
    assert.equal(door.door, i);
    for (const k of [1, 2]) assert.ok(door.half[k] >= bay.half[k], 'the door covers the whole opening');
  });
});

test('its engines sit at its stern, four of them', () => {
  assert.equal(BASTION.engines.length, 4);
  for (const e of BASTION.engines) assert.ok(Math.abs(e.pos[2] - hull.max.z) < 1e-9);
});

test('its main batteries are named mounts, each a solid turret with solid barrels; its point defence many and small', () => {
  const mains = BASTION.mounts.filter((m) => m.kind === 'main');
  assert.ok(mains.length >= 6, `${mains.length} main batteries`);
  for (const m of mains) {
    const turret = BASTION.solids.find((s) => s.mount === m.name && s.part === 'turret');
    const barrels = BASTION.solids.find((s) => s.mount === m.name && s.part === 'barrels');
    assert.ok(turret && barrels, `${m.name} has its turret and barrels as solids`);
    assert.ok(m.size >= 14 && 2 * barrels.half[2] >= 60, m.name);
    assert.ok(gapAt(new Vector3(...m.pos).addScaledVector(new Vector3(...m.up), -1)) < 0, `${m.name} stands on the hull`);
  }
  const pds = BASTION.mounts.filter((m) => m.kind === 'pd');
  assert.equal(pds.length, 12, `${pds.length} point-defence mounts`);
  for (const m of pds) assert.ok(m.size <= 7.2 && Math.abs(gapAt(new Vector3(...m.pos))) < 1, `${m.name} on the hull`);
  const names = BASTION.mounts.map((m) => m.name);
  assert.equal(new Set(names).size, names.length, 'every mount name unique');
});

test('a terrace battery stands on each sponson roof, naming the two bays whose doors it guards', () => {
  const terraces = BASTION.mounts.filter((m) => m.kind === 'terrace');
  assert.equal(terraces.length, BASTION.bays.length / 2);
  assert.ok(terraces.every((m) => m.doors.length === 2));
  BASTION.bays.forEach((bay, i) => {
    const t = terraces.find((m) => m.doors.includes(i));
    assert.ok(t, `bay ${i} has its battery`);
    assert.ok(t.pos[1] > bay.center[1] + bay.half[1], 'above it');
    assert.ok(Math.abs(t.pos[2] - bay.center[2]) < 50 && Math.sign(t.pos[0]) === Math.sign(bay.open[0]), 'over it');
    assert.ok(Math.abs(gapAt(new Vector3(...t.pos))) < 1, 'on the roof');
    assert.deepEqual(t.up, [0, 1, 0]);
  });
});

test('its broadside spots are on its flank and its core inside the hull, as the fleet fight reads them', () => {
  assert.equal(BASTION.guns.length, 4);
  for (const [x, y, z] of BASTION.guns) {
    assert.ok(gapAt(new Vector3(x - 2, y, z)) < 0, `the gun at ${[x, y, z]} is on the hull`);
    for (const dz of [-30, 0, 30]) assert.ok(gapAt(new Vector3(0, y, z + dz)) < 0, 'its centreline point is inside');
  }
});
