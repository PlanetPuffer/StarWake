// The traffic over a city is there to be shot (src/sim/citytraffic.js, src/gen/citytraffic.js): where it is follows from the seed and the
// time, whoever asks and whenever; guns, missiles, blasts and beams break it; what falls comes down on a street or a roof; the lane
// shies, thins and closes up; it pays little, costs a rammer little, and is nothing to anybody's aim, lists or orders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { CLOSES, CRAFT_KINDS, SHY, fallen } from '../src/sim/citytraffic.js';
import { shuttleAt } from '../src/gen/citytraffic.js';
import { controls } from './simkit.js';

const DT = 1 / 60;
const citySim = (seed = 1, more = {}) => createSim({ seed, surface: { biome: 'city' }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 }, ...more });
const place = (sim, c, time = sim.time) => ({ ...sim.traffic.whereIs(c, time, {}) });
/** The city with nobody in it to fight, you high over it and out of the way. */
function quiet(seed = 1) {
  const sim = citySim(seed);
  sim.invincible = true;
  sim.enemies.length = 0;
  sim.player.flight.position.set(0, 1500, 0);
  return sim;
}
const idle = (sim) => controls(sim, { fire: false });
const steps = (sim, n) => { const out = []; for (let i = 0; i < n; i++) { sim.enemies.length = 0; sim.player.flight.position.set(0, 1500, 0); sim.step(DT, idle(sim)); out.push(...sim.drainEvents()); } return out; };
/** A live craft of `kind`, well along its lane, for a shot from `sim`. */
const pick = (sim, kind, skip = 0) => sim.traffic.craft.filter((c) => c.kind === kind && c.gone === Infinity && place(sim, c).size > 0.99).at(skip);
/** One high in the sky lanes, with no street or other lane close under it. */
const high = (sim, skip = 0) => sim.traffic.craft.filter((c) => c.kind === 'car' && c.gone === Infinity && place(sim, c).size > 0.99).sort((a, b) => b.a[1] - a.a[1])[skip];
/** A bolt put just before craft `c`, on its way through it. */
function bolt(sim, c, { damage = 10, owner = 'player' } = {}) {
  const p = place(sim, c), dir = new Vector3(0, -1, 0);
  sim.projectiles.spawn({ pos: new Vector3(p.x, p.y + 12, p.z), vel: dir.multiplyScalar(600), damage, owner, life: 1, radius: 0.3, source: owner === 'player' ? sim.player.id : -1 });
  let last = null;
  sim.projectiles.forEachActive((b) => { if (!last || b.serial > 0) last = b; });
  return last;
}
const told = (events, what) => events.filter((e) => e.type === 'traffic' && e.what === what);

test('only a city has traffic, and it is the same whenever it is asked for', () => {
  assert.equal(createSim({ seed: 1 }).traffic, null);
  assert.equal(createSim({ seed: 1, surface: { biome: 'rocky' } }).traffic, null);
  const early = citySim(2), late = citySim(2), at = (sim) => sim.traffic.craft.map((c) => { const p = place(sim, c, 100); return [p.x, p.y, p.z]; });
  const first = at(early);
  for (let i = 0; i < 120; i++) late.step(DT, controls(late, { fire: true }));
  late.enemies.length = 0;
  for (const d of late.domes) d.center.x += 5000;
  assert.deepEqual(at(late), first);
  assert.equal(early.traffic.craft.length, 480 + early.traffic.plan.rounds.length);
  for (const kind of Object.keys(CRAFT_KINDS)) assert.ok(early.traffic.craft.some((c) => c.kind === kind), `no ${kind}`);
});

test('your bolt breaks a car and goes on; a hauler falls; a liner takes many and smokes first', () => {
  const sim = quiet(), car = high(sim), b = bolt(sim, car);
  const events = steps(sim, 3);
  assert.equal(told(events, 'break').length, 1);
  assert.equal(told(events, 'break')[0].index, car.index);
  assert.ok(b.active, 'the bolt was spent on a car');
  assert.ok(car.gone < Infinity && car.fall.lasts > 0);
  const hauler = pick(sim, 'hauler');
  bolt(sim, hauler, { damage: 20 });
  assert.equal(told(steps(sim, 3), 'break')[0].index, hauler.index);
  assert.ok(hauler.fall.lasts > 0);
  const liner = pick(sim, 'liner'), first = bolt(sim, liner, { damage: 50 });
  assert.equal(told(steps(sim, 4), 'hit').length, 1);
  assert.ok(!first.active, 'it went on through a liner that still flies');
  assert.ok(sim.traffic.smoking.includes(liner) && liner.gone === Infinity);
  for (let i = 0; i < 2; i++) { bolt(sim, liner, { damage: 50 }); steps(sim, 4); }
  assert.ok(liner.gone < Infinity && liner.fall.halves.length === 2);
  const after = steps(sim, 60 * 12).filter((e) => e.index === liner.index);
  assert.deepEqual(after.filter((e) => e.type === 'traffic').map((e) => e.what), ['split', 'land', 'land']);
  assert.equal(sim.traffic.falling.length + sim.traffic.smoking.length, 0);
});

