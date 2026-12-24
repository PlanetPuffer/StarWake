// Mines that hunt (src/sim/minehunt.js; the owner's of 2026-12-23): one rule for every mine, yours and theirs. Armed, it
// sleeps until a foe it can see comes within its reach, says so and goes after it: outrun, dodged, led into a rock or
// shot, and drawn by flares and a decoy as a missile is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { eachNear, shotChunks } from '../src/sim/broadphase.js';
import { shipGap } from '../src/sim/boss.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { LOSE, hunting } from '../src/sim/minehunt.js';
import { ENEMY_MINE, FORT_MINE, createSim } from '../src/sim/world.js';
import { incomingMissiles, missileWarning } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { DT, arena, controls, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const minesOf = (sim, test = () => true) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && test(o)) out.push(o); });
  return out;
};
const hold = (s, at) => {
  s.flight.position.copy(at);
  s.flight.velocity.set(0, 0, 0);
};
const ORIGIN = new Vector3();

/** A quiet arena with you held at the middle, and an armed enemy mine at rest `gap` off your hull. */
function near(gap, spec = {}) {
  const sim = arena();
  const at = new Vector3(0, 0, gap + sim.player.radius * 0.9);
  const mine = sim.ordnance.spawn({ kind: 'mine', ...hunting(ENEMY_MINE), pos: at, vel: new Vector3(), damage: ENEMY_MINE.damage, blast: ENEMY_MINE.blast, fuse: ENEMY_MINE.fuse, life: 25, owner: 'enemy', ...spec });
  const still = () => { hold(sim.player, ORIGIN); return controls(sim); };
  still();
  return { sim, mine, still };
}

test('an armed mine sleeps until a foe comes within its reach, then says once that it is awake and goes after it', () => {
  const far = near(ENEMY_MINE.reach + 5);
  assert.equal(ofType(run(far.sim, 2, far.still), 'mineWake').length, 0);
  assert.equal(far.mine.vel.length(), 0);
  const close = near(ENEMY_MINE.reach - 5), was = close.mine.pos.clone();
  const events = run(close.sim, 0.5, close.still);
  const woke = ofType(events, 'mineWake');
  assert.equal(woke.length, 1);
  assert.deepEqual([woke[0].owner, woke[0].on], ['enemy', close.sim.player.id]);
  assert.ok(close.mine.pos.z < was.z - 1, 'it comes for you');
  assert.equal(close.mine.target, close.sim.player);
});

test('an unarmed one lies still whoever is near', () => {
  const { sim, mine, still } = near(40, { arm: 1 });
  const events = run(sim, 0.8, still);
  assert.equal(ofType(events, 'mineWake').length, 0);
  assert.equal(mine.vel.length(), 0);
});

test('it gathers way at its acceleration, up to its top speed and never past it', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 5);
  let was = 0, most = 0;
  run(sim, 2.2, () => {
    const v = mine.active ? mine.vel.length() : was;
    assert.ok(v - was <= ENEMY_MINE.accel * DT + 1e-9, `${(v - was) / DT} in a second`);
    most = Math.max(most, was = v);
    return still();
  });
  assert.ok(most > 0.5 * ENEMY_MINE.speed && most <= ENEMY_MINE.speed + 1e-9, `${most} at most`);
});

test('a ship that lingers is caught; its blast is the mine’s', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 5);
  sim.invincible = false;
  const events = run(sim, 4, still);
  assert.ok(!mine.active);
  assert.equal(ofType(events, 'burst').filter((e) => e.kind === 'mine').length, 1);
  assert.ok(sim.player.dmg.hull < sim.player.dmg.hullMax || sim.player.dmg.shield < sim.player.dmg.shieldMax);
});

test('a boost from cruise outruns every enemy mine, even one that wakes close behind', () => {
  for (const [name, m] of Object.entries({ ENEMY_MINE, FORT_MINE })) {
    const { sim, mine } = near(m.fuse * 2.5, { ...hunting(m), fuse: m.fuse, blast: m.blast });
    sim.player.flight.quaternion.identity(); // facing -z, away from it
    sim.player.flight.velocity.set(0, 0, -60);
    const events = run(sim, m.chase + 1, () => controls(sim, { throttle: 1, boost: true }));
    assert.equal(ofType(events, 'mineWake').length, 1, `${name} woke`);
    assert.equal(ofType(events, 'burst').length, 0, `${name} never reached you`);
    assert.equal(mine.target, null, `${name} let go`);
  }
});

