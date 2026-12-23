// The Shepherd's pack (src/sim/pack.js; the side ships design §2): it goes for what you fire on, comes home, is shot
// down and rebuilt, and is no wingman.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { startingProgress, shipStats } from '../src/sim/progress.js';
import { DRONE, PACK_SOURCE } from '../src/sim/pack.js';
import { DT, arena, controls, dartAhead, placeAhead, run } from './simkit.js';

const progress = (more = {}) => ({
  ...startingProgress(7), side: 'compact', ship: 'shepherd',
  fleet: { shepherd: { tracks: { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, hangar: 1, ...more }, secondarySlots: 1, moduleSlots: 1 } },
});
const shepherd = (loadout = {}, tracks = {}) => arena(loadout, {}, 5, { ship: shipStats(progress(tracks), 'shepherd') });
/** A module key pressed: up a step, then down. */
const press = (sim, modules) => { run(sim, DT, () => controls(sim)); run(sim, DT, () => controls(sim, { modules })); };
const out = (sim) => sim.pack.drones.filter((d) => d.alive);
const packShots = (events) => events.filter((e) => e.type === 'shot' && e.drone === true);
/** A dart held `ahead` in front, which the player aims at without its own gun reaching it (held fire is `fire`). */
function target(sim, ahead = 200) {
  const dart = dartAhead(sim, ahead);
  return { dart, hold: (extra = {}) => () => (placeAhead(sim, dart, ahead), controls(sim, extra)) };
}
/** The player's gun silenced, so what hurts a target is the pack's. */
const gunless = (sim) => { const spawn = sim.projectiles.spawn; sim.projectiles.spawn = (o) => (o.owner === 'player' && o.source !== PACK_SOURCE ? false : spawn(o)); };
/** An enemy bolt through drone `d`. */
const bolt = (sim, d, side = null) => sim.projectiles.spawn({ pos: d.pos.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -600, 0), damage: 8, owner: 'enemy', life: 1, radius: 0.6, side });

test('six drones are out with a Shepherd, round it 25 to 35 off, and none with another ship', () => {
  const sim = shepherd();
  run(sim, 2, () => controls(sim));
  assert.equal(out(sim).length, 6);
  for (const d of out(sim)) {
    const off = d.pos.distanceTo(sim.player.flight.position);
    assert.ok(off > 15 && off < 45, `${off}`);
  }
  const plain = arena();
  run(plain, 1, () => controls(plain));
  assert.equal(out(plain).length, 0);
});

test('while you fire on a target the whole pack goes for it and fires; on release it comes back and holds fire', () => {
  const sim = shepherd();
  gunless(sim);
  const { dart, hold } = target(sim, 260);
  run(sim, 1, hold());
  assert.equal(dart.dmg.hull, 1000, 'no fire, no pack');
  const shots = packShots(run(sim, 5, hold({ fire: true })));
  assert.ok(shots.length > 20, `${shots.length} shots`);
  assert.ok(out(sim).every((d) => d.target === dart));
  assert.ok(out(sim).every((d) => d.pos.distanceTo(dart.flight.position) < 60), 'gathered round it');
  assert.ok(dart.dmg.hull < 970, `${dart.dmg.hull}`);
  run(sim, 4, hold());
  assert.ok(out(sim).every((d) => d.target === null && d.pos.distanceTo(sim.player.flight.position) < 45), 'home');
  assert.equal(packShots(run(sim, 1, hold())).length, 0);
});

test('a target past the leash is left', () => {
  const sim = shepherd();
  const { hold } = target(sim, DRONE.leash + 60);
  assert.equal(packShots(run(sim, 3, hold({ fire: true }))).length, 0);
  assert.ok(out(sim).every((d) => d.target === null));
});

test('the Hangar track raises a drone bolt, and nothing on the gun does', () => {
  const damage = (tracks) => {
    const sim = shepherd({}, tracks);
    const seen = [];
    const spawn = sim.projectiles.spawn;
    sim.projectiles.spawn = (o) => { if (o.source === PACK_SOURCE) seen.push(o.damage); return spawn(o); };
    run(sim, 2, target(sim).hold({ fire: true }));
    return seen[0];
  };
  assert.equal(damage({}), DRONE.damage);
  assert.ok(Math.abs(damage({ hangar: 5 }) - DRONE.damage * 2.2) < 1e-9);
  assert.equal(damage({ damage: 5 }), DRONE.damage);
});

