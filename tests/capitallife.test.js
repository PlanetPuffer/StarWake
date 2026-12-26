// The life of a capital ship as it is drawn (see src/render/capitallife.js and the living capitals design): the state it
// is in, its shutters and power, its windows, bays and lamps within their budget, and that it is show only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { createCapital } from '../src/sim/capital.js';
import { buildCapitalMesh, createCapitals } from '../src/render/capital.js';
import {
  BAY_FAR, FALL_DARK, LAMP, POWER_DOWN, SECTIONS, BROADSIDE_HOLD, STATION_HOLD, LOOKS, buildBays, capitalState, createLife, damaged, drawnBack, lampList, lifeMemory, lifeUniforms,
} from '../src/render/capitallife.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BROADSIDE_EVERY } from '../src/sim/capitalfight.js';
import { hullOf } from '../src/sim/boss.js';
import { raidSector, withParts } from './capitalkit.js';
import { controls, run } from './simkit.js';
import { capitalExchange, yourSquadron } from './benchkit.js';

const PLANS = [MERIDIAN, BASTION];

/** A sim as the state reads it: your capital of `plan` at the origin, you beside it on its side, nothing else. */
function scene(plan = MERIDIAN) {
  const cap = createCapital(1, plan, new THREE.Vector3(), new THREE.Quaternion());
  cap.arrival = 0;
  const player = { alive: true, arrival: 0, side: cap.side, flight: { position: new THREE.Vector3(0, 100, 0) } };
  return { cap, sim: { time: 0, enemies: [], wing: [], player } };
}

/** An enemy `gap` out from the capital's widest flank, amidships of its fore block. */
function enemy(sim, cap, gap, extra = {}) {
  const e = { alive: true, arrival: 0, side: cap.side === 'compact' ? 'hegemony' : 'compact', flight: { position: new THREE.Vector3(cap.hull.max.x + gap, 0, 0) }, ...extra };
  sim.enemies.push(e);
  return e;
}

/** The state after `seconds` more, frame by frame. */
function after(sim, cap, memory, seconds) {
  let state;
  for (let i = 0; i <= Math.round(seconds * 10); i++) {
    sim.time += i ? 0.1 : 0;
    state = capitalState(cap, sim, memory);
  }
  return state;
}

for (const plan of PLANS) {
  test(`the ${plan.name} rests, keeps watch with an enemy within 900 of its hull, and goes to stations within 200`, () => {
    const { sim, cap } = scene(plan), memory = lifeMemory();
    assert.equal(capitalState(cap, sim, memory), 'rest');
    const e = enemy(sim, cap, 2000);
    assert.equal(after(sim, cap, memory, 1), 'rest');
    e.flight.position.x = cap.hull.max.x + 600;
    assert.equal(after(sim, cap, memory, 1), 'watch');
    e.flight.position.x = cap.hull.max.x + 100;
    assert.equal(after(sim, cap, memory, 1), 'stations');
  });
}

test('it does not flap: stations are held 4 s after the last enemy within 200, watch 3 s after the last within 900', () => {
  const { sim, cap } = scene(), memory = lifeMemory(), e = enemy(sim, cap, 100);
  assert.equal(capitalState(cap, sim, memory), 'stations');
  e.flight.position.x = cap.hull.max.x + 300;
  assert.equal(after(sim, cap, memory, 3.8), 'stations');
  assert.equal(after(sim, cap, memory, 0.5), 'watch');
  e.flight.position.x = cap.hull.max.x + 2000;
  assert.equal(after(sim, cap, memory, 2.8), 'watch');
  assert.equal(after(sim, cap, memory, 0.5), 'rest');
});

test('only live enemies that have arrived count: not its own side, a ship still jumping in, a dead one or a mounted part', () => {
  const { sim, cap } = scene(), memory = lifeMemory();
  enemy(sim, cap, 50, { side: cap.side });
  enemy(sim, cap, 50, { arrival: 1 });
  enemy(sim, cap, 50, { alive: false });
  enemy(sim, cap, 50, { mount: {} });
  assert.equal(capitalState(cap, sim, memory), 'rest');
  sim.wing.push({ alive: true, arrival: 0, side: 'bloom', flight: { position: new THREE.Vector3(cap.hull.max.x + 50, 0, 0) } });
  assert.equal(capitalState(cap, sim, memory), 'stations', 'a wingman turned against it is one');
});