test('its chase ends: its thrust spent it stops, wakes for nobody again, and still blows for a foe on top of it', () => {
  const { sim, mine } = near(60);
  const flee = () => { // always just out of its fuse
    sim.player.flight.position.copy(mine.pos).add(new Vector3(0, 0, -60));
    sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim);
  };
  const first = run(sim, ENEMY_MINE.chase + 0.2, flee);
  assert.equal(ofType(first, 'mineWake').length, 1);
  assert.equal(mine.target, null);
  const after = run(sim, 4, flee);
  assert.equal(ofType(after, 'mineWake').length, 0);
  assert.ok(mine.vel.length() < 10, 'it drifts to a stop');
  hold(sim.player, mine.pos.clone().add(new Vector3(0, 0, -8)));
  assert.equal(ofType(run(sim, DT, () => controls(sim)), 'burst').length, 1);
});

test('it lets go of a ship that gets LOSE times its reach away, and may wake again', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 5);
  run(sim, 0.3, still);
  assert.equal(mine.target, sim.player);
  const away = mine.pos.clone().add(new Vector3(0, 0, -(ENEMY_MINE.reach * LOSE + 10)));
  run(sim, 0.1, () => { hold(sim.player, away); return controls(sim); });
  assert.equal(mine.target, null);
  assert.equal(ofType(run(sim, 0.1, still), 'mineWake').length, 1);
});

test('led into a rock, it goes off there', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 5);
  const rock = sim.asteroids[0];
  rock.pos.set(0, 0, 60);
  rock.radius = 12;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const events = run(sim, 4, still);
  assert.ok(!mine.active);
  const [blew] = ofType(events, 'burst');
  assert.ok(Math.abs(blew.pos.distanceTo(rock.pos) - 12) < 1.5, `it blew ${blew.pos.distanceTo(rock.pos).toFixed(1)} from the rock's middle`);
});

test('a cloaked ship is not chased, and one that cloaks is let go', () => {
  const { sim, mine, still } = near(60);
  const cloaked = () => { sim.player.modules = [{ id: 'cloak', active: 9 }]; return still(); };
  assert.equal(ofType(run(sim, 0.5, cloaked), 'mineWake').length, 0);
  assert.ok(sim.player.unseen);
  sim.player.modules = [];
  run(sim, 0.2, still);
  assert.equal(mine.target, sim.player);
  run(sim, 0.1, cloaked);
  assert.equal(mine.target, null);
});

test('your bolt sets off one that is coming for you', () => {
  const { sim, mine } = near(ENEMY_MINE.reach - 5);
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI); // facing it
  const events = run(sim, 1, () => { hold(sim.player, ORIGIN); return controls(sim, { fire: true }); });
  assert.ok(!mine.active);
  assert.ok(ofType(events, 'burst')[0].pos.z > 40, 'far from you');
});

test('a decoy draws a mine after you, which goes off on it; a sleeping one stays asleep', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 5);
  const asleep = sim.ordnance.spawn({ kind: 'mine', ...hunting(ENEMY_MINE), pos: new Vector3(0, 0, -200), vel: new Vector3(), damage: 1, blast: 18, fuse: 12, life: 25, owner: 'enemy' });
  run(sim, 0.2, still);
  sim.player.consumables = [{ id: 'decoy', count: 1 }];
  sim.player.pick = 0;
  run(sim, DT, () => { still(); return controls(sim, { useConsumable: true }); });
  const at = new Vector3(120, 0, 60);
  const events = run(sim, 3.5, () => { if (sim.decoy) hold(sim.decoy, at); return still(); });
  assert.equal(asleep.target, null);
  const [blew] = ofType(events, 'burst');
  assert.ok(!mine.active && blew.pos.distanceTo(at) <= ENEMY_MINE.fuse + 2, 'it went off on the decoy');
});

test('your flares fly out to a mine that hunts you, as to a missile, and not to one asleep', () => {
  for (const [gap, met] of [[ENEMY_MINE.reach - 5, true], [ENEMY_MINE.reach + 20, false]]) {
    const sim = arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }] });
    const mine = sim.ordnance.spawn({ kind: 'mine', ...hunting(ENEMY_MINE), pos: new Vector3(0, 0, gap), vel: new Vector3(), damage: 1, blast: 18, fuse: 12, life: 25, owner: 'enemy' });
    const still = (extra) => { hold(sim.player, ORIGIN); return controls(sim, extra); };
    run(sim, 0.1, () => still());
    run(sim, DT, () => still({ modules: [true, false, false] }));
    const events = run(sim, 2.5, () => still());
    assert.equal(!mine.active && ofType(events, 'burst').some((e) => e.pos.length() > 30), met, `a mine ${gap} off`);
  }
});

