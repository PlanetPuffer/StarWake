// The ships a sector has many of are laid out alike (see world.js makeShip). The step reads a few fields of a hundred ships of
// every kind many times over, and an engine reads them several times faster off one layout than off many: a fleet battle's
// step was a fifth dearer with nine (docs/superpowers/specs/2026-12-23-lighter-battles-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fleetBattle, bossFight, capitalRaid, citySurface, yourSquadron } from './benchkit.js';
import { flying } from './battlekit.js';
import { sendOrders } from './battlepilots.js';
import { DT } from './simkit.js';
import { pilot } from './bosskit.js';
import { wreckSim } from './wreckkit.js';

const fly = (sim, seconds) => {
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
};
function battle() {
  const sim = fleetBattle({ ship: flying('compact', 3), levels: { bays: 2 } });
  sendOrders(sim, ['elite', 'fighters', 'bombers'], 'attack');
  return fly(sim, 25);
}
const SECTORS = {
  'a fleet battle with everything bought': battle,
  "a carrier's fight": () => fly(bossFight('carrier'), 10),
  "a dreadnought's fight": () => fly(bossFight('dreadnought'), 10),
  'a capital raid': () => capitalRaid(),
  'a squadron with its capital': () => yourSquadron(),
  "a city's surface": () => citySurface(),
  'a dead ship': () => {
    const { sim } = wreckSim({ slot: 'rival1' });
    sim.invincible = true;
    sim.player.flight.position.copy(sim.deadShip.flight.position);
    return fly(sim, 20);
  },
};

/** At this many fields V8 gives up sharing a layout between the objects of one literal. */
const SHARED_BELOW = 128;

for (const [name, make] of Object.entries(SECTORS)) {
  test(`${name}: the ships there are many of have the same fields in the same order`, () => {
    const sim = make(), ships = [...sim.enemies, ...sim.wing].filter((s) => !s.fighterLook && !s.freighter); // a boss and a freighter have more of their own
    assert.ok(ships.length > 3, `${ships.length} ships`);
    const layouts = ships.map((ship) => Object.keys(ship)), made = layouts.reduce((a, b) => (b.length < a.length ? b : a));
    ships.forEach((ship, i) => {
      const late = layouts[i].filter((f) => !made.includes(f));
      assert.deepEqual(late, [], `a ${ship.role} was given ${late.join(', ')} after it was made: name it in world.js makeShip, undefined`);
      assert.deepEqual(layouts[i], made, `a ${ship.role}'s fields, in makeShip's order`);
    });
    assert.ok(made.length < SHARED_BELOW, `${made.length} fields a ship: take some out of makeShip, or keep them in an object of their own`);
  });
}