test('a raid rival is never below battle stations; falling comes before crippled, crippled before stations', () => {
  const { sim, cap } = scene();
  cap.parts = [];
  cap.fenced = true;
  assert.equal(capitalState(cap, sim, lifeMemory()), 'stations');
  cap.crippled = true;
  assert.equal(capitalState(cap, sim, lifeMemory()), 'crippled');
  cap.core = { hp: 1, left: 1 };
  assert.equal(capitalState(cap, sim, lifeMemory()), 'falling');
});

test("a broadside either way keeps it at stations past the next one, then lets it go", () => {
  for (const [id, target] of [[1, 2], [2, 1]]) {
    const { sim, cap } = scene(), life = createLife(cap, lifeUniforms(cap.plan, cap.hull));
    life.hear({ type: 'broadside', id, target, shots: [{ delay: 0.45, travel: 1.5 }] }, 0);
    sim.time = BROADSIDE_EVERY + 0.1;
    life.step(sim, 0, 'high', 1);
    assert.equal(life.state, 'stations', `${id} firing on ${target}`);
    sim.time = BROADSIDE_HOLD + 0.1;
    life.step(sim, 0, 'high', 1);
    assert.equal(life.state, 'rest');
  }
});

test('damaged is its bar under 70%, or a fifth of its parts down', () => {
  const cap = { hullBar: { hp: 70, max: 100 }, parts: null };
  assert.equal(damaged(cap), false);
  cap.hullBar.hp = 69;
  assert.equal(damaged(cap), true);
  const parts = Array.from({ length: 10 }, () => ({ alive: true }));
  assert.equal(damaged({ hullBar: null, parts }), false);
  parts[0].alive = false;
  assert.equal(damaged({ hullBar: null, parts }), false);
  parts[1].alive = false;
  assert.equal(damaged({ hullBar: null, parts }), true);
});

test('your own ship, its parts not carried, draws its shutters back too when a foe comes to it: its hull is solid with them open', () => {
  const { sim, cap } = scene(MERIDIAN);
  assert.ok(!cap.parts, 'your ship in a squadron sector');
  sim.capitals = [cap];
  sim.player.flight.position.set(0, 5000, 0);
  assert.equal(drawnBack(cap, sim, 'rest', false), false);
  assert.equal(drawnBack(cap, sim, 'watch', false), true);
  assert.equal(drawnBack(cap, sim, 'stations', false), true);
});

test('at rest the shutters are open before you can be at them, at any speed a ship boosts to; shut far off, and in the dock\'s picture', () => {
  const best = shipStats({ ...startingProgress(1), fleet: { wayfarer: { tracks: Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, 5])) } } });
  const fastest = TUNING_DEFAULTS.boostSpeed * best.speed * best.boostSpeed * 1.25; // a quarter over for what modules and perks add
  /** The shutters' share open as you come straight down on the ship's back from `far` off, `gap` short of its hull. */
  const come = (far, gap, options) => {
    const { sim, cap } = scene(MERIDIAN), at = sim.player.flight.position;
    sim.capitals = [cap];
    Object.assign(sim, { ship: { side: cap.side } });
    const root = new THREE.Group(), view = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} }, options), dt = 1 / 60;
    let share = 0;
    for (at.set(0, cap.hull.max.y + far, 0); at.y > cap.hull.max.y + gap; at.y -= fastest * dt) {
      view.beforeStep();
      sim.time += dt;
      view.sync(1, 'high', sim.time);
      share = root.getObjectByName('shutters').userData.share;
    }
    return share;
  };
  assert.equal(come(3000, 0), 1);
  assert.equal(come(3000, 1500), 0, 'cruising far off');
  assert.equal(come(300, 299), 1, 'begun beside it');
  assert.equal(come(300, 0, { atRest: true }), 0, 'in the dock');
});

