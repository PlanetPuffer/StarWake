// The Bastion's Bolt-on armour (src/sim/boltarmour.js; the capital tab's design, "Bolt-on armour"): when your ship is given its
// plates, what a blow does to them and to you, and that they go with you from sector to sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { PLATES, onPlates, placeOf, plateTakes, setFor, wholeSet } from '../src/sim/boltarmour.js';
import { DEEP } from '../src/sim/gasgiant.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { multiplier } from '../src/sim/matchups.js';
import { SHIP_IDS, shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, difficulty, foldLeg, restartSector, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { battleSector, launched } from './battlekit.js';
import { land, squadron } from './baykit.js';
import { groundSim } from './groundkit.js';
import { DT, controls, run } from './simkit.js';

const OWN = ['armour'];
const beside = (own = OWN) => squadron({ side: 'hegemony', own });
const off = (events) => events.filter((e) => e.type === 'plateOff');
const on = (sim) => sim.player.plates.filter((l) => l > 0).length;
/** A hegemony battle just launched into, and one bolt worth `plates` of a plate into you at `at` (your frame), your shield down unless `shield`: its events. */
function inBattle(own = OWN) {
  const sim = launched(battleSector({ side: 'hegemony', rival: 'compact', own }));
  sim.drainEvents();
  return sim;
}
function hit(sim, plates, { at = [0, 0, -3], shield = 0 } = {}) {
  const { player } = sim, f = player.flight;
  sim.invincible = false;
  player.guard = 0;
  player.dmg.shield = shield;
  const pos = new Vector3(...at).applyQuaternion(f.quaternion);
  sim.projectiles.spawn({ pos: pos.clone().multiplyScalar(1.5).add(f.position), vel: pos.clone().setLength(-300).add(f.velocity), damage: plates * plateTakes(sim.ship.id, player.dmg.hullMax), owner: 'enemy', life: 1, radius: 0.3 });
  return run(sim, DT * 3, () => controls(sim));
}

test('a whole set as you launch from a battle, on the deck at each landing, and none without the upgrade', () => {
  const sim = inBattle();
  assert.deepEqual(sim.player.plates, wholeSet('wayfarer'));
  assert.equal(sim.player.plan.plated, true);
  assert.equal(inBattle([]).player.plates, null);
  const home = beside();
  assert.equal(home.player.plates, null, 'you came by the gate, not out of its bay');
  land(home);
  assert.deepEqual(home.player.plates, wholeSet('wayfarer'));
  home.launch();
  run(home, 2, () => controls(home));
  hit(home, 1);
  assert.equal(on(home), 5);
  run(home, 60, () => controls(home));
  assert.equal(on(home), 5, 'none in the middle of a flight');
  land(home);
  assert.equal(on(home), 6, 'whole again');
});

test('a ship you change to aboard has its own set', () => {
  const sim = beside();
  land(sim);
  assert.ok(sim.changeShip(shipStats({ ...startingProgress(1), side: 'hegemony' }, 'shepherd'), mergeLoadout({}), []));
  assert.deepEqual(sim.player.plates, wholeSet('shepherd'));
  assert.equal(sim.player.plan.plated, true);
  assert.ok(sim.refit(mergeLoadout({}), []));
  assert.deepEqual(sim.player.plates, wholeSet('shepherd'));
  assert.equal(sim.player.plan.plated, true, 'its look has them still');
});

test('the shield takes a blow first; what gets through goes to the nearest plate, which stops it and breaks off', () => {
  const sim = inBattle(), { dmg } = sim.player;
  assert.deepEqual(off(hit(sim, 1, { shield: dmg.shieldMax })), []);
  assert.equal(on(sim), 6);
  const [x, z] = placeOf('wayfarer', sim.player.radius, 5), [gone] = off(hit(sim, 1, { at: [x, 0.4, z] }));
  assert.equal(gone.plate, 5);
  assert.equal(dmg.hull, dmg.hullMax, 'nothing reached you');
  assert.equal(sim.flawless, true);
  assert.equal(off(hit(sim, 1, { at: [x, 0.4, z] }))[0].plate, 3, 'the nearest of the rest');
  for (let i = 0; i < 4; i++) hit(sim, 1);
  assert.equal(on(sim), 0);
  assert.equal(dmg.hull, dmg.hullMax);
  assert.deepEqual(off(hit(sim, 1)), []);
  assert.ok(Math.abs(dmg.hullMax - dmg.hull - plateTakes('wayfarer', dmg.hullMax)) < 1e-6, 'and then your hull does');
});

test('small ones wear a plate; a great blow goes through it but for its share', () => {
  const ship = { plates: wholeSet('wayfarer'), radius: 2.9, dmg: { hullMax: 200 }, flight: { position: new Vector3(), quaternion: new Quaternion() } };
  const whole = plateTakes('wayfarer', 200), ahead = new Vector3(0, 0, -1), blow = (n) => onPlates(ship, 'wayfarer', n, null, ahead);
  const small = whole / 4;
  for (let i = 0; i < 3; i++) assert.deepEqual(blow(small), { through: 0, off: -1 });
  assert.equal(blow(small).off, 0, 'the fourth');
  assert.deepEqual(blow(50), { through: 50 - whole, off: 1 });
  assert.equal(blow(Infinity).through, Infinity, 'a crash is a crash');
});

test('an ordinary bolt takes no plate off any ship, its hull never improved; a second one does', () => {
  const bolt = 6 * difficulty(12).damage * multiplier('kinetic', 'armoured'); // a rogue's, on a navy's hull
  for (const id of SHIP_IDS) {
    const { hull } = shipStats({ ...startingProgress(1), side: 'hegemony' }, id);
    const ship = { plates: wholeSet(id), radius: 3, dmg: { hullMax: 100 * hull }, flight: { position: new Vector3(), quaternion: new Quaternion() } }, blow = () => onPlates(ship, id, bolt, null, new Vector3(0, 0, -1));
    assert.deepEqual(blow(), { through: 0, off: -1 }, `${id}, of ${100 * hull}`);
    assert.equal(blow().off, 0, id);
  }
});

test('what burns or presses goes past them to your hull', () => {
  const sim = beside(), { player } = sim, { star } = sim.plan;
  land(sim);
  sim.launch();
  sim.invincible = false;
  const near = new Vector3(...star.pos).add(new Vector3(star.harm - 5, 0, 0));
  let events = [];
  for (let i = 0; i < 60; i++) {
    player.guard = 0;
    player.dmg.shield = 0;
    player.flight.position.copy(near);
    player.flight.velocity.set(0, 0, 0);
    events = events.concat(run(sim, DT, () => controls(sim)));
  }
  assert.ok(player.dmg.hull < player.dmg.hullMax, 'the star burns you');
  assert.deepEqual(player.plates, wholeSet('wayfarer'));
  assert.deepEqual(off(events), []);
});

for (const [biome, seed, under] of [['lava', 15, 1], ['gas', 1, DEEP.crush]]) {
  test(`${biome}: its ground or its depths wear your hull, not your plates`, () => {
    const sim = groundSim({ side: 'hegemony', seed }), { player } = sim, { position: p, velocity } = player.flight;
    assert.equal(sim.terrain.plan.biome, biome);
    player.plates = wholeSet('wayfarer');
    run(sim, 5, () => controls(sim));
    sim.invincible = false;
    for (let t = 0; t < (biome === 'gas' ? DEEP.grace + 1 : 1); t += DT) {
      player.guard = 0;
      player.dmg.shield = 0;
      p.y = sim.terrain.surfaceAt(p.x, p.z) - under;
      velocity.set(0, 0, 0);
      run(sim, DT, () => controls(sim));
    }
    assert.ok(player.dmg.hull < player.dmg.hullMax);
    assert.deepEqual(player.plates, wholeSet('wayfarer'));
  });
}

test('four plates take as much between them as six', () => {
  for (const id of ['shepherd', 'wayfarer']) {
    const ship = { plates: wholeSet(id), radius: 3, dmg: { hullMax: 200 }, flight: { position: new Vector3(), quaternion: new Quaternion() } };
    let took = 0;
    for (let i = 0; i < 200; i++) took += 1 - onPlates(ship, id, 1, null, new Vector3(0, 0, -1)).through;
    assert.ok(Math.abs(took - 96) < 1e-6, `${id} ${took}`);
  }
});

test('every ship you can fly has its plates', () => {
  for (const id of [...SHIP_IDS, 'starwake']) {
    assert.ok(PLATES[id]?.length >= 2, id);
    assert.deepEqual(setFor(id, wholeSet(id)), wholeSet(id));
  }
  assert.equal(setFor('wayfarer', wholeSet('shepherd')), null, "another ship's");
  assert.equal(setFor('wayfarer', 'x'), null);
});

test('those left on go with you: from leg to leg, into the next sector, and back as they were in one begun again', () => {
  const sim = inBattle();
  hit(sim, 1);
  const left = [...sim.player.plates], flown = { ...createRun(3, [], 'wayfarer', 'hegemony', {}, 0, [], [], '', null, null, [], { broken: [], levels: {}, own: OWN }), planet: true };
  const next = foldLeg(flown, sim, 'surface');
  assert.deepEqual(next.plates, left);
  const { sector, ...rest } = sectorOptions({ ...next, leg: 'space', carry: null }), at = createSim({ ...rest, sector, ship: sim.ship });
  assert.deepEqual(at.player.plates, left);
  assert.equal(at.player.plan.plated, true);
  const on = advanceRun(flown, sim, routeCards(flown)[0]);
  assert.deepEqual(on.plates, left);
  assert.deepEqual(restartSector({ ...on, plates: null }, {}).plates, left, 'shot off since');
});
