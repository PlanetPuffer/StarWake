// What moves round a capital ship (see src/render/capitaltraffic.js and the living capitals design): its lanes keep clear
// of the hull and the landing spot, it does what §4 says as the ship's state changes, it keeps out of your way, it stays
// within its budget with no draw of its own, and it is show only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { createCapital } from '../src/sim/capital.js';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { buildCapitalMesh } from '../src/render/capital.js';
import { boxBatch, lifeUniforms, scatter } from '../src/render/capitallife.js';
import {
  CLEAR_OFF, CRAFT_CLEAR, CRAFT_LAMP, CRAFT_NEAR, CRAFT_VERTEX, CRAFT_LIGHTS, FLYING, MAX_CRAFT, createTraffic, craftItems, craftLamps, craftPose, layTraffic, poseItem,
} from '../src/render/capitaltraffic.js';

const PLANS = [MERIDIAN, BASTION];

/** Each item's own vertices, in its frame. */
function boxes(plan, high = true) {
  const batch = boxBatch(), by = new Map();
  layTraffic(batch, plan, high);
  for (const g of batch.out) {
    const i = -1 - g.attributes.aBay.getY(0);
    if (!by.has(i)) by.set(i, []);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) by.get(i).push(new THREE.Vector3().fromBufferAttribute(p, k));
  }
  return by;
}

/** Whether `p` is inside the turret that stands on a point-defence or terrace mount of `plan` (drawn, not solid). */
function inTurret(plan, p) {
  return plan.mounts.filter((m) => m.kind !== 'main').find((m) => {
    const up = new THREE.Vector3(...m.up), rel = p.clone().sub(new THREE.Vector3(...m.pos)), h = rel.dot(up);
    return h > 0 && h < 1.5 * m.size && rel.addScaledVector(up, -h).length() < m.size;
  });
}

/** `v`, in an item's frame, where `pose` has it. */
function posed(v, pose) {
  const side = new THREE.Vector3().crossVectors(pose.up, pose.ahead);
  return pose.at.clone().addScaledVector(side, v.x).addScaledVector(pose.up, v.y).addScaledVector(pose.ahead, v.z);
}

/** Every item's every vertex, sampled through its round, to `seen(item, point, pose)`. */
function rounds(plan, seen) {
  const own = boxes(plan), pose = craftPose();
  craftItems(plan).forEach((item, i) => {
    const period = item.route?.period ?? (item.ring ? (2 * Math.PI * item.ring.radius) / item.ring.speed : 1);
    for (let t = 0; t < period; t += 0.25) {
      poseItem(item, t, pose);
      if (pose.scale > 0) for (const v of own.get(i)) seen(item, posed(v, pose), pose);
    }
  });
}