test('your mine hunts what comes near it, and not a hidden ship, one of your own side, or one that has it out of reach', () => {
  const m = ITEMS.mines.base;
  const make = (setup) => {
    const sim = arena();
    const dart = sim.spawnEnemy('dart', new Vector3(0, 0, 400 + m.reach - 20));
    dart.stun = 1e9;
    setup(dart);
    const mine = sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos: new Vector3(0, 0, 400), vel: new Vector3(), damage: 60, blast: m.blast, fuse: m.fuse, life: 30, owner: 'player' });
    const there = dart.flight.position.clone();
    const events = run(sim, 0.3, () => { hold(sim.player, ORIGIN); hold(dart, there); return controls(sim); });
    return { mine, dart, woke: ofType(events, 'mineWake').length };
  };
  const plain = make(() => {});
  assert.equal(plain.woke, 1);
  assert.equal(plain.mine.target, plain.dart);
  assert.equal(make((d) => { d.hidden = true; }).woke, 0, 'hidden');
  assert.equal(make((d) => { d.friendly = true; }).woke, 0, 'your own side');
  assert.equal(make((d) => { d.flight.position.z += 40; }).woke, 0, 'too far');
});

/** An armed mine of `owner`'s 60 off a stilled dart (`setup` it first), a third of a second on: whether it woke for it. */
function wokeFor(owner, setup = () => {}) {
  const sim = arena();
  sim.player.flight.position.set(0, 0, 900);
  const dart = sim.spawnEnemy('dart', new Vector3());
  dart.stun = 1e9;
  setup(dart, sim);
  const m = ITEMS.mines.base;
  sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos: new Vector3(0, 0, 60), vel: new Vector3(), damage: 1, blast: m.blast, fuse: m.fuse, life: 30, owner });
  return ofType(run(sim, 0.3, () => { hold(dart, ORIGIN); return controls(sim); }), 'mineWake').some((e) => e.on === dart.id);
}

test('an ally’s mine leaves alone what an ally would not fire on: a fenced ship, an ace left to you, one with terms; yours goes after the first two', () => {
  assert.ok(wokeFor('wing') && wokeFor('player'));
  for (const [who, setup] of [['fenced', (d) => { d.fenced = true; }], ['an ace', (d) => { d.ace = true; }], ['with terms', (d) => { d.terms = {}; }]]) assert.equal(wokeFor('wing', setup), false, who);
  assert.ok(wokeFor('player', (d) => { d.fenced = true; }));
  assert.ok(wokeFor('player', (d) => { d.ace = true; }));
});

test('a mine that loses one ship for another says so again', () => {
  const { sim, mine, still } = near(ENEMY_MINE.reach - 10);
  assert.equal(ofType(run(sim, 0.2, still), 'mineWake').length, 1);
  mine.targetId = -2; // its ship gone, its slot another's
  assert.equal(ofType(run(sim, DT, still), 'mineWake').length, 1);
  assert.equal(ofType(run(sim, 0.2, still), 'mineWake').length, 0);
});

test('an elite with flares throws them at your mine that hunts it, and the mine goes off on one', () => {
  const sim = arena();
  sim.player.flight.position.set(0, 0, 900);
  const e = sim.spawnEnemy('strafer', new Vector3());
  sim.armKit(e, { primary: null, secondaries: [], module: 'flares', shield: null, level: 1 });
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const m = ITEMS.mines.base;
  const mine = sim.ordnance.spawn({ kind: 'mine', ...hunting(m), pos: new Vector3(0, 0, 110), vel: new Vector3(), damage: 1, blast: m.blast, fuse: 1, life: 30, owner: 'player' });
  const events = run(sim, 3, () => { hold(e, ORIGIN); return controls(sim); });
  assert.ok(ofType(events, 'flares').length > 0, 'thrown');
  assert.ok(!mine.active && ofType(events, 'flareOut').some((f) => f.soaked), 'spent on one');
});

