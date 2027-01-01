// A navy's destroyer in an attack on your base (the destroyers design, §3): over the planet, as one of its raiders (src/sim/baseraiders.js BIG).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DESTROYERS, REACH, isDestroyer } from '../src/sim/destroyer.js';
import { createRng } from '../src/core/rng.js';
import { BIG, HEAVIES, RAIDERS_UP, RAIDER_FIRE, RAIDER_HULL, RAIDER_PAY, bringsDestroyer, createRaiders } from '../src/sim/baseraiders.js';
import { CAIRN } from '../src/sim/basespace.js';
import { BASES, baseSim, crossed, usualAt } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';
import { madeBy } from './madekit.js';
import { DT, controls } from './simkit.js';

const over = (opts = {}) => {
  const sim = baseSim({ kind: 'space', base: BASES.full, sector: 8, ...opts }), seen = [];
  return { sim, seen, go: goes(sim, seen), of: (type) => seen.filter((e) => e.type === type) };
};
const goes = (sim, seen = []) => (seconds, each = null) => { for (let t = 0; t < seconds - 1e-9; t += DT) { each?.(); sim.step(DT, controls(sim)); seen.push(...sim.drainEvents()); } };
const bigs = (sim) => sim.enemies.filter((e) => e.alive && e.role.startsWith('destroyer'));
/** The others are taken off as they come, so that there is room and it is left alone; your own ships do no harm. */
const alone = (sim) => () => { for (const e of sim.enemies) if (!e.friendly && e.raider && !e.role.startsWith('destroyer')) e.alive = false; for (const w of sim.wing) if (w.ai) w.ai.power = 0; };
/** Flown till it is there, for `most` s. */
function comes(o, most = BIG.after.assault + 20) {
  const at = over(o), clear = alone(at.sim);
  for (let t = 0; t < most && bigs(at.sim).length === 0; t += DT) { clear(); at.sim.step(DT, controls(at.sim)); at.seen.push(...at.sim.drainEvents()); }
  return { ...at, clear, big: bigs(at.sim)[0] };
}

test('a navy brings one from sector 7, after a while, and only where the attack says so', () => {
  for (const by of ['hegemony', 'compact']) {
    const side = by === 'compact' ? 'hegemony' : 'compact', { sim, big, go, clear } = comes({ by, side });
    assert.equal(big?.role, `destroyer${by}`);
    assert.ok(sim.time >= BIG.after.assault && sim.time < BIG.after.assault + 15, `${sim.time}`);
    assert.ok(Math.abs(big.flight.position.distanceTo(CAIRN)) > 300, 'high over it');
    big.alive = false;
    go(25, clear);
    assert.equal(bigs(sim).length, 0, 'no second one');
  }
  assert.ok(!bringsDestroyer({ by: 'bloom' }, 12) && !bringsDestroyer({ by: 'rogues' }, 12), 'the navies only');
  assert.ok(!bringsDestroyer({ by: 'hegemony' }, 6) && bringsDestroyer({ by: 'hegemony' }, 7));
  assert.equal(comes({ sector: 6 }).big, undefined);
  assert.equal(comes({ destroyers: false }).big, undefined);
});

// (A raid holds four raiders at most and is over in 40 s to a good pilot at sector 7: one that came later, for the room of three, came to 2 of 64.)
test('a raid really gets its own, and is not over before it: it is the first of them to come', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = flyBaseFight({ kind: 'space', size: 'raid', hands: 'good', sector: 7, seed, base: usualAt(7) });
    assert.ok(isDestroyer(r.up.kinds[0] ?? ''), `seed ${seed}: ${r.up.kinds.join(', ')}`);
  }
});