/** A capital's life stepped with its uniforms: `at(seconds)` steps to that sim time, a tenth at a time. */
function living(plan = MERIDIAN, options = {}) {
  const { sim, cap } = scene(plan), uniforms = lifeUniforms(plan, cap.hull), life = createLife(cap, uniforms, options);
  let clock = 0;
  const at = (time) => {
    while (sim.time < time - 1e-9) {
      sim.time = Math.min(time, sim.time + 0.1);
      life.step(sim, (clock += 0.1), 'high', 1);
    }
  };
  life.step(sim, 0, 'high', 1);
  return { sim, cap, uniforms, life, at };
}

for (const [plan, seconds] of [[MERIDIAN, 2], [BASTION, 3]]) {
  test(`the ${plan.name}'s shutters close in ${seconds} s at stations, its red with them, and open again after`, () => {
    const { sim, cap, uniforms, at } = living(plan), e = enemy(sim, cap, 50);
    at(seconds / 2);
    assert.ok(Math.abs(uniforms.uShut.value - 0.5) < 0.06, `half shut: ${uniforms.uShut.value}`);
    at(seconds + 0.2);
    assert.equal(uniforms.uShut.value, 1);
    assert.equal(uniforms.uRed.value, 1);
    e.alive = false;
    at(20);
    assert.equal(uniforms.uShut.value, 0);
    assert.equal(uniforms.uRed.value, 0);
  });

  test(`the ${plan.name}'s red fades with its shutters opening, never at a snap`, () => {
    const { sim, cap, uniforms, life, at } = living(plan), e = enemy(sim, cap, 50);
    at(seconds + 1);
    e.alive = false;
    at(seconds + 1 + STATION_HOLD + seconds / 2);
    assert.equal(life.state, 'rest');
    assert.ok(uniforms.uRed.value > 0.2 && uniforms.uRed.value < 0.8, `${uniforms.uRed.value}`);
    assert.ok(uniforms.uRed.value <= uniforms.uShut.value + 1e-9);
  });
}

test('crippled, the shutters fail open at once and the power goes section by section over 6 s', () => {
  const { sim, cap, uniforms, at } = living();
  enemy(sim, cap, 50);
  at(3);
  cap.crippled = true;
  at(3.1);
  assert.equal(uniforms.uShut.value, 0);
  assert.equal(uniforms.uRed.value, 0);
  const lit = () => [...uniforms.uPower.value].filter((p) => p > 0).length;
  at(3.1 + POWER_DOWN / 2);
  assert.ok(lit() > 1 && lit() < SECTIONS - 1, `${lit()} sections lit half way`);
  at(3.2 + POWER_DOWN);
  assert.equal(lit(), 0);
});

test('falling, its lights die from the core outward and it goes dark', () => {
  const { cap, uniforms, at } = living();
  cap.core = { hp: 1, left: 20 };
  const span = cap.hull.max.z - cap.hull.min.z, away = (i) => Math.abs(cap.hull.min.z + ((i + 0.5) * span) / SECTIONS - cap.plan.core[2]);
  at(FALL_DARK / 2);
  const power = [...uniforms.uPower.value], out = power.map((p, i) => i).filter((i) => !power[i]), still = power.map((p, i) => i).filter((i) => power[i]);
  assert.ok(out.length && still.length);
  assert.ok(Math.max(...out.map(away)) <= Math.min(...still.map(away)) + 1e-6, 'nearest the core first');
  at(FALL_DARK + 0.2);
  assert.ok([...uniforms.uPower.value].every((p) => p === 0));
});

