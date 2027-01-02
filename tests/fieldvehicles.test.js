// The ground war's vehicles by kind (section 7d of docs/superpowers/specs/2026-12-26-ground-war-design.md): a battle has forms of its own of all but the tank, told apart by size and
// shape; shots meet the long ones by boxes, and who drives behind one goes by the length of both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRIVEN, createMoves, restState } from '../src/gen/shipkit/motion.js';
import { ATTACKERS, onField } from '../src/gen/shipkit/vehicles.js';
import { createRng } from '../src/core/rng.js';
import { STRIP } from '../src/gen/battlefield.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { shipHit } from '../src/sim/boss.js';
import { WAR_SIZE } from '../src/sim/groundwar.js';
import { layGun } from '../src/sim/hullboxes.js';
import { gunPoint } from '../src/sim/pivots.js';
import { warShareOf } from '../src/sim/smallforce.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { createHeavyFire } from '../src/render/heavyfire.js';
import { alone, hullGap, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';
import { outlineOf, overlap, plotSized } from './vehiclekit.js';

const NAVIES = ['hegemony', 'compact'], HEAVY = ['shield', 'greatrockets', 'arcgun'], KINDS = ['flaktank', 'tank', 'rack', 'siegegun', ...HEAVY];
const design = (side, kind) => `${side} ${onField(side, kind)}`;
const longOf = (side, kind) => { const z = outlineOf(design(side, kind)).map(([, q]) => q); return Math.max(...z) - Math.min(...z); };
const wideOf = (side, kind) => 2 * Math.max(...outlineOf(design(side, kind)).map(([x]) => x));
/** Each vehicle in a battle at sector 8, by navy and kind, as many as come in some battles. */
function each(seeds, then) {
  for (const seed of seeds) for (const side of NAVIES) {
    const sim = warSim({ seed, sector: 8, side });
    for (const a of sim.groundFight.armies) for (const v of a.driven.list) then(v, a, sim);
  }
}

test('from the smallest to the largest: flak tank, tank, rocket rack, siege gun, the heavy ones; the rack the broadest of the light ones', () => {
  for (const side of NAVIES) {
    const tank = longOf(side, 'tank');
    assert.ok(longOf(side, 'flaktank') < 0.65 * tank, `${side} flak tank`);
    assert.ok(wideOf(side, 'rack') > 1.25 * wideOf(side, 'tank') && longOf(side, 'rack') < 1.12 * tank, `${side} rack`);
    assert.ok(longOf(side, 'siegegun') > 1.5 * tank && longOf(side, 'siegegun') < 0.85 * longOf(side, 'shield'), `${side} siege gun`);
    for (const kind of HEAVY) assert.ok(longOf(side, kind) > 1.2 * longOf(side, 'tank') && Math.abs(longOf(side, kind) / (0.5 * (longOf(side, 'shield') + longOf(side, 'arcgun'))) - 1) < 0.02, `${side} ${kind}`);
    assert.ok(longOf(side, 'shield') > 1.95 * tank, `${side} heavy`);
  }
});

test('a battle\'s are its own, by Cairn\'s numbers (how much thicker their hulls are is of the battle: warforces.test.js); what comes at Cairn is not touched', () => {
  const seen = new Set();
  each([1, 2, 3, 4, 5, 6, 7, 8], (v, a) => {
    seen.add(`${a.side} ${v.kind}`);
    assert.equal(v.ship.plan.design, design(a.side, v.kind));
    assert.equal(v.st.hull, VEHICLES[v.kind].hull * warShareOf(v.kind)); // (half of one, where two come for it)
  });
  for (const side of NAVIES) for (const kind of KINDS) assert.ok(seen.has(`${side} ${kind}`), `${side} ${kind} came`);
});

test('what is drawn of a long one is what a shot can hit, packed, half way and as it fires, however its gun is turned; and over its bow and past its corners a shot goes by', () => {
  for (const side of NAVIES) for (const kind of ['siegegun', ...HEAVY]) {
    let one = null;
    for (let seed = 1; !one; seed++) each([seed], (v, a) => { if (a.side === side && v.kind === kind) one ??= v; });
    const { ship } = one, { foot, moves, draw } = ATTACKERS[ship.plan.design], k = createKit(), p = new Vector3(), from = new Vector3(), at = new Vector3();
    draw(k);
    const parts = createMoves(k.parts), { position, part } = k.finish({ shade: false }).attributes;
    ship.flight.quaternion.identity();
    ship.flight.position.set(0, foot * WAR_SIZE, 0);
    assert.ok(ship.hull, `${side} ${kind} is met by boxes`);
    for (const out of [0, 0.5, 1]) for (const yaw of moves?.turns ? [0, 1.2, -2.5] : [0]) {
      ship.ai.out = out;
      ship.pivots[0].yaw = yaw;
      if (moves) layGun(ship, moves);
      const state = { ...restState(), ...DRIVEN(), act: out, turrets: [{ yaw, pitch: 0, kick: 0 }, { yaw: 0, pitch: 0, kick: 0 }] };
      parts.set(state);
      let met = 0, n = 0;
      for (let i = 0; i < position.count; i += 7) {
        parts.carry(p.fromBufferAttribute(position, i), part.getX(i)).multiplyScalar(WAR_SIZE);
        if (p.y < 1) continue; // (a track's foot, in the ground)
        n++;
        from.copy(p).multiplyScalar(5).setY(p.y + 90);
        if (shipHit(ship, from, at.copy(p).lerp(from, -0.02), 0, 0.9) !== null) met++;
      }
      const least = kind === 'shield' ? 0.72 : 0.92; // (a shield's arms, which are thin and fold and stand out before it, are met by nothing: its wall is before them)
      assert.ok(met / n > least, `${side} ${kind} out ${out} turned ${yaw}: ${(100 * met / n).toFixed(1)}% of it`);
    }
    // (that ball of old was as high over its bow as it was long)
    const long = (longOf(side, kind) / 2) * WAR_SIZE;
    ship.ai.out = 0; ship.pivots[0].yaw = 0;
    if (moves) layGun(ship, moves);
    for (const [x, y, z] of [[0, 24, -long * 0.8], [0, 20, long * 0.8], [14.4 * WAR_SIZE, 4.8 * WAR_SIZE, -long * 0.8], [-14.4 * WAR_SIZE, 4.8 * WAR_SIZE, long * 0.8]]) {
      assert.equal(shipHit(ship, from.set(x - 60 * Math.sign(z), y, z), at.set(x + 60 * Math.sign(z), y, z), 0.6, 0.9) === null, y > 10, `${side} ${kind}: across it at ${x}, ${y}, ${z}`);
    }
  }
});

test('its muzzle is where its gun is drawn, as it fires', () => {
  for (const side of NAVIES) for (const kind of ['siegegun', 'flaktank', 'rack']) {
    let one = null;
    for (let seed = 1; !one; seed++) each([seed], (v, a) => { if (a.side === side && v.kind === kind) one ??= v; });
    const { draw, foot, laid } = ATTACKERS[one.ship.plan.design], k = createKit(), p = new Vector3(), muzzle = new Vector3();
    draw(k);
    const parts = createMoves(k.parts), { position, part } = k.finish({ shade: false }).attributes;
    one.ship.flight.quaternion.identity();
    one.ship.flight.position.set(0, foot * WAR_SIZE, 0);
    const pitch = kind === 'siegegun' ? 0 : laid[1] / 2;
    Object.assign(one.ship.pivots[0], { yaw: 0.6 * (kind !== 'siegegun'), pitch });
    parts.set({ ...restState(), ...DRIVEN(), act: 1, turrets: [{ yaw: one.ship.pivots[0].yaw, pitch, kick: 0 }, { yaw: 0, pitch: 0, kick: 0 }] });
    for (let g = 0; g < one.main; g++) {
      gunPoint(one.ship, g, muzzle);
      let least = Infinity;
      for (let i = 0; i < position.count; i++) least = Math.min(least, parts.carry(p.fromBufferAttribute(position, i), part.getX(i)).multiplyScalar(WAR_SIZE).distanceTo(muzzle));
      assert.ok(least < 2.2, `${side} ${kind} gun ${g}: ${least.toFixed(1)} off`);
    }
  }
});

test('nobody stands in another, however long the two are', () => {
  for (const [seed, side] of [[1, 'compact'], [2, 'hegemony'], [6, 'hegemony']]) {
    const sim = warSim({ seed, sector: 8, side });
    sim.invincible = true;
    for (let i = 0; i < 160 / DT; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (i % 20) continue;
      for (const { driven: { list } } of sim.groundFight.armies) for (const v of list) for (const o of list) if (o !== v && o.ship.id < v.ship.id && v.ship.alive && o.ship.alive) {
        if (hullGap(v, o) > 0) continue;
        const deep = overlap(plotSized(v, WAR_SIZE), plotSized(o, WAR_SIZE)); // (as drawn, their corners cut)
        assert.ok(deep < 1, `${v.kind} in ${o.kind} by ${deep.toFixed(1)} at ${sim.time.toFixed(0)}, seed ${seed}`);
      }
    }
  }
});

test('of any two of an army the one further up the strip is ahead, wherever each set out: nobody waits for who is behind it', () => {
  each([1, 2], (v, a) => {
    const { points, rank } = v.lane, end = a.way > 0 ? STRIP.to : -STRIP.from;
    for (let i = 1; i < points.length; i++) assert.ok(Math.abs(rank[i] + a.way * points[i].u - end) < 1e-6, `${a.side} ${v.kind}: ${rank[i]} to go from ${points[i].u}`);
  });
});

test('a wall of light stands clear of its vehicle\'s plough, as large as ever: no shell from before it, however thick, meets the hull first', () => {
  for (const side of NAVIES) {
    const { sim, it, foes, before, run } = alone('shield', 1, { side }), { wall, ship } = it, { sheet } = wall, p = ship.flight.position, own = ship.plan.design.split(' ')[0];
    assert.equal(sheet.half, 30 * WAR_SIZE);
    assert.equal(sheet.high, 30 * WAR_SIZE);
    const nose = -Math.min(...outlineOf(ship.plan.design).map(([, z]) => z)) * WAR_SIZE;
    assert.ok(sheet.ahead < nose + 6, `${own}: ${sheet.ahead} before its middle, its nose ${nose.toFixed(1)}`);
    foes[0].flight.position.copy(before(250)); // (someone to have it up for)
    run(4);
    assert.ok(wall.up, `${own}: its wall is up`);
    sim.groundFight.step = () => {};
    wall.breakAt = Infinity;
    let stops = 0, over = p.y; // (as low as the ground before it lets one come)
    for (let d = 0; d < 60; d++) for (const across of [-8, 0, 8]) over = Math.max(over, sim.terrain.surfaceAt(p.x + sheet.nx * d + sheet.nz * across, p.z + sheet.nz * d - sheet.nx * across) + 0.5);
    for (let across = -8; across <= 8; across += 2) for (const up of [0, 2.5]) for (let on = 0; on < 4; on++) { // (so many places of a shell's as the step begins in which it gets there)
      const had = ship.dmg.hull, far = 40 + on, side = [sheet.nz * across, -sheet.nx * across];
      sim.projectiles.spawn({ pos: new Vector3(p.x + sheet.nx * (sheet.ahead + far) + side[0], over + up, p.z + sheet.nz * (sheet.ahead + far) + side[1]), vel: new Vector3(-sheet.nx, 0, -sheet.nz).multiplyScalar(220), damage: 15, owner: 'player', life: 1, radius: 2, source: -1 });
      for (let i = 0; i < 0.5 / DT; i++) { sim.step(DT, controls(sim)); for (const e of sim.drainEvents()) if (e.type === 'wallHit' && e.id === ship.id) stops++; }
      assert.equal(ship.dmg.hull, had, `${own}: a shell ${across} aside, ${up} up, stops at the wall`);
    }
    assert.equal(stops, 72, own);
  }
});

test('great rockets on their longer rails are met where they lie and where they stand, not where they are not', async () => {
  const { pairAt } = await import('../src/sim/greatrockets.js');
  for (const side of NAVIES) {
    const { it } = alone('greatrockets', 1, { side }), { ship } = it, { rails } = ATTACKERS[ship.plan.design], a = new Vector3(), b = new Vector3();
    assert.ok(rails > 1);
    pairAt(ship, WAR_SIZE, 0, a, b);
    assert.ok(Math.abs(a.distanceTo(b) - 18 * rails * WAR_SIZE) < 0.01, `${a.distanceTo(b)}`);
    const up = new Quaternion().copy(ship.flight.quaternion).invert(), nose = b.sub(ship.flight.position).applyQuaternion(up);
    assert.ok(Math.abs(nose.z + (15.4 * rails - 2.6) * WAR_SIZE) < 0.01, `its nose ${nose.z}`);
  }
});

test('a great rocket flies as long as it lay on its rails', () => {
  for (const side of NAVIES) {
    const { sim, it, foes, before, run } = alone('greatrockets', 1, { side }), { rails } = ATTACKERS[it.ship.plan.design], root = new Group();
    foes.forEach((e, i) => e.flight.position.copy(before(300, 12 * i)));
    const fire = createHeavyFire(root, sim, new Proxy({}, { get: () => () => {} })), drawn = root.children.find((o) => o.name === 'great rockets'), size = new Vector3(), m = new Matrix4();
    for (let t = 0; t < 20 && !drawn.count; t += 0.1) { run(0.1); fire.update(0.1, t); }
    assert.ok(drawn.count > 0, `${side}: one flies`);
    drawn.getMatrixAt(0, m);
    size.setFromMatrixScale(m);
    assert.ok(Math.abs(size.x - WAR_SIZE) < 1e-6 && Math.abs(size.z - WAR_SIZE * rails) < 1e-6, `${side}: ${size.toArray()}`);
  }
});

test('a wreck breaks by the hull it was: as long and as wide', () => {
  for (const side of NAVIES) for (const kind of ['flaktank', 'rack', 'siegegun', ...HEAVY]) {
    const { parts } = planVehicle(createRng(1), side, onField(side, kind), WAR_SIZE), over = (k) => Math.max(...parts.map((p) => Math.abs(p.pos[k]) + p.size[k] / 2)), { long, wide } = ATTACKERS[design(side, kind)];
    assert.ok(Math.abs(over(0) / wide - WAR_SIZE) < 0.05 && over(2) / long > WAR_SIZE * 0.95 && over(2) / long < WAR_SIZE * 1.15, `${side} ${kind}: ${over(0)} by ${over(2)}, its hull ${wide} by ${long}`);
  }
});