test('it takes the room of three raiders and the place of their heavies', () => {
  for (const size of ['raid', 'assault']) {
    const { sim, go } = over({ size, seed: 2 }), { most } = RAIDERS_UP[size];
    let with_ = 0, heavy = new Set(), high = 0;
    const before = new Set();
    go(BIG.after.assault + 50, () => {
      const up = sim.enemies.filter((e) => e.alive && e.raider && !e.escortMade), ship = bigs(sim)[0];
      for (const w of sim.wing) if (w.ai) w.ai.power = 0;
      if (sim.time > 20 && sim.time < 20.1 || (!ship && sim.time > BIG.after.assault)) for (const e of up) e.alive = false;
      if (!ship) return void up.forEach((e) => before.add(e)); // (who was there as it came fights on)
      with_++;
      for (const e of up) if (HEAVIES[e.role] && !before.has(e)) heavy.add(`${e.role} at ${sim.time.toFixed(1)}`);
      high = Math.max(high, up.length - 1 + BIG.room);
    });
    assert.ok(with_ > 60, 'it came');
    assert.deepEqual([...heavy], [], 'no other heavy beside it');
    assert.ok(high <= most, `${size}: room for ${high} of ${most}`);
  }
});

test('it is made as a raider is: half its hull, plates and fire, and what it pays, its parts and its drones with it', () => {
  const { sim, big, go, clear } = comes({});
  const fleets = baseSim({ kind: 'space', base: BASES.full, sector: 8 }).spawnEnemy('destroyerhegemony', new Vector3(0, 800, 0), undefined, 1, {});
  assert.ok(Math.abs(big.dmg.hullMax / fleets.dmg.hullMax - RAIDER_HULL) < 1e-9 && fleets.dmg.hullMax >= DESTROYERS.hegemony.hull);
  assert.ok(big.plates.length > 0 && big.plates.every((p, i) => p.left === fleets.plates[i].left * RAIDER_HULL), 'its plates too');
  assert.ok(Math.abs(big.ai.power / sim.difficulty.damage - RAIDER_FIRE) < 1e-9, `${big.ai.power}`);
  assert.equal(big.raider.paysShare, RAIDER_PAY);
  go(3, clear); // (it has jumped in)
  const out = new Vector3(1, 0, 0).applyQuaternion(big.flight.quaternion), at = new Vector3(20, 2, 15.25).applyQuaternion(big.flight.quaternion).add(big.flight.position).addScaledVector(out, 40), off = [];
  big.dmg.shield = 0;
  sim.projectiles.spawn({ pos: at, vel: out.multiplyScalar(-900), damage: big.dmg.hullMax * 0.1, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
  for (let i = 0; i < 12; i++) { clear(); sim.step(DT, controls(sim)); off.push(...sim.drainEvents().filter((e) => e.type === 'pieceOff')); }
  assert.deepEqual(off.map((e) => [e.does, e.points]), [['plate', 20 * RAIDER_PAY]]);
  const c = comes({ by: 'compact', side: 'hegemony' });
  let drone = null;
  c.go(60, () => { c.clear(); drone ??= c.sim.enemies.find((e) => e.role === 'deckdrone'); });
  assert.ok(drone, 'its drones fly');
  assert.equal(drone.ai.power, c.big.ai.power);
});

test('it keeps out of the planet\'s air, whoever it is after', () => {
  const { sim, big, go, clear } = comes({ seed: 3 }), planet = sim.sector.bodies?.find((b) => b.air) ?? sim.bodies?.find((b) => b.air);
  assert.ok(planet, 'the planet under it');
  const up = big.flight.position.clone().sub(planet.pos).normalize(), side = new Vector3().crossVectors(up, new Vector3(0, 0, 1)).normalize(), high = planet.radius + planet.air;
  big.flight.position.copy(planet.pos).addScaledVector(up, high + 200);
  const you = planet.pos.clone().addScaledVector(up, Math.cos(1.2) * (high + 60)).addScaledVector(side, Math.sin(1.2) * (high + 60)); // (the straight way to you goes deep through it)
  let low = Infinity;
  go(75, () => { clear(); for (const w of sim.wing) w.alive = false; sim.player.flight.position.copy(you); sim.player.flight.velocity.set(0, 0, 0); low = Math.min(low, big.flight.position.distanceTo(planet.pos) - planet.radius); });
  assert.ok(big.alive && low > planet.air + REACH / 2, `${Math.round(low)} over the ground, its air ${planet.air}`);
});

test('fought below too, it stays up there as you left it, and never comes down', () => {
  const o = { kind: 'both', base: BASES.full, sector: 8 };
  assert.equal('destroyer' in baseSim({ ...o, destroyers: false }).baseFight.handBack(), false, 'nothing of it without the option');
  let sim = crossed(baseSim(o), o), clear = alone(sim);
  goes(sim)(BIG.after.assault + 40, () => { if (bigs(sim).length === 0) clear(); });
  const [big] = bigs(sim);
  assert.ok(big, 'it came');
  const engine = big.pieces.list.find((p) => p.does === 'engine');
  engine.off = true; big.pieces.lost = 1; engine.hurt = 5;
  big.dmg.hull = big.dmg.hullMax * 0.4;
  big.plates[0].left = 3;
  const place = big.flight.position.clone();
  sim = crossed(sim, o);
  assert.ok(!sim.baseFight.inSpace && !sim.baseFight.handBack().raiders.some((r) => r.role.startsWith('destroyer')));
  goes(sim)(8);
  assert.equal(bigs(sim).length, 0, 'not down here');
  sim = crossed(sim, o);
  goes(sim)(0.1);
  const [again] = bigs(sim);
  assert.ok(again && bigs(sim).length === 1, 'there again');
  assert.ok(again.flight.position.distanceTo(place) < 200, 'where it stood');
  assert.ok(Math.abs(again.dmg.hull / again.dmg.hullMax - 0.4) < 0.01);
  assert.ok(again.pieces.list.find((p) => p.does === 'engine').off && again.pieces.lost === 1 && again.pieces.flight, 'an engine short, and slower for it');
  assert.equal(again.plates[0].left, 3);
  again.alive = false;
  const kept = sim.baseFight.handBack();
  assert.deepEqual(kept.destroyer, { at: 'gone' });
  sim = crossed(crossed(sim, o), o);
  clear = alone(sim);
  goes(sim)(15, clear);
  assert.equal(bigs(sim).length, 0, 'gone for good');
});

test('your satellite stops its great shot, and is hurt by it as by any shot of theirs, never broken', () => {
  const { sim, big, go, clear } = comes({ seed: 5, base: { ...BASES.full, sat: { level: 2 } } }), [sat] = sim.baseFight.solid, at = sat.flight.position, place = at.clone().addScaledVector(new Vector3(1, 0.3, 0).normalize(), 420);
  const { lane } = big.attacks, left = () => sat.dmg.hull + sat.dmg.shield, held = () => {
    clear();
    big.flight.velocity.set(0, 0, 0);
    big.flight.position.copy(place);
    big.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), at.clone().sub(place).normalize());
  };
  for (const weak of [false, true]) {
    go(0.1, held);
    if (weak) { sat.dmg.shield = 0; sat.dmg.hull = 2; }
    big.attacks.now = 'railgun';
    Object.assign(lane, { phase: 'hold', t: 0.01 });
    lane.from.copy(place);
    lane.dir.copy(at).sub(place).normalize();
    const was = left();
    go(0.1, held);
    assert.ok(lane.to.distanceTo(at) < sat.hull.reach + 5, 'it ends at it');
    assert.ok(left() < was && left() > 0 && sat.alive, `${was} to ${left()}`);
  }
});

test('its dish jams your radar near it only', () => {
  const { sim, big, go, clear } = comes({ by: 'compact', side: 'hegemony' }), me = sim.player.flight.position;
  const held = (far) => { let n = 0, t = 0; go(3, () => { clear(); me.copy(big.flight.position).add(new Vector3(0, far, 0)); n += t++ > 1 && sim.snow === big; }); return n; };
  assert.ok(held(150) > 0, 'near');
  assert.equal(held(1200), 0, 'far off');
});

test('while it waits for room, the others make nothing each step', () => {
  const raiders = createRaiders({ sim: { enemies: [], player: { alive: true } }, rng: createRng(1), mix: [['dart', 1]], size: 'raid', way: new Vector3(), across: new Vector3(), out: new Vector3(), dropships: () => [], cruiser: () => null, ours: () => 0, sat: () => null, big: { due: () => true, bring: () => assert.fail('no room yet') } });
  raiders.fliers.push({ role: 'dart', alive: true }, { role: 'dart', alive: true });
  for (let i = 0; i < 4000; i++) raiders.next(1);
  const made = madeBy(() => raiders.next(DT));
  assert.ok(made < 0.5, `${made} made a step`);
});