test('what falls comes down on the ground or on something solid, and through nothing on its way', () => {
  for (const seed of [1, 2]) {
    const sim = quiet(seed), inside = (p, pad) => sim.obstacleGrid.query(p, 2, []).some((s) => s.pos.distanceTo(p) < s.radius + pad);
    for (const kind of ['hauler', 'shuttle', 'liner', 'airship']) for (let n = 0; n < 6; n++) {
      const c = pick(sim, kind);
      if (!c) break;
      bolt(sim, c, { damage: 500 });
      steps(sim, 3);
      for (const f of c.fall.halves ?? [c.fall]) {
        const at = new Vector3(f.at.x, f.at.y, f.at.z);
        assert.ok(Math.abs(at.y - sim.terrain.surfaceAt(at.x, at.z)) < 6 || inside(at, 0.01), `${seed} ${kind}: ends in the air`);
        for (let t = 0; t < f.lasts - 0.05; t += 0.05) { const p = fallen(f, f.from + t, new Vector3()); assert.ok(p.y > sim.terrain.surfaceAt(p.x, p.z) && !inside(p, 0), `${seed} ${kind}: through something`); }
        assert.ok(f.lasts < 12);
      }
    }
  }
});

test('a missile with nothing to fly at goes off in the lane and takes what is by it; one after an enemy goes on through a car; a beam and a blast break it too', () => {
  const sim = quiet(), send = (c) => { const p = place(sim, c); return sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(p.x, p.y + 10, p.z), vel: new Vector3(0, -200, 0), damage: 40, life: 3, turnRate: 0, target: null, owner: 'player', source: sim.player.id }); };
  const car = pick(sim, 'car'), o = send(car), ev = steps(sim, 8);
  assert.ok(!o.active && car.gone < Infinity && ev.some((e) => e.type === 'ordnanceHit'));
  const next = high(sim, 1), at = place(sim, next);
  const spent = sim.traffic.takeShot({ prev: new Vector3(at.x, at.y + 9, at.z), pos: new Vector3(at.x, at.y - 9, at.z), damage: 40, owner: 'player', target: sim.player });
  assert.ok(spent === null && next.gone < Infinity, 'a missile on its way to an enemy was spent on a car');
  const far = pick(sim, 'hauler'), p = place(sim, far), left = sim.traffic.craft.filter((c) => c.gone < Infinity).length;
  sim.traffic.blast(p, 30, 60);
  assert.ok(far.gone < Infinity);
  const lit = pick(sim, 'hauler', 3), q = place(sim, lit);
  sim.traffic.beam({ x: q.x, y: q.y + 300, z: q.z }, { x: q.x, y: q.y - 300, z: q.z }, 1, 80);
  assert.ok(lit.gone < Infinity && sim.traffic.craft.filter((c) => c.gone < Infinity).length >= left + 2);
});

test('its neighbours shy without a jump and come back; the gap closes slowly from behind; the lane stays thinner', () => {
  const sim = quiet(), lanes = sim.traffic.plan.craft.filter((c) => !c.round && !c.shuttle);
  const c = lanes.find((o) => { const p = place(sim, o); return p.size > 0.99 && o.way.craft.length > 2 && o.way.craft.some((n) => n !== o && Math.hypot(place(sim, n).x - p.x, place(sim, n).z - p.z) < 70 && place(sim, n).size > 0.99); });
  const others = c.way.craft.filter((o) => o !== c), was = others.map((o) => place(sim, o)), from = place(sim, c);
  bolt(sim, c, { damage: 100 });
  let shied = 0, most = 0;
  const far = SHY.out + SHY.hold + SHY.back + 1;
  for (let t = 0; t < far; t += DT) {
    steps(sim, 1);
    others.forEach((o, i) => {
      const p = place(sim, o), d = Math.hypot(p.x - was[i].x, p.y - was[i].y, p.z - was[i].z);
      if (p.size > 0.05 && was[i].size > 0.05) most = Math.max(most, d);
      was[i] = p;
      if (Math.abs(p.y - (o.a[1] + ((o.b[1] - o.a[1]) * Math.hypot(p.x - o.a[0], p.z - o.a[2])) / Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]))) > 1.5) shied++;
    });
  }
  assert.ok(from && shied > 60, 'nobody shied');
  assert.ok(most < 3.2, `one jumped ${most} in a step`);
  const slips = others.filter((o) => o.slip.to > 0);
  assert.ok(slips.length >= 1 && slips.length <= CLOSES.shares.length, `${slips.length} close up`);
  steps(sim, 60 * 60);
  assert.ok(c.gone < Infinity && c.way.craft.filter((o) => o.gone === Infinity).length === c.way.craft.length - 1);
});