test('damaged, only the sections with a part down flicker, and a bay destroyed goes dark', () => {
  const { sim, cap } = withParts(), uniforms = lifeUniforms(cap.plan, cap.hull), life = createLife(cap, uniforms);
  const down = cap.parts.filter((p) => p.mount && p.mount.offset.z < -200);
  for (const p of down) p.alive = false;
  for (const p of cap.parts) if (damaged(cap) === false) p.alive = false;
  const bay = cap.parts.find((p) => p.role === 'bay' && !p.alive) ?? cap.parts.find((p) => p.role === 'bay');
  bay.alive = false;
  const span = cap.hull.max.z - cap.hull.min.z, section = (z) => Math.min(SECTIONS - 1, Math.floor(((z - cap.hull.min.z) / span) * SECTIONS));
  const hurt = new Set(cap.parts.filter((p) => !p.alive && p.mount).map((p) => section(p.mount.offset.z)));
  const dipped = new Set();
  for (let k = 0; k < 600; k++) {
    life.step(sim, k / 20, 'high', 1);
    uniforms.uPower.value.forEach((p, i) => { if (p < 1) dipped.add(i); });
  }
  assert.ok(dipped.size > 0);
  for (const i of dipped) assert.ok(hurt.has(i), `section ${i} flickers with nothing broken in it`);
  assert.equal(uniforms.uBayOn.value[bay.mount.bay], 0);
});

test('the flicker is over stations, watch and rest only: crippled, its sections go out and stay out', () => {
  const { sim, cap } = withParts(), uniforms = lifeUniforms(cap.plan, cap.hull), life = createLife(cap, uniforms);
  for (const p of cap.parts) p.alive = false;
  cap.crippled = true;
  const from = sim.time;
  for (let k = 0; k < 400; k++) {
    sim.time += 0.05;
    life.step(sim, k / 20, 'high', 1);
    if (sim.time - from > POWER_DOWN + 1) assert.deepEqual([...uniforms.uPower.value], Array(SECTIONS).fill(0), 'none stutters back');
  }
});

test('a bay door\'s swing opens its lamps', () => {
  const { sim, cap } = scene(BASTION), uniforms = lifeUniforms(BASTION, cap.hull), life = createLife(cap, uniforms);
  cap.doors[0].swing = 0.5;
  life.step(sim, 0, 'high', 1);
  assert.equal(uniforms.uBayOpen.value[0], 0.5);
  assert.equal(uniforms.uBayOpen.value[1], 0);
});

test('shown at rest (the Encounters preview) it rests whatever is round it', () => {
  const { sim, cap, uniforms, life, at } = living(MERIDIAN, { atRest: true });
  enemy(sim, cap, 50);
  cap.crippled = true;
  at(8);
  assert.equal(life.state, 'rest');
  assert.equal(uniforms.uShut.value, 0);
  assert.ok([...uniforms.uPower.value].every((p) => p === 1));
});

const drawables = (group) => {
  let n = 0;
  group.traverse((o) => { if (o.isMesh || o.isPoints) n++; });
  return n;
};

/** How far apart two colours are. */
const off = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);

/** A capital's window strips: each its middle, its length, its height, and whether the alarm shows under it. */
function strips(group) {
  const g = group.getObjectByName('windows').geometry, p = g.attributes.position, info = g.attributes.aStrip, out = [];
  for (let i = 0; i < p.count; i += 4) {
    const corner = (k) => new THREE.Vector3().fromBufferAttribute(p, i + k);
    const [a, b, c, d] = [corner(0), corner(1), corner(2), corner(3)];
    out.push({
      middle: a.clone().add(c).multiplyScalar(0.5), length: a.distanceTo(b), height: a.distanceTo(d), alarm: info.getZ(i) >= 100,
      normal: new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i), along: b.clone().sub(a).normalize(), up: d.clone().sub(a).normalize(),
      from: info.getX(i), to: info.getX(i + 1),
    });
  }
  return out;
}