test('every hand that lays a mine lays one that hunts', () => {
  const huntsBy = (o, m, who) => assert.deepEqual([o.reach, o.speed, o.accel, o.chase], [m.reach, m.speed, m.accel, m.chase], who);
  const laid = (sim, seconds, test, make = () => controls(sim)) => {
    for (let i = 0; i < seconds / DT; i++) {
      sim.step(DT, make());
      sim.drainEvents();
      const [o] = minesOf(sim, test);
      if (o) return o;
    }
    assert.fail('none laid');
  };
  const yours = arena({ secondaries: [{ id: 'mines', level: 1 }] });
  huntsBy(laid(yours, 0.1, (o) => o.owner === 'player', () => controls(yours, { secondary: true })), ITEMS.mines.base, 'yours');
  const layer = arena();
  layer.spawnEnemy('minelayer', new Vector3(0, 0, -200));
  huntsBy(laid(layer, 30, (o) => o.owner === 'enemy'), ENEMY_MINE, "a minelayer's");
  const courier = arena();
  courier.spawnEnemy('courier', new Vector3(0, 0, -200));
  huntsBy(laid(courier, 5, (o) => o.owner === 'enemy'), ENEMY_MINE, "a courier's");
  const wing = arena();
  const [w] = wing.callWing({ kit: { primary: 'pulse', secondaries: ['mines'], module: 'repair', shield: 'standard', level: 1 } });
  w.arrival = 0;
  const chaser = wing.spawnEnemy('dart', new Vector3(0, 0, 100), new Quaternion());
  chaser.stun = 1e9;
  huntsBy(laid(wing, 10, (o) => o.owner === 'wing', () => { hold(wing.player, new Vector3(150, 0, 0)); hold(w, ORIGIN); w.flight.quaternion.identity(); hold(chaser, new Vector3(0, 0, 80)); return controls(wing); }), ITEMS.mines.base, "a wingman's");
  const tender = arena();
  tender.spawnEnemy('tender', new Vector3(0, 0, -600));
  huntsBy(laid(tender, 20, () => true), ENEMY_MINE, "a tender's");
  const kit = arena();
  const e = kit.spawnEnemy('dart', new Vector3(0, 0, -100), new Quaternion()); // facing away, you behind it
  kit.armKit(e, { primary: null, secondaries: ['mines'], module: null, shield: null, level: 1 });
  huntsBy(laid(kit, 3, () => true, () => { hold(kit.player, ORIGIN); hold(e, new Vector3(0, 0, -100)); e.flight.quaternion.identity(); return controls(kit); }), ENEMY_MINE, "an elite's");
  const ground = createSim({ seed: 3, surface: { biome: 'ice' } });
  ground.invincible = true;
  const mortar = ground.spawnGround('mortar', 0, 0);
  huntsBy(laid(ground, 20, () => true, () => { hold(ground.player, mortar.flight.position.clone().add(new Vector3(0, 300, 350))); return controls(ground); }), ENEMY_MINE, "a mortar's");
  assert.deepEqual(hunting(FORT_MINE), { ...hunting(ENEMY_MINE), reach: 70 }, "a ringfort's, that wakes nearer"); // laid: tests/ringfort.test.js
});

test('a mine after you is warned of where a missile is, as MINE with its time, and has one mark on the radar; one asleep has neither', () => {
  const { sim, still } = near(ENEMY_MINE.reach - 5);
  sim.ordnance.spawn({ kind: 'mine', ...hunting(ENEMY_MINE), pos: new Vector3(0, 300, 0), vel: new Vector3(), damage: 1, blast: 18, fuse: 12, life: 25, owner: 'enemy' });
  assert.equal(incomingMissiles(sim).length, 0);
  run(sim, 1, still);
  const incoming = incomingMissiles(sim);
  assert.equal(incoming.length, 1);
  assert.match(missileWarning(incoming), /^MINE \d\.\ds$/);
  const missile = (z) => sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(0, 0, z), vel: new Vector3(0, 0, -95), damage: 1, life: 20, owner: 'enemy', target: sim.player, targetId: sim.player.id });
  const far = missile(900);
  assert.match(missileWarning(incomingMissiles(sim)), /^MINE ×2 \d\.\ds$/, 'the soonest names it');
  const close = missile(20);
  assert.match(missileWarning(incomingMissiles(sim)), /^MISSILE ×3 0\.\ds$/);
  for (const m of [far, close]) sim.ordnance.kill(m);
  const [mine] = minesOf(sim, (o) => o.target);
  mine.chase = 0.01; // it cannot reach you on what thrust it has left
  assert.equal(incomingMissiles(sim)[0].eta, Infinity);
  const blips = createBlips(), n = radarBlips(sim, sim.player.flight, incoming, blips);
  assert.equal(blips.slice(0, n).filter((b) => b.shape === 'homing').length, 1);
});

test('eachNear visits what measuring every foe finds, in their order', () => {
  const ship = (i) => ({ i, alive: i % 7 !== 0, radius: 2 + (i % 5), flight: { position: new Vector3(Math.sin(i * 7) * 400, Math.cos(i * 3) * 200, Math.sin(i * 1.7) * 400) } });
  const ships = Array.from({ length: 90 }, (_, i) => ship(i)), before = [ship(91)], after = [ship(92)], takes = ships.map((s) => s.i % 4 !== 0);
  const foes = { before, ships, chunks: shotChunks(ships), takes, after };
  for (let k = 0; k < 40; k++) {
    const at = new Vector3(Math.sin(k) * 400, Math.cos(k) * 200, Math.sin(k * 2) * 400), seen = [];
    assert.equal(eachNear(foes, at, 160, 0.9, (s) => { seen.push(s.i); }), false);
    assert.deepEqual(seen, [...before, ...ships.filter((s, i) => takes[i]), ...after].filter((s) => s.alive && shipGap(s, at, 0.9) <= 160).map((s) => s.i));
  }
});