test('it pays nothing, whoever breaks it: a run is paid by its score', () => {
  const sim = quiet(), { score } = sim;
  for (let i = 0; i < 6; i++) { bolt(sim, pick(sim, 'car', i), { owner: i % 2 ? 'enemy' : 'player' }); assert.ok(told(steps(sim, 3), 'break').length >= 1); }
  assert.deepEqual([sim.score, sim.combo, sim.kills, sim.chips], [score, 1, 0, 0]);
});

test('a missile and whatever bursts where it stops each hurt what still stands once, and scare those by it; only the big ones trail smoke', () => {
  const shell = (kind, more) => {
    const sim = quiet(), c = pick(sim, 'liner'), p = place(sim, c), near = sim.traffic.craft.filter((o) => o !== c && !o.round && place(sim, o).size > 0.99 && Math.hypot(place(sim, o).x - p.x, place(sim, o).y - p.y, place(sim, o).z - p.z) < 60);
    sim.ordnance.spawn({ kind, pos: new Vector3(p.x, p.y + 16, p.z), vel: new Vector3(0, -200, 0), damage: 40, life: 3, turnRate: 0, target: null, owner: 'player', source: sim.player.id, ...more });
    steps(sim, 8);
    return { sim, c, near };
  };
  const { hp } = CRAFT_KINDS.liner;
  assert.equal(shell('missile').c.hp, hp - 40);
  for (const kind of ['flak', 'glob']) {
    const { c, near } = shell(kind, { blast: 14, fuse: 5 }), lost = hp - c.hp;
    assert.ok(lost > 20 && lost <= 40, `${kind}: ${lost}`);
    for (const o of near) assert.ok(o.gone < Infinity || o.shy.from > 0, `${kind}: one by it flew calmly on`);
  }
  const sim = quiet(), hauler = pick(sim, 'hauler'), liner = pick(sim, 'liner');
  bolt(sim, hauler, { damage: 8 });
  bolt(sim, liner, { damage: 60 });
  steps(sim, 4);
  assert.equal(hauler.gone, Infinity);
  assert.deepEqual(sim.traffic.smoking, [liner]);
  assert.ok(hauler.shy.from > 0, 'one that was hit flew calmly on');
});

test('flying into one breaks it and costs you a little; it swerves from you first', () => {
  const sim = citySim(3);
  for (let i = 0; i < 60 * 4; i++) { sim.enemies.length = 0; sim.step(DT, idle(sim)); }
  sim.drainEvents();
  sim.enemies.length = 0;
  const c = pick(sim, 'car', 4), f = sim.player.flight, all = () => sim.player.dmg.shield + sim.player.dmg.hull, before = all();
  const into = [];
  for (let i = 0; i < 7 && !into.length; i++) { // (what is near you is looked for every few steps)
    const { x, y, z } = place(sim, c);
    f.position.set(x, y, z);
    f.velocity.set(0, 0, 0);
    sim.enemies.length = 0;
    sim.step(DT, idle(sim));
    into.push(...told(sim.drainEvents(), 'break'));
  }
  assert.deepEqual(into.map((e) => e.index), [c.index]);
  assert.ok(before - all() > 0 && before - all() < 12, `${before - all()}`);
  const other = pick(sim, 'car', 9), q = place(sim, other);
  for (let i = 0; i < 7 && other.shy.from < 0; i++) {
    f.position.set(q.x + q.ax * 50, q.y, q.z + q.az * 50);
    f.velocity.set(-q.ax * 60, 0, -q.az * 60);
    sim.step(DT, idle(sim));
  }
  assert.equal(other.shy.from, sim.time);
});

test('nothing takes it for a target: with it alone before your nose, no target, no lock, no aim help and nothing to count', () => {
  const sim = quiet(), c = pick(sim, 'liner');
  for (let i = 0; i < 60; i++) {
    const p = place(sim, c), f = sim.player.flight;
    sim.enemies.length = 0;
    f.position.set(p.x - p.ax * 90, p.y, p.z - p.az * 90);
    f.velocity.set(p.ax * 11, 0, p.az * 11);
    sim.step(DT, controls(sim, { fire: true, aimDir: new Vector3(p.ax, 0, p.az) }));
    assert.equal(sim.player.target ?? null, null);
    assert.ok(!sim.player.hasLead);
  }
  assert.ok(c.hp < CRAFT_KINDS.liner.hp, 'your own guns did not reach it');
});

test('a shuttle and every lane keep their old ways: up off the pads, along the avenues', () => {
  const sim = quiet(5);
  for (const c of sim.traffic.craft.filter((o) => o.shuttle)) {
    const p = place(sim, c, 12.3), u = Math.min(1, Math.max(0, (((12.3 * c.speed + c.phase) % 1) - 0.15) / 0.85));
    assert.deepEqual([p.x, p.y, p.z], shuttleAt(c.a, c.b, u));
  }
});