test('within its budget: windows, bays and lamps a draw each, few enough to leave the hull mostly plain', () => {
  for (const [plan, windows] of [[MERIDIAN, 55], [BASTION, 55]]) {
    for (const [quality, lamps] of [['high', 340], ['low', 160]]) {
      const group = buildCapitalMesh(plan, quality);
      assert.ok(drawables(group) <= 7, `${plan.name} at ${quality}: ${drawables(group)} draws`);
      assert.ok(group.userData.windows <= windows && group.userData.windows > 0.8 * windows, `${plan.name}: ${group.userData.windows} windows`);
      const bays = group.getObjectByName('bays').geometry.attributes.position.count / 3;
      assert.ok(bays <= 11000, `${plan.name}: ${bays} triangles in its bays`);
      const n = group.getObjectByName('lamps').geometry.attributes.position.count;
      assert.ok(n <= lamps, `${plan.name} at ${quality}: ${n} lamps`);
    }
  }
});

test('its windows are in groups with bare hull between, never a row down its length', () => {
  for (const plan of [MERIDIAN]) { // (the Bastion has none but its bridge's and its alarms)
    const rows = strips(buildCapitalMesh(plan, 'high'));
    for (const r of rows) assert.ok(r.length <= 72, `${plan.name}: a row ${r.length.toFixed(0)} long`);
    for (const side of [1, -1]) { // along each flank, level by level, more bare than glazed
      const level = new Map();
      for (const r of rows) {
        if (r.middle.x * side < 0) continue;
        const k = Math.round(r.middle.y / 4);
        level.set(k, (level.get(k) ?? 0) + r.length);
      }
      assert.ok(level.size > 0);
      for (const [k, lit] of level) assert.ok(lit < 0.55 * 700, `${plan.name}: ${lit.toFixed(0)} glazed at ${k}`);
    }
  }
});

test('every pane can be seen: hull behind it, nothing laid over it, no other row across it, none cut to a sliver', () => {
  for (const plan of PLANS) {
    const group = buildCapitalMesh(plan, 'high'), rows = strips(group), hull = group.getObjectByName('hull'), ray = new THREE.Raycaster();
    group.updateMatrixWorld(true);
    const panel = new THREE.Color(plan.colors.panel), colour = new THREE.Color(), pitch = LOOKS[plan.design].pitch, colours = hull.geometry.attributes.color;
    const hidden = [], unbacked = [];
    for (const r of rows) {
      for (const share of [0.05, 0.5, 0.95]) {
        const at = r.middle.clone().addScaledVector(r.along, (share - 0.5) * r.length).addScaledVector(r.up, 0.13 * r.height); // the middle of its panes
        ray.set(at.clone().addScaledVector(r.normal, 8), r.normal.clone().negate());
        ray.far = 10;
        // A buttress is a pillar standing before its deck's windows, as it should.
        const hit = ray.intersectObject(hull).find((h) => off(colour.fromBufferAttribute(colours, h.face.a), panel) > 1e-3 || h.distance > 8);
        if (!hit) unbacked.push(at.toArray().map(Math.round).join(' '));
        else if (hit.distance < 7.99) hidden.push(at.toArray().map(Math.round).join(' '));
      }
      for (const x of [r.from, r.to]) assert.ok(Math.abs(x / pitch - Math.round(x / pitch)) < 0.02 , `${plan.name}: a row cut mid-window at ${x}`);
    }
    assert.deepEqual([...new Set(unbacked)].slice(0, 6), [], `${plan.name}: panes with no hull behind them`);
    assert.deepEqual([...new Set(hidden)].slice(0, 6), [], `${plan.name}: panes under something`);
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i], b = rows[j];
        if (a.normal.dot(b.normal) < 0.999) continue;
        const d = b.middle.clone().sub(a.middle);
        const apart = Math.abs(d.dot(a.normal)) > 0.1 || Math.abs(d.dot(a.along)) >= (a.length + b.length) / 2 - 0.1 || Math.abs(d.dot(a.up)) >= a.height - 0.1;
        assert.ok(apart, `${plan.name}: rows across each other at ${a.middle.toArray().map(Math.round)}`);
      }
    }
  }
});

test('its windows are drawn after all that is solid and before any smoke or glow', () => {
  const windows = buildCapitalMesh(MERIDIAN, 'high').getObjectByName('windows');
  assert.ok(windows.material.transparent && !windows.material.depthWrite);
  assert.ok(windows.renderOrder < -1, 'under the smoke (-1, see effects.js)');
});

