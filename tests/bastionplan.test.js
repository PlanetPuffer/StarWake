// The Bastion's plan (see src/gen/capitalplan.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md §1 and
// "Built: PR 3"): the Hegemony's capital, about 900 long and bulky, an ironclad with armoured hangar bays on
// both flanks behind doors, a forge core glowing in a cleft across its back and a bow in three steps
// (docs/superpowers/specs/2026-12-24-capital-look-design.md); the same field names as
// the Meridian's, so whatever reads a capital's plan reads either.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { BASTION, CAPITAL_PLANS, MERIDIAN } from '../src/gen/capitalplan.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { hullOf, hullPoint, shipHit } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { partFor } from '../src/sim/fleetjobs.js';
import { solidGap } from '../src/sim/solids.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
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
  assert.ok(hull.solids.length <= 180, `${hull.solids.length} solids`); // sloped blocks, their bays cut out of them: twice its boxes before
  for (const k of ['solids', 'bays', 'engines', 'mounts', 'partMounts', 'guns', 'core', 'colors', 'sections', 'fireEvery']) assert.ok(k in BASTION && k in MERIDIAN, `both plans have ${k}`);
});

/** The top (`way` 1) or the foot (-1) of the ship at `x`, `z`. */
const edgeAt = (x, z, way) => { let y = way * 400; while (Math.abs(y) > 0.5 && gapAt(new Vector3(x, y, z)) > 0) y -= way * 0.5; return y; };

test('it steps up from its bow to its castle: three broad steps, the roof, the castle over them all; a keel deep under it', () => {
  const [low, middle, high] = [-390, -320, -245].map((z) => edgeAt(45, z, 1)), roof = edgeAt(20, -90, 1), castle = edgeAt(20, 260, 1);
  for (const [a, b] of [[low, middle], [middle, high], [high, roof]]) assert.ok(b > a + 8, `a step from ${a} to ${b}`);
  assert.ok(castle > roof + 100, `the castle at ${castle}`);
  for (const z of [-300, 0, 200]) assert.ok(edgeAt(0, z, -1) < -140, `its keel at ${z}`);
  for (let z = -444; z <= 444; z += 4) assert.ok(gapAt(new Vector3(z > 424 ? 26 : 0, -20, z)) <= 0, `solid down its length at z ${z}`);
});

test('not a wedge: it is as wide at its bow and its stern as at its middle', () => {
  const widthAt = (z) => {
    let x = 250; // in from well outside to its outermost solid
    while (x > 0 && gapAt(new Vector3(x, -30, z)) > 0 && gapAt(new Vector3(x, 0, z)) > 0) x--;
    return x;
  };
  const bow = widthAt(-420), middle = widthAt(-160), stern = widthAt(400);
  assert.ok(bow >= 0.6 * middle && stern >= 0.55 * middle, `half-width ${bow} at the bow, ${middle} amidships, ${stern} at the stern`);
});

test('its forge core sits at its heart in a cleft across its back, open to fly through from flank to flank between its claws', () => {
  const core = new Vector3(...BASTION.core);
  assert.ok(Math.abs(core.z) < 1e-9 && Math.abs(core.x) < 1e-9, 'amidships, on the centreline');
  assert.ok(BASTION.solids.some((s) => s.part === 'forge'), 'a forge solid');
  assert.ok(gapAt(core.clone().add(new Vector3(0, -4, 0))) < 0, 'the core is in the hull');
  for (let x = -160; x <= 160; x += 4) {
    const g = gapAt(new Vector3(x, 75, 18));
    assert.ok(g > PLAYER_BUMP + 10, `the cleft at x ${x} is clear by ${g.toFixed(1)}`);
  }
  for (let y = 60; y <= 200; y += 4) assert.ok(gapAt(new Vector3(0, y, 0)) > PLAYER_BUMP + 10, `open above the core at ${y}`);
});

test('a dive at the forge from over either flank meets nothing: over its short middle claws, with room to stray', () => {
  for (const s of [1, -1]) for (const [y, z] of [[120, -20], [120, 0], [100, 0], [150, 20], [205, 0]]) for (let t = 0; t <= 0.72; t += 0.01) {
    const p = new Vector3(s * 210, y, z).lerp(new Vector3(...BASTION.core), t), g = gapAt(p);
    assert.ok(g > PLAYER_BUMP + 6, `from ${y} up and ${z} along, clear by ${g.toFixed(1)} at ${p.toArray().map(Math.round)}`);
  }
});

test('every gap seen in it can be flown: between its stacks, either side of its castle, under its shelves and beside its keel', () => {
  const lanes = { stacks: [[0, 160, 60], [0, 160, 148]], castle: [[95, 150, 100], [95, 150, 400]], shelf: [[176, -24, -200], [176, -24, 210]], keel: [[85, -125, -100], [85, -125, 380]] };
  for (const [name, [a, b]] of Object.entries(lanes)) for (const s of [1, -1]) for (let t = 0; t <= 1; t += 0.02) {
    const p = new Vector3(...a).lerp(new Vector3(...b), t);
    p.x *= s;
    assert.ok(gapAt(p) > PLAYER_BUMP + 4, `${name} at ${p.toArray().map(Math.round)}: clear by ${gapAt(p).toFixed(1)}`);
  }
});

test('its eight hangar bays, the Meridian\'s size, sit in both flanks under their shelves, each a real opening behind its door', () => {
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
    assert.ok(m.size >= 14 && 2 * barrels.half[2] >= 45, m.name);
    assert.ok(gapAt(new Vector3(...m.pos).addScaledVector(new Vector3(...m.up), -1)) < 0, `${m.name} stands on the hull`);
  }
  const pds = BASTION.mounts.filter((m) => m.kind === 'pd');
  assert.equal(pds.length, 12, `${pds.length} point-defence mounts`);
  for (const m of pds) assert.ok(m.size <= 7.2 && Math.abs(gapAt(new Vector3(...m.pos))) < 1, `${m.name} on the hull`);
  const names = BASTION.mounts.map((m) => m.name);
  assert.equal(new Set(names).size, names.length, 'every mount name unique');
});