test('nothing of its traffic ever enters a solid: not a craft on its lane, a tram on its ring, a crane or a crew', () => {
  for (const plan of PLANS) {
    const ship = { hull: hullOf(plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
    let worst = null;
    rounds(plan, (item, p) => {
      const gap = hullGap(ship, p);
      if (gap <= 0 && (!worst || gap < worst.gap)) worst = { gap, kind: item.kind, at: p.toArray().map(Math.round) };
    });
    assert.equal(worst, null, `${plan.name}: ${JSON.stringify(worst)}`);
  }
});

test('nothing of its traffic passes through a turret, and the cars of a tram never run into each other', () => {
  for (const plan of PLANS) {
    rounds(plan, (item, p) => assert.equal(inTurret(plan, p)?.name, undefined, `${plan.name}: a ${item.kind} at ${p.toArray().map(Math.round)}`));
    const trams = craftItems(plan).filter((c) => c.kind === 'tram'), a = craftPose(), b = craftPose();
    for (let t = 0; t < 200; t += 0.25) {
      for (let i = 0; i < trams.length; i += 2) {
        poseItem(trams[i], t, a);
        poseItem(trams[i + 1], t, b);
        assert.ok(a.at.distanceTo(b.at) > 4.5, `tram ${i} at ${t} s: ${a.at.distanceTo(b.at).toFixed(1)}`);
      }
    }
  }
});

test('a shuttle goes into a bay over the landing spot, never onto it, and no crew stands on a gun', () => {
  let inside = 0;
  rounds(MERIDIAN, (item, p) => {
    for (const bay of MERIDIAN.bays) {
      const [cx, cy, cz] = bay.center, [hx, hy, hz] = bay.half, d = bay.open[0] * (p.x - cx) + hx;
      if (Math.abs(p.z - cz) >= hz || Math.abs(p.y - cy) >= hy || d <= 0 || d >= 2 * hx) continue;
      inside++;
      const over = p.y - (cy - hy);
      assert.ok(!(d > 4 && over > 2.1 && over < 10 && Math.abs(p.z - cz) < 8), `${item.kind} on the landing spot`);
    }
  });
  assert.ok(inside > 0, 'some go in');
  for (const plan of PLANS) {
    for (const item of craftItems(plan).filter((c) => c.kind === 'crew')) {
      for (const m of plan.mounts) assert.ok(Math.hypot(...m.pos.map((v, k) => v - item.site.at[k])) > m.size + 8, `${plan.name}: a crew by ${m.name}`);
    }
  }
});

test('what flies is small and slow, lit white, amber or green, and painted no red', () => {
  const lights = new Set(Object.values(CRAFT_LIGHTS));
  for (const plan of PLANS) {
    const own = boxes(plan);
    craftItems(plan).forEach((item, i) => {
      if (item.route) assert.ok(item.route.speed <= 12, `${item.kind} at ${item.route.speed}`);
      if (!['shuttle', 'barge'].includes(item.kind)) return; // a tug is 3 long, its container 4, over 8 with the tow
      const z = own.get(i).map((v) => v.z);
      assert.ok(Math.max(...z) - Math.min(...z) < 5, `${item.kind} under 5 long`);
    });
    for (const l of craftLamps(plan, true, scatter)) if (l.kind !== CRAFT_LAMP.steam) assert.ok(lights.has(l.color), l.color.toString(16));
  }
});

/** Your capital of `plan` at rest at the origin, you far off, with its traffic and the uniforms it writes. */
function scene(plan = MERIDIAN) {
  const cap = createCapital(1, plan, new THREE.Vector3(), new THREE.Quaternion());
  cap.arrival = 0;
  const player = { alive: true, arrival: 0, side: cap.side, landing: null, flight: { position: new THREE.Vector3(0, 900, 0) } };
  const sim = { time: 0, enemies: [], wing: [], player, plan: { star: { pos: [0, 9000, 0] } } };
  const uniforms = lifeUniforms(plan, cap.hull), traffic = createTraffic(cap, uniforms);
  const pass = (seconds, state = 'rest', dt = 0.1) => { for (let t = 0; t < seconds - 1e-9; t += dt) { sim.time += dt; traffic.step(sim, state, dt); } };
  const read = () => traffic.items.map((item, i) => {
    const at = uniforms.uCraftAt.value[i], ahead = uniforms.uCraftAhead.value[i];
    return { item, i, at: new THREE.Vector3(at.x, at.y, at.z), size: at.w, light: ahead.w };
  });
  return { cap, sim, uniforms, traffic, pass, read };
}

const shown = (rows, kind) => rows.filter((r) => r.item.kind === kind && r.size > 0);

test('at rest it is all out; at battle stations what flies and the crews are gone and the trams and cranes stand dark', () => {
  for (const plan of PLANS) {
    const { pass, read } = scene(plan);
    pass(2 * CLEAR_OFF);
    for (const kind of new Set(craftItems(plan).map((c) => c.kind))) assert.ok(shown(read(), kind).length > 0, `${plan.name}: no ${kind} at rest`);
    pass(2 * CLEAR_OFF, 'stations');
    const rows = read(), stood = rows.map((r) => r.at.toArray().join());
    for (const r of rows) {
      if (FLYING.has(r.item.kind) || r.item.kind === 'crew') assert.equal(r.size, 0, `${r.item.kind} still out`);
      else assert.equal(r.size, 1, `${r.item.kind} is part of the ship`);
      assert.equal(r.light, 0);
    }
    pass(3, 'stations');
    assert.deepEqual(read().map((r) => r.at.toArray().join()).filter((_, i) => !FLYING.has(rows[i].item.kind)), stood.filter((_, i) => !FLYING.has(rows[i].item.kind)), 'stood still');
  }
});

test('it clears off drawing away from the hull, not at a snap', () => {
  const { pass, read } = scene();
  pass(3);
  const before = shown(read(), 'tug');
  pass(CLEAR_OFF / 2, 'stations');
  for (const r of shown(read(), 'tug')) {
    assert.ok(r.size > 0.2 && r.size < 0.8, `${r.size}`);
    assert.ok(Math.abs(r.at.x) > Math.abs(before.find((b) => b.i === r.i).at.x) + 5);
  }
});

test('crippled, falling or still arriving, a ship has none', () => {
  for (const plan of PLANS) for (const state of ['crippled', 'falling', 'arriving']) {
    const { cap, pass, read, uniforms } = scene(plan);
    pass(3);
    if (state === 'arriving') cap.arrival = 1;
    pass(2 * CLEAR_OFF, state === 'arriving' ? 'rest' : state);
    for (const r of read()) assert.equal(r.size, 0, `${state}: ${r.item.kind}`);
    assert.equal(uniforms.uSteam.value, 0);
  }
});

test('on watch the crews go in and what flies keeps to the far side from the nearest enemy', () => {
  for (const enemySide of [1, -1]) {
    const { sim, pass, read } = scene();
    // 750 off its hull, well over 900 from its middle: still the side it is on.
    sim.enemies.push({ alive: true, arrival: 0, side: 'hegemony', flight: { position: new THREE.Vector3(enemySide * 850, 0, 600) } });
    pass(3 * CLEAR_OFF, 'watch');
    const rows = read(), flying = rows.filter((r) => FLYING.has(r.item.kind) && r.size > 0);
    assert.equal(shown(rows, 'crew').length, 0);
    assert.ok(flying.length > 0);
    for (const r of flying) assert.equal(r.item.side, -enemySide);
  }
});

test('traffic does not flap from flank to flank with two enemies trading places as the nearest', () => {
  const { sim, pass, read } = scene();
  const at = (x) => ({ alive: true, arrival: 0, side: 'hegemony', flight: { position: new THREE.Vector3(x, 0, 0) } });
  sim.enemies.push(at(500), at(-510));
  const tug = () => read().find((r) => r.item.kind === 'tug');
  let turns = 0, last = 0, way = 0;
  for (let k = 0; k < 600; k++) {
    if (k % 20 === 0) for (const e of sim.enemies) e.flight.position.x -= Math.sign(e.flight.position.x) * (k % 40 ? 20 : -20);
    pass(0.1, 'watch');
    const now = Math.sign(tug().size - last);
    if (now && way && now !== way) turns++;
    way = now || way;
    last = tug().size;
  }
  assert.ok(turns <= 12, `${turns} turns in a minute`);
});

test('flown at, a craft gets out of the way no faster than anything flies, and is never put into the hull', () => {
  for (const plan of PLANS) for (const speed of [60, 150]) for (const offset of [1.5, 8]) {
    for (const index of craftItems(plan).map((c, i) => [c, i]).filter(([c]) => FLYING.has(c.kind)).map(([, i]) => i)) {
      const { sim, pass, read, cap } = scene(plan), ship = { hull: cap.hull, flight: cap.flight };
      pass(20);
      const from = read()[index];
      if (from.size < 1) continue;
      const way = new THREE.Vector3(0, 0, -1);
      sim.player.flight.position.copy(from.at).add(new THREE.Vector3(offset, 0, 150));
      sim.player.flight.velocity = way.clone().multiplyScalar(speed);
      let last = from, worst = 0, near = 0;
      for (let k = 0; k < (300 / speed) * 60; k++) {
        sim.player.flight.position.addScaledVector(way, speed / 60);
        pass(1 / 60, 'rest', 1 / 60);
        const now = read()[index];
        if (now.size > 0 && last.size > 0) worst = Math.max(worst, now.at.distanceTo(last.at) * 60);
        if (now.size > 0.5 && now.at.distanceTo(sim.player.flight.position) < CRAFT_NEAR) near++;
        if (now.size > 0) assert.ok(hullGap(ship, now.at) > 0, `${plan.name}: ${from.item.kind} ${index} in the hull`);
        last = now;
      }
      assert.ok(worst < 55, `${plan.name}: ${from.item.kind} ${index} at ${worst.toFixed(0)} u/s`);
      assert.ok(near <= 12, `${plan.name}: ${from.item.kind} ${index} on your nose for ${near} frames at ${speed}`);
    }
  }
});

test('a craft slides out of your way, and a crew you come close to goes in', () => {
  const { sim, pass, read } = scene();
  pass(3);
  const tug = shown(read(), 'tug')[0];
  sim.player.flight.position.copy(tug.at).add(new THREE.Vector3(0, 6, 0));
  pass(2 * CLEAR_OFF);
  const after = read(), now = after[tug.i];
  assert.ok(now.size === 0 || now.at.distanceTo(sim.player.flight.position) >= CRAFT_CLEAR - 2, `${now.at.distanceTo(sim.player.flight.position)}`);
  const crew = after.find((r) => r.item.kind === 'crew');
  sim.player.flight.position.copy(crew.at).add(new THREE.Vector3(0, 10, 0));
  pass(2 * CLEAR_OFF);
  assert.equal(read()[crew.i].size, 0);
});

test('lined up on a bay, or landing in it, its shuttle lane empties', () => {
  const { cap, sim, pass, read } = scene();
  const lane = read().find((r) => r.item.bay !== undefined), bay = MERIDIAN.bays[lane.item.bay];
  const lineUp = () => sim.player.flight.position.set(bay.center[0] + bay.open[0] * (bay.half[0] + 150), bay.center[1], bay.center[2] + 10);
  lineUp();
  pass(40);
  for (let k = 0; k < 40; k++) {
    pass(1);
    assert.equal(read()[lane.i].size, 0);
  }
  sim.player.flight.position.set(0, 900, 0);
  sim.player.landing = { cap, bay: lane.item.bay };
  pass(CLEAR_OFF);
  assert.equal(read()[lane.i].size, 0);
  sim.player.landing = null;
  sim.wing.push({ alive: true, arrival: 0, side: cap.side, flight: { position: new THREE.Vector3(bay.center[0] + bay.open[0] * (bay.half[0] + 30), bay.center[1], bay.center[2]) } });
  for (let k = 0; k < 30; k++) {
    pass(1);
    if (k > 1) assert.equal(read()[lane.i].size, 0, 'a wingman docking');
  }
  sim.wing.length = 0;
  assert.ok(Array.from({ length: 80 }, () => { pass(1); return read()[lane.i].size; }).some((s) => s > 0), 'and fills again');
});

test('a ship carrying its parts has none, and yours is drawn with no draw, triangle or light over its budget', () => {
  const drawables = (group) => { let n = 0; group.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };
  const traffic = (group) => {
    const a = group.getObjectByName('bays').geometry.attributes.aBay;
    let n = 0;
    for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) n++;
    return n;
  };
  for (const plan of PLANS) {
    assert.ok(craftItems(plan).length <= MAX_CRAFT);
    for (const [quality, lamps] of [['high', 340], ['low', 160]]) {
      const own = buildCapitalMesh(plan, quality), armed = buildCapitalMesh(plan, quality, false);
      assert.ok(traffic(own) > 0);
      assert.equal(traffic(armed), 0);
      assert.equal(drawables(own), drawables(armed));
      assert.ok(drawables(own) <= 7);
      assert.ok(own.getObjectByName('bays').geometry.attributes.position.count / 3 <= 11000);
      assert.ok(own.getObjectByName('lamps').geometry.attributes.position.count <= lamps);
    }
    // Low has no trams and no figures.
    const low = boxes(plan, false);
    for (const i of low.keys()) assert.ok(!['tram', 'crew'].includes(craftItems(plan)[i].kind));
  }
});

test('none is drawn right before your eyes, and a box that glows goes dim with its item', () => {
  assert.match(CRAFT_VERTEX, /distance\([^;]*cameraPosition \)/);
  assert.match(CRAFT_VERTEX, /glow > 0\.0[^;]*uCraftAhead\[ i \]\.w/);
});

test('stepping it writes into the same vectors, frame after frame', () => {
  const { uniforms, pass } = scene();
  const held = [...uniforms.uCraftAt.value, ...uniforms.uCraftAhead.value, ...uniforms.uCraftUp.value];
  pass(5);
  pass(5, 'watch');
  assert.ok([...uniforms.uCraftAt.value, ...uniforms.uCraftAhead.value, ...uniforms.uCraftUp.value].every((v, i) => v === held[i]));
});

test("a Bastion's shuttles use its roof pads while its doors are shut, and its bays only while they are open", () => {
  const { cap, pass, read } = scene(PLANS[1]);
  const out = () => read().filter((r) => r.item.kind === 'shuttle' && r.size > 0).map((r) => (r.item.bay === undefined ? 'roof' : 'bay'));
  const seen = (seconds) => {
    const at = new Set();
    for (let t = 0; t < seconds; t++) { pass(1); for (const where of out()) at.add(where); }
    return [...at];
  };
  assert.deepEqual(seen(120), ['roof']);
  for (const d of cap.doors) d.swing = 1;
  pass(2 * CLEAR_OFF);
  assert.deepEqual(seen(120), ['bay']);
  for (const d of cap.doors) d.swing = 0.9; // swinging shut: solid
  pass(2 * CLEAR_OFF);
  assert.ok(!out().includes('bay'));
});