test('two enemy bolts down a drone, the bay rebuilds them one at a time, 5 s each; own fire never does', () => {
  const sim = shepherd();
  run(sim, 2, () => controls(sim));
  const [a, b] = out(sim);
  sim.projectiles.spawn({ pos: a.pos.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -600, 0), damage: 1e3, owner: 'player', life: 1, radius: 0.6 });
  run(sim, DT * 3, () => controls(sim));
  assert.equal(out(sim).length, 6, 'your own');
  bolt(sim, a);
  run(sim, DT * 3, () => controls(sim));
  assert.equal(out(sim).length, 6, 'one bolt');
  bolt(sim, a);
  const downed = run(sim, DT * 3, () => controls(sim));
  assert.equal(out(sim).length, 5);
  assert.ok(downed.some((e) => e.type === 'droneDown'));
  bolt(sim, b); bolt(sim, b);
  run(sim, DT * 3, () => controls(sim));
  assert.equal(out(sim).length, 4);
  run(sim, 4.7, () => controls(sim));
  assert.equal(out(sim).length, 4);
  run(sim, 0.4, () => controls(sim));
  assert.equal(out(sim).length, 5, 'the first back');
  run(sim, 5, () => controls(sim));
  assert.equal(out(sim).length, 6);
});

test('a bolt of your own side passes a drone by', () => {
  const sim = shepherd();
  run(sim, 2, () => controls(sim));
  const d = out(sim)[0];
  for (let i = 0; i < 2; i++) { bolt(sim, d, 'compact'); run(sim, DT * 3, () => controls(sim)); }
  assert.equal(out(sim).length, 6);
});

test("an enemy's shockwave takes the drones it sweeps", () => {
  const sim = shepherd();
  run(sim, 2, () => controls(sim));
  sim.rings.push({ center: sim.player.flight.position.clone(), r: 0, speed: 200, band: 8, max: 80, hits: [], damage: 0, shove: 0, kind: null, source: -1 });
  const events = run(sim, 0.5, () => controls(sim));
  assert.equal(out(sim).length, 0);
  assert.equal(events.filter((e) => e.type === 'droneDown').length, 6);
});

test('the module drone joins the pack as a seventh that nothing downs, and leaves as the module ends', () => {
  const sim = shepherd({ modules: [{ id: 'drone', level: 1 }] });
  run(sim, 1, () => controls(sim));
  press(sim, [true, false]);
  run(sim, 1, () => controls(sim));
  assert.equal(out(sim).length, 7);
  assert.equal(sim.drone.active, false, 'no drone beside the pack');
  sim.rings.push({ center: sim.player.flight.position.clone(), r: 0, speed: 200, band: 8, max: 80, hits: [], damage: 0, shove: 0, kind: null, source: -1 });
  run(sim, 0.5, () => controls(sim));
  assert.equal(out(sim).length, 1);
  assert.equal(sim.pack.drones[6].alive, true);
  run(sim, 16, () => controls(sim));
  assert.equal(sim.pack.drones[6].alive, false);
});

test('the pack leaves a rival whose challenge or quarter is yours to answer, and sits out a one on one', () => {
  for (const make of [(sim, dart) => { dart.terms = 'quarter'; }, (sim, dart) => { dart.holdUntil = 1e9; }, (sim) => { const rival = dartAhead(sim, 600, 200); rival.pilot = { side: rival.side, id: 'x', callsign: 'X' }; sim.parley.single = { e: rival, far: 0 }; }]) {
    const sim = shepherd();
    gunless(sim);
    const { dart, hold } = target(sim);
    make(sim, dart);
    const events = run(sim, 2, hold({ fire: true }));
    assert.equal(packShots(events).length, 0);
    assert.equal(dart.dmg.hull, 1000);
  }
});

test('a drone bolt already on its way cannot hurt what has become yours to answer', () => {
  const sim = shepherd();
  const dart = dartAhead(sim, 200);
  dart.terms = 'quarter';
  const from = dart.flight.position.clone().add(new Vector3(0, 10, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 50, owner: 'player', life: 1, radius: 0.6, source: PACK_SOURCE });
  run(sim, DT * 3, () => controls(sim));
  assert.equal(dart.dmg.hull, 1000);
});

test('the drones are not your wing, and enemies never target them', () => {
  const sim = shepherd();
  const { dart, hold } = target(sim);
  run(sim, 2, hold({ fire: true }));
  assert.equal(sim.wing.length, 0);
  assert.ok(!sim.enemies.some((e) => out(sim).includes(e)));
});