test('a terrace battery stands on the shelf over each two bays, naming the two bays whose doors it guards', () => {
  const terraces = BASTION.mounts.filter((m) => m.kind === 'terrace');
  assert.equal(terraces.length, BASTION.bays.length / 2);
  assert.ok(terraces.every((m) => m.doors.length === 2));
  BASTION.bays.forEach((bay, i) => {
    const t = terraces.find((m) => m.doors.includes(i));
    assert.ok(t, `bay ${i} has its battery`);
    assert.ok(t.pos[1] > bay.center[1] + bay.half[1], 'above it');
    assert.ok(Math.abs(t.pos[2] - bay.center[2]) < 50 && Math.sign(t.pos[0]) === Math.sign(bay.open[0]), 'over it');
    assert.ok(Math.abs(gapAt(new Vector3(...t.pos))) < 1, 'on the roof');
    assert.ok(t.up[1] > 0.95 && Math.sign(t.up[0]) === Math.sign(bay.open[0]), 'upright, leaning out');
  });
});
test('its fire control and its coolant are in plain sight, and in a gun\'s: each from where a pilot comes by it, 300 off', () => {
  const still = { hull, radius: hull.reach, flight: { position: new Vector3(), quaternion: new Quaternion() } }, n = 1200;
  const from = { over: (d) => d.y > 0.7, astern: (d) => d.z > 0.7, ahead: (d) => d.z < -0.7, under: (d) => d.y < -0.7 }; // the ways it is hunted from
  for (const m of BASTION.partMounts.filter((p) => p.kind === 'firenode' || p.kind === 'coolant')) {
    const at = new Vector3(...m.pos), seen = Object.fromEntries(Object.keys(from).map((k) => [k, { all: 0, clear: 0 }]));
    let clear = 0;
    for (let i = 0; i < n; i++) { // evenly all round it
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = new Vector3(r * Math.cos(a), y, r * Math.sin(a));
      const hit = shipHit(still, at.clone().addScaledVector(d, 300), at.clone().addScaledVector(d, ROLE_RADIUS[m.kind][0] + 2), 0.7, 1) === null;
      clear += hit;
      for (const [k, is] of Object.entries(from)) if (is(d)) { seen[k].all++; seen[k].clear += hit; }
    }
    const best = Math.max(...Object.values(seen).map((s) => s.clear / s.all)), name = `${m.kind} at ${m.pos.map(Math.round)}`;
    assert.ok(clear / n > 1 / 6, `${name}: ${(clear / n).toFixed(2)} of the ways to it are clear`);
    assert.ok(best > 0.5, `${name}: from its best side ${best.toFixed(2)} are`);
  }
});

// A repair in a battle mends no small gun, and with nothing else broken none is sold, a patch neither (see sim/battlerepairs.js): so what a
// bombing run goes for first must be a gun one mends. It goes for the nearest gun that faces it, or fire-control node (sim/fleetjobs.js partFor).
test('a bombing run on its way in from the other capital, on either flank of its fore half, goes for a terrace battery first, not a small gun', () => {
  const sim = battleSector({ side: 'hegemony', rival: 'compact' });
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  const { ours } = capitalsOf(sim), first = (...from) => partFor('bomb', ours, hullPoint(ours, new Vector3(...from), new Vector3()), () => true).role;
  for (const side of [1, -1]) for (const x of [900, 1300, 1700]) for (const y of [-40, 0, 40, 150]) for (const z of [-400, -300, -200, -100]) {
    assert.equal(first(side * x, y, z), 'terracegun', `from ${side * x}, ${y}, ${z}`);
  }
});

test('its broadside spots are on its flank and its core inside the hull, as the fleet fight reads them', () => {
  assert.equal(BASTION.guns.length, 4);
  for (const [x, y, z] of BASTION.guns) {
    assert.ok(gapAt(new Vector3(x - 2, y, z)) < 0, `the gun at ${[x, y, z]} is on the hull`);
    for (const dz of [-30, 0, 30]) assert.ok(gapAt(new Vector3(0, y, z + dz)) < 0, 'its centreline point is inside');
  }
});
test('the hull still hides some of its small guns from a ship close in: the shot meets it on the way', () => {
  // Less than the old ship gave, accepted until it is tuned (see the capital look spec's open list): a floor only.
  const still = { hull, radius: hull.reach, flight: { position: new Vector3(), quaternion: new Quaternion() } }, n = 600;
  let all = 0, hidden = 0, most = 0;
  for (const m of BASTION.mounts.filter((p) => p.kind === 'pd')) {
    const up = new Vector3(...m.up), muzzle = new Vector3(...m.pos).addScaledVector(up, m.size + 1);
    let ways = 0, blocked = 0;
    for (let i = 0; i < n; i++) { // every way above its deck, 150 off
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = new Vector3(r * Math.cos(a), y, r * Math.sin(a));
      if (d.dot(up) <= 0) continue;
      ways++;
      blocked += shipHit(still, muzzle, new Vector3(...m.pos).addScaledVector(d, 150), 0.7, 1) !== null;
    }
    all += ways;
    hidden += blocked;
    most = Math.max(most, blocked / ways);
  }
  assert.ok(hidden / all > 0.18, `${(hidden / all).toFixed(2)} of the ways to them are shielded`);
  assert.ok(most > 0.25, `the best hidden from ${most.toFixed(2)}`);
});