test('the alarm shows only round its bays and its bridge, and clear of the bronze over a bay', () => {
  for (const plan of PLANS) {
    const rows = strips(buildCapitalMesh(plan, 'high')), alarm = rows.filter((r) => r.alarm);
    const over = hullOf({ solids: plan.solids.filter((s) => s.part === 'bridge') }), bridge = { center: over.min.clone().add(over.max).multiplyScalar(0.5).toArray(), half: over.max.clone().sub(over.min).multiplyScalar(0.5).toArray() };
    const room = plan === MERIDIAN ? [78, 30, 22] : [46, 22, 22]; // out to the lip of the shell over a bay, or of the shelf
    const near = (r, c, half) => [0, 1, 2].every((k) => Math.abs(r.middle.getComponent(k) - c[k]) <= half[k] + room[k]);
    assert.ok(alarm.length >= plan.bays.length, `${plan.name}: ${alarm.length} alarm rows`);
    if (plan === MERIDIAN) assert.equal(alarm.length, plan.bays.length, `${plan.name}: a row to each bay, and no other (its ports are its plates' own)`);
    for (const r of alarm) assert.ok(near(r, bridge.center, bridge.half) || plan.bays.some((b) => near(r, b.center, b.half)), `${plan.name}: an alarm at ${r.middle.toArray().map(Math.round)}`);
    for (const b of plan.bays) {
      const over = alarm.filter((r) => near(r, b.center, b.half) && Math.abs(r.middle.z - b.center[2]) < b.half[2]);
      for (const r of over) assert.ok(r.middle.y - r.height / 2 > b.center[1] + b.half[1] + 4.25, `${plan.name}: the red behind a bay's lintel`);
    }
  }
});

test('past BAY_FAR its bays\' insides are not drawn', () => {
  const group = buildCapitalMesh(MERIDIAN, 'high'), camera = new THREE.PerspectiveCamera(), inside = group.getObjectByName('bays'), lod = inside.parent;
  for (const [far, shown] of [[300, true], [BAY_FAR + 100, false]]) {
    camera.position.set(far, 0, 0);
    camera.updateMatrixWorld();
    group.updateMatrixWorld();
    lod.update(camera);
    assert.equal(inside.visible, shown, `${far} off`);
  }
});

test('the bays stay inside their slots and leave the middle of the floor free to land on, crews walking and all', () => {
  for (const plan of PLANS) for (const craft of [true, false]) {
    const g = buildBays(plan, craft), pos = g.attributes.position, walk = g.attributes.aMove, info = g.attributes.aBay;
    for (let i = 0; i < pos.count; i++) {
      const bay = plan.bays[info.getY(i)];
      const [cx, cy, cz] = bay.center, [hx, hy, hz] = bay.half;
      for (const s of [-1, 0, 1]) {
        const x = pos.getX(i) + s * walk.getX(i), y = pos.getY(i), z = pos.getZ(i) + s * walk.getY(i);
        assert.ok(Math.abs(x - cx) <= hx && Math.abs(y - cy) <= hy && Math.abs(z - cz) <= hz, `${plan.name}: outside its bay at ${[x, y, z]}`);
        const d = bay.open[0] * (x - (cx - bay.open[0] * hx)); // out from the back wall
        const over = y - (cy - hy);
        assert.ok(!(d > 4 && over > 2.1 && over < 10 && Math.abs(z - cz) < 8), `${plan.name}: something on the landing spot at ${[d, over, z - cz]}`);
      }
    }
    g.dispose();
  }
});

test('a ship carrying its parts has no craft in its bays', () => {
  for (const plan of PLANS) assert.ok(buildBays(plan, false).attributes.position.count !== buildBays(plan, true).attributes.position.count);
  const blue = (g) => { const c = new Set(), a = g.attributes.aBay; for (let i = 0; i < a.count; i++) c.add(a.getX(i).toFixed(1)); return c; };
  assert.ok(blue(buildBays(MERIDIAN, true)).has('1.6'), 'craft engines lit with craft');
  assert.ok(!blue(buildBays(MERIDIAN, false)).has('1.6'));
});

