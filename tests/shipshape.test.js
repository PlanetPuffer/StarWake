// The ships a sector has many of are laid out alike (see world.js makeShip). The step reads a few fields of a hundred ships of
// every kind many times over, and an engine reads them several times faster off one layout than off many: a fleet battle's
// step was a fifth dearer with nine (docs/superpowers/specs/2026-12-23-lighter-battles-design.md).
import { test } from 'node:test';
import { setFlagsFromString } from 'node:v8';
import assert from 'node:assert/strict';
import { fleetBattle, bossFight, capitalRaid, citySurface, yourSquadron } from './benchkit.js';
import { flying } from './battlekit.js';
import { sendOrders } from './battlepilots.js';
import { DT, killPlayer } from './simkit.js';
import { pilot } from './bosskit.js';
import { wreckSim } from './wreckkit.js';
import { BASES, withPosts } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';
import { fullWar } from './groundwarkit.js';
import { aboard, maxedShip, quiet } from './landingkit.js';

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
  'a ground battle': () => fullWar(1),
  'a dead ship': () => {
    const { sim } = wreckSim({ slot: 'rival1' });
    sim.invincible = true;
    sim.player.flight.position.copy(sim.deadShip.flight.position);
    return fly(sim, 20);
  },
};

setFlagsFromString('--allow-natives-syntax');
/** Whether V8 has `a` and `b` on one hidden class: what the step's speed hangs on. The same fields in the same order are not enough (from 128 of them in one literal it shares none). */
const oneClass = new Function('a', 'b', 'return %HaveSameMap(a, b)');
/** …and whether `ship` has one at all: given too much at once, or something deleted, it is a dictionary, slow to read, and two of those are on one class too. */
const quick = new Function('ship', 'return %HasFastProperties(ship)');
/** Every one of `ships` has the fields it was made with, in makeShip's order, and shares the first's hidden class. */
function alike(ships, made = Object.keys(ships.reduce((a, b) => (Object.keys(b).length < Object.keys(a).length ? b : a)))) {
  for (const ship of ships) {
    const fields = Object.keys(ship), late = fields.filter((f) => !made.includes(f)), who = ship.role ?? ship.stand?.kind;
    assert.deepEqual(late, [], `a ${who} was given ${late.join(', ')} after it was made: name it in world.js makeShip, undefined`);
    assert.deepEqual(fields, made, `a ${who}'s fields, in makeShip's order`);
    assert.ok(quick(ship), `a ${who} is a dictionary`);
    assert.ok(oneClass(ship, ships[0]), `a ${who} and a ${ships[0].role ?? ships[0].stand?.kind} are on two hidden classes`);
  }
}

// Your own ship has fields no other has, so it shares no layout, but it is read more than any: it must never be a dictionary.
// The first sector of a process can hide what makes it one (a getter made for each sector did, in any made while the last was still in memory), so one is made before any is looked at.
quiet();
const yours = (sim, when = '') => assert.ok(quick(sim.player), `your ship is a dictionary${when}`);

for (const [name, make] of Object.entries(SECTORS)) {
  test(`${name}: the ships there are many of have the same fields in the same order`, () => {
    const sim = make(), ships = [...sim.enemies, ...sim.wing].filter((s) => !s.fighterLook && !s.freighter); // a boss and a freighter have more of their own
    assert.ok(ships.length > 3, `${ships.length} ships`);
    alike(ships);
    yours(sim);
  });
}

for (const side of ['compact', 'hegemony']) {
  test(`your ship is quick to read in a boss's fight with your side's capital by it (${side})`, () => yours(yourSquadron({ side, boss: true })));
}
test("…and in a capital's bay, in another ship there, and out of it again", () => {
  for (const other of ['gunship', 'interceptor']) {
    const { sim } = aboard();
    yours(sim, ' aboard');
    assert.ok(sim.changeShip(maxedShip(other, 'compact'), sim.loadout, []), `no change to the ${other}`);
    yours(sim, `, changed to the ${other}`);
    assert.ok(sim.launch(), 'no launch');
    yours(fly(sim, 5), `, the ${other} launched`);
  }
});
test('…and when it is lost, and in the next sector flown', () => {
  const sim = quiet();
  killPlayer(sim);
  assert.ok(!sim.player.alive, 'it lives');
  yours(sim, ', lost');
  yours(fly(bossFight('prism'), 1), ' in the next');
});

// What a ship over your base is given comes as the fight goes on (as it lands, breaks through, is hit, comes home), so all who are there are looked at all through one.
const ALL = { ...withPosts(BASES.full, undefined, 4), sat: { level: 4 } };
const ATTACKS = {
  'a siege of your base and its outposts': { base: ALL, size: 'siege', raided: true, wing: true },
  'an attack on it in space': { base: ALL, kind: 'space', wing: true },
  'an attack above and below at once': { base: ALL, kind: 'both', way: 'between', size: 'siege' },
};
for (const [name, o] of Object.entries(ATTACKS)) {
  test(`${name}: …and so have all who come, and all that stands there, to its end`, () => {
    let steps = 0;
    const roles = new Set();
    flyBaseFight({ hands: 'average', sector: 12, seed: 103, ...o, watch(sim) {
      if (steps++ % 30) return;
      const ships = [...sim.enemies, ...sim.wing, ...sim.standing];
      for (const s of ships) roles.add(s.role ?? s.stand.kind);
      alike(ships);
      yours(sim, ` at ${sim.time.toFixed(0)} s`);
    } });
    for (const role of ['dropship', 'wingman', ...(o.kind === 'space' ? [] : ['vehicle', 'tower'])]) assert.ok(roles.has(role), `no ${role} came`);
  });
}
