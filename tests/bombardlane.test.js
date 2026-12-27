// The Bombard's lane belongs to its gun (the owner, 27 December 2026: its lines did not align with the ship): at every
// moment its lane is lit it starts at the muzzle as the ship stands and lies along the barrel, and its shell flies down
// its middle. Both Bombards: the one that leads a wave (cruiserwave.js) and the fleet battle's (cruiser.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { lanePoint, shellAt } from '../src/sim/broadside.js';
import { CAPITAL_KEEP, bodyGap } from '../src/sim/bodyclear.js';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../src/sim/capital.js';
import { CRUISER_PACE, GREAT_GUN } from '../src/sim/cruiser.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';

/** A battle under way for `side`, no fleet ship in the way. */
const battle = (side, seed) => { const sim = launched(battleSector({ seed, side, rival: side === 'compact' ? 'hegemony' : 'compact' })); return { sim, ...capitalsOf(sim) }; };
const MUZZLE_OFF = 1, ASKEW = 0.02; // units, radians
const _at = new Vector3(), _way = new Vector3(), _lane = new Vector3();

/** `sim` run till `c` has fired twice: at every step its lane is lit, on the muzzle and along the barrel; its shell on the lane's line. */
function watch(sim, c, move = () => {}) {
  let lit = 0, flown = 0, off = 0, askew = 0, stray = 0;
  for (let i = 0; i < 90 / DT && c.shots < 3; i++) {
    move(i * DT);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const v = c.volley, s = v?.shells[0];
    if (!s) continue;
    _way.set(0, 0, -1).applyQuaternion(c.flight.quaternion);
    if (s.state === 'laid') {
      lit++;
      _at.fromArray(c.plan.muzzle).applyQuaternion(c.flight.quaternion).add(c.flight.position);
      off = Math.max(off, _at.distanceTo(s.from));
      askew = Math.max(askew, _way.angleTo(_lane.copy(s.to).sub(s.from)));
    } else if (s.state === 'away') {
      flown++;
      lanePoint(s, shellAt(v, s), _at).sub(s.from);
      stray = Math.max(stray, _at.addScaledVector(_lane.copy(s.to).sub(s.from).normalize(), -_at.dot(_lane)).length());
    }
  }
  assert.ok(lit > GREAT_GUN.charge / DT && flown > 0, `lit ${lit} steps, flew ${flown}`);
  assert.ok(off < MUZZLE_OFF, `the lane starts ${off.toFixed(1)} off the muzzle`);
  assert.ok(askew < ASKEW, `the lane lies ${askew.toFixed(3)} rad off the barrel`);
  assert.ok(stray < 0.01, `the shell strays ${stray.toFixed(2)} from its lane`);
}

test('the Bombard leading a wave: its lane is on its gun as it swings, lies still and fires', () => {
  for (const seed of [3, 8]) {
    const sim = openSpace(squadronSim({ wing: 0, seed })), c = sim.callCruiser('bombard', new Vector3(0, 0, -1));
    sim.invincible = true;
    for (let i = 0; i < (CAPITAL_ARRIVAL + 0.1) / DT; i++) sim.step(DT, controls(sim));
    sim.drainEvents();
    watch(sim, c, (t) => sim.player.flight.position.set(Math.sin(t * 0.4) * 150, Math.sin(t * 0.23) * 60, 0)); // somebody to swing after
  }
});

test('the fleet battle\'s Bombard: the same', () => {
  for (const [side, seed] of [['compact', 3], ['hegemony', 5]]) {
    const { sim, ours, theirs } = battle(side, seed), c = sim.cruisers.find((k) => k.design === 'bombard');
    watch(sim, c, () => {
      for (const cap of [ours, theirs]) cap.hullBar.hp = cap.hullBar.max;
      for (const p of c.parts) if (p.alive) p.dmg.hull = p.dmg.hullMax;
    });
  }
});

test('with nobody it can see, it goes on after where you were, and stops to fire once it sees you', () => {
  const sim = openSpace(squadronSim({ wing: 0, seed: 3 })), c = sim.callCruiser('bombard', new Vector3(0, 0, -1)), was = new Vector3();
  sim.invincible = true;
  let still = 0, most = 0;
  for (let i = 0; i < 60 / DT; i++) {
    if (i > 8 / DT) sim.player.stormed = true;
    was.copy(c.flight.position);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    still = c.arrival > 0 || c.flight.position.distanceTo(was) > 0.5 * DT ? 0 : still + DT;
    most = Math.max(most, still);
  }
  assert.ok(most < GREAT_GUN.charge + 1, `it stood for ${most.toFixed(0)} s`);
  sim.player.stormed = false;
  watch(sim, c);
});


test('about to fire close by a planet, it is not thrown out of its place', () => {
  const { sim } = battle('compact', 3), c = sim.cruisers.find((k) => k.design === 'bombard'), was = new Vector3();
  const way = c.flight.velocity.clone().normalize(), radius = 200;
  let planet = null, most = 0;
  for (let i = 0; i < 60 / DT && c.shots < 1; i++) {
    if (!planet && c.wait < GREAT_GUN.charge + 4) { // square in its way, as near as it may come to one
      planet = { kind: 'planet', pos: c.flight.position.clone().addScaledVector(way, radius + 200), radius, harm: radius };
      planet.pos.addScaledVector(way, CAPITAL_KEEP - bodyGap(c.hull, c.flight.position, c.flight.quaternion, planet));
      sim.bodies.push(planet);
    }
    was.copy(c.flight.position);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (planet) most = Math.max(most, c.flight.position.distanceTo(was) / DT);
  }
  assert.ok(planet && c.shots === 1, 'it fired');
  assert.ok(most <= CRUISER_PACE * CAPITAL_SPEED + 1e-6, `it moved at ${most.toFixed(0)} a second`);
});