test('a lead-in run of lamps stands out from every bay\'s mouth; a shut door\'s are dark', () => {
  for (const plan of PLANS) {
    const lamps = lampList(plan, hullOf(plan), [], 'high').filter((l) => l.kind === LAMP.lead);
    plan.bays.forEach((bay, k) => {
      const own = lamps.filter((l) => l.bay === k);
      assert.ok(own.length >= 8);
      for (const l of own) assert.ok((l.pos[0] - (bay.center[0] + bay.open[0] * bay.half[0])) * bay.open[0] > 0, 'out in front');
    });
  }
  assert.ok([...lifeUniforms(BASTION, hullOf(BASTION)).uBayOpen.value.slice(0, 8)].every((v) => v === 0));
});

/** Every ship's place and hull, to hold two runs side by side. */
const snapshot = (sim) => JSON.stringify([sim.player, ...sim.enemies, ...sim.wing, ...sim.capitals].map((s) => [s.id, s.flight.position.toArray(), s.dmg?.hull, s.alive, s.crippled, s.hullBar?.hp]));

test('the life is only show: a raid and your squadron step for step the same with it drawn and not', () => {
  for (const make of [() => raidSector(3), () => yourSquadron({ seed: 7 }), () => capitalExchange({ seed: 7 })]) {
    const [drawn, bare] = [make(), make()];
    const view = createCapitals(drawn, new THREE.Group(), { arrivalStreak: () => 0, arrivalFlash() {} });
    for (let k = 0; k < 20; k++) {
      for (const sim of [drawn, bare]) {
        for (const ev of run(sim, 0.5, () => controls(sim))) if (sim === drawn) view.handle(ev);
      }
      view.sync(1, 'high', k * 0.5);
      assert.equal(snapshot(drawn), snapshot(bare), `${k * 0.5} s in`);
    }
    view.dispose();
  }
});

test('stepping its life adds nothing to the scene and replaces no buffer', () => {
  const { sim, cap } = withParts(), root = new THREE.Group(), view = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} });
  const seen = () => { const out = []; root.traverse((o) => out.push(o, o.geometry?.attributes.position.array)); return out; };
  view.sync(1, 'high', 0);
  const first = seen();
  cap.parts[0].alive = false;
  cap.crippled = true;
  view.sync(1, 'high', 1);
  assert.deepEqual(seen().map((o, i) => o === first[i]), first.map(() => true));
  view.dispose();
});

test('a raid\'s rival is read at battle stations as it comes; a fleet battle\'s capital, with no enemy near, is not', () => {
  const raid = raidSector(3);
  for (let i = 0; i < 60 && !raid.capitals.length; i++) run(raid, 0.5, () => controls(raid));
  assert.equal(capitalState(raid.capitals[0], raid, lifeMemory()), 'stations');
  const { sim, cap } = scene();
  cap.parts = [];
  cap.fenced = false;
  assert.equal(capitalState(cap, sim, lifeMemory()), 'rest');
});

/** The shader `material` ends with, from three's own. */
function compiled(material, lib) {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
}

test('its shader patches find their places in three, the row is taken whole, and the lamps compile under either fog', () => {
  const group = buildCapitalMesh(BASTION, 'high');
  assert.match(compiled(group.getObjectByName('windows').material, 'standard').fragmentShader, /row = floor\( vStrip\.z \+ 0\.5 \)/);
  assert.match(compiled(group.getObjectByName('bays').material, 'basic').fragmentShader, /uBayOn/);
  assert.match(compiled(group.getObjectByName('lights').material, 'basic').fragmentShader, /sectionPower\( vShipZ \)/);
  const lamps = group.getObjectByName('lamps').material.fragmentShader;
  assert.match(lamps, /#ifdef FOG_EXP2[^#]*fogDensity[^#]*#else[^#]*fogNear[^#]*#endif/);
});
