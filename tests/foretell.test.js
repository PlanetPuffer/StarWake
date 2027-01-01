import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { arena, controls, DT } from './simkit.js';
import { createForeteller } from '../src/sim/foretell.js';
import { createFlightState, FLIGHT_DEFAULTS, forwardOf, rightOf, stepFlight, upOf } from '../src/sim/flight.js';

const AHEAD = 2;
/** How far from where it said, `AHEAD` s before, `fly` (what you do at `t` s) takes you: the worst of ten looks once it has gone on a while; and how far straight on would have been. */
function off(fly, { from = 3, see = () => true } = {}) {
  const sim = arena({}, {}, 1), fore = createForeteller(), said = [], { flight } = sim.player;
  let worst = 0, straight = 0;
  for (let t = 0, n = 0; t < from + 3 + AHEAD; t += DT, n++) {
    sim.step(DT, controls(sim, fly(flight.quaternion, t)));
    sim.drainEvents();
    if (see(t)) fore.sees(sim.player, sim.time);
    for (const s of said) if (Math.abs(t - s.t - AHEAD) < DT / 2) { worst = Math.max(worst, s.at.distanceTo(flight.position)); straight = Math.max(straight, s.on.distanceTo(flight.position)); }
    if (t > from && n % 18 === 0) said.push({ t, at: fore.at(flight, AHEAD, new Vector3()), on: flight.position.clone().addScaledVector(flight.velocity, AHEAD) });
  }
  return { worst, straight };
}
const way = (q, aside, up) => forwardOf(q, new Vector3()).addScaledVector(rightOf(q, new Vector3()), aside).addScaledVector(upOf(q, new Vector3()), up).normalize();

test('whoever flies straight, holds a turn or a climb, or goes round and round as they climb is foretold two seconds on', () => {
  for (const [who, fly] of Object.entries({ straight: () => ({ throttle: 1 }), turning: (q) => ({ throttle: 1, aimDir: way(q, 0.5, 0) }), climbing: (q) => ({ throttle: 1, aimDir: way(q, 0, 0.3) }), both: (q) => ({ throttle: 1, aimDir: way(q, 0.3, 0.2) }) })) {
    const got = off(fly);
    assert.ok(got.worst < 12, `${who}: ${got.worst}`);
    if (who !== 'straight') assert.ok(got.straight > 40, `${who}, straight on: ${got.straight}`);
  }
});
test('whoever turns the other way once foretold is not where it said', () => {
  const { worst } = off((q, t) => ({ throttle: 1, aimDir: way(q, t < 4 ? 0.5 : -0.5, 0) }));
  assert.ok(worst > 30, `${worst}`);
});
test('one not seen, one seen anew after a while, one knocked about and one that slides are foretold straight on', () => {
  const fore = createForeteller(), flight = createFlightState({ position: new Vector3(1, 2, 3) }), ship = { flight };
  const on = (s) => flight.position.clone().addScaledVector(flight.velocity, s), straight = () => fore.at(flight, AHEAD, new Vector3()).distanceTo(on(AHEAD)) < 1e-6;
  let time = 0;
  const turns = (s, more = {}) => { for (let k = 0; k < s / DT; k++) { stepFlight(flight, { pitch: 0, yaw: 0.5, roll: 0, throttle: 1, boost: false, ...more }, FLIGHT_DEFAULTS, DT); Object.assign(flight, more.now); fore.sees(ship, time += DT); } };
  assert.ok(straight(), 'never seen');
  turns(1);
  assert.ok(!straight(), 'seen, it turns');
  time += 1; fore.sees(ship, time);
  assert.ok(straight(), 'seen anew');
  turns(1);
  turns(1, { drift: new Vector3(20, 0, 0) });
  assert.ok(flight.slides && straight(), 'slides');
  turns(1);
  assert.ok(!flight.slides && !straight(), 'and no longer');
  turns(1, { now: { knock: 1, knockMax: 1 } });
  assert.ok(straight(), 'knocked');
});
test('it makes nothing anew: it writes into what it is given', () => {
  const sim = arena({}, {}, 1), fore = createForeteller(), out = new Vector3();
  fore.sees(sim.player, 1);
  assert.equal(fore.at(sim.player.flight, 1, out), out);
  assert.equal(fore.at(sim.player.flight, 0, out).distanceTo(sim.player.flight.position), 0);
});
