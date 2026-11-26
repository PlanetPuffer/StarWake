// A gravity well (src/sim/wells.js), apart from any boss: its pull, its swirl and its pulse, as data on whoever
// carries it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Line3, Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { SHIPS } from '../src/sim/progress.js';
import { bentLead, createWell, placeWell, pulseLevel, pullOfWells, stepWell, surgeShare, wellPull } from '../src/sim/wells.js';

const STEADY = Object.freeze({ strength: 80, core: 100, reach: 500, swirl: 0, bend: 0, at: [0, 0, 0], pulse: null });
const PULSE = Object.freeze({ period: 10, rest: 0.3, rise: 1.5, hold: 2.5, fall: 1 });
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
/** A carrier as the well sees one: where it is and which way it faces. */
const carrier = (x = 0, y = 0, z = 0, q = new Quaternion()) => ({ flight: { position: new Vector3(x, y, z), quaternion: q } });
const placed = (spec, at = carrier()) => {
  const w = createWell(spec);
  placeWell(w, at);
  return w;
};

test('a well pulls with its full strength inside its core, falling evenly to nothing at its reach', () => {
  const w = placed(STEADY), out = new Vector3();
  assert.ok(wellPull(w, new Vector3(50, 0, 0), out).distanceTo(new Vector3(-80, 0, 0)) < 1e-9);
  assert.ok(wellPull(w, new Vector3(0, 300, 0), out).distanceTo(new Vector3(0, -40, 0)) < 1e-9);
  assert.equal(wellPull(w, new Vector3(0, 0, 500), out).length(), 0);
  assert.equal(wellPull(w, new Vector3(600, 0, 0), out).length(), 0);
  assert.ok(wellPull(w, new Vector3(300, 0, 0), out, 2).distanceTo(new Vector3(-80, 0, 0)) < 1e-9, 'scaled');
});

test('its swirl runs round its axis, by the right hand, on top of its pull inward', () => {
  const w = placed({ ...STEADY, swirl: 0.5 }), out = new Vector3();
  assert.ok(wellPull(w, new Vector3(300, 0, 0), out).distanceTo(new Vector3(-40, 0, -20)) < 1e-9, out.toArray().join());
  const tipped = placed({ ...STEADY, swirl: 0.5 }, carrier(0, 0, 0, new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)));
  assert.ok(near(tipped.axis.z, 1), 'its axis is its carrier\'s up');
  assert.ok(wellPull(tipped, new Vector3(300, 0, 0), out).distanceTo(new Vector3(-40, 20, 0)) < 1e-9, out.toArray().join());
});

test('its centre is its carrier\'s point `at`, in the carrier\'s frame', () => {
  const w = placed({ ...STEADY, at: [0, 0, -10] }, carrier(5, 0, 0, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)));
  assert.ok(w.center.distanceTo(new Vector3(-5, 0, 0)) < 1e-9, w.center.toArray().join());
});

test('at its exact centre it pulls nothing, and never NaN', () => {
  const w = placed({ ...STEADY, swirl: 0.5 }), out = new Vector3(9, 9, 9);
  wellPull(w, new Vector3(), out);
  assert.deepEqual(out.toArray(), [0, 0, 0]);
});

test('a pulse rises over its tell, holds and falls from the start of its cycle, then rests', () => {
  assert.ok(near(pulseLevel(PULSE, 0), 0.3), 'its rise begins at its rest');
  assert.ok(near(pulseLevel(PULSE, 0.75), 0.65), "half way up at the rise's middle");
  assert.ok(near(pulseLevel(PULSE, 1.6), 1));
  assert.ok(near(pulseLevel(PULSE, 3.9), 1));
  assert.ok(near(pulseLevel(PULSE, 4.5), 0.65));
  assert.ok(near(pulseLevel(PULSE, 5), 0.3));
  assert.ok(near(pulseLevel(PULSE, 9.9), 0.3), 'resting out the cycle');
});

test('a steady well is at its full strength', () => {
  const w = createWell(STEADY);
  assert.equal(w.level, 1);
  assert.equal(stepWell(w, 1 / 60), false);
  assert.equal(w.level, 1);
});

test('stepping a pulsed well reports the step its rise begins, once a cycle, after a rest to start', () => {
  const w = createWell({ ...STEADY, pulse: PULSE });
  assert.ok(near(w.level, 0.3));
  const at = [];
  for (let i = 1; i <= 1200; i++) if (stepWell(w, 1 / 60)) at.push(i / 60);
  assert.equal(at.length, 2, at.join());
  assert.ok(Math.abs(at[0] - 5) < 0.02 && Math.abs(at[1] - 15) < 0.02, at.join());
});

test("a period of the carrier's phase replaces the spec's, shortening its rest", () => {
  const w = createWell({ ...STEADY, pulse: PULSE });
  const at = [];
  for (let i = 1; i <= 900; i++) if (stepWell(w, 1 / 60, 6)) at.push(i / 60);
  assert.ok(Math.abs(at[0] - 1) < 0.02 && Math.abs(at[1] - 7) < 0.02, at.join());
});

/** Steps `w` by `dt` at `period` for `seconds`, failing if its level ever rises in a surge that was not announced; returns the surges. */
const toldFirst = (w, seconds, period, dt = 1 / 60) => {
  const { rise, hold, fall } = w.spec.pulse, surge = rise + hold + fall;
  let told = w.clock < surge, surges = 0; // a surge under way was told as it began
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const rest = w.level;
    if (stepWell(w, dt, period)) { told = true; surges++; }
    if (w.level > rest + 1e-9) assert.ok(told, `the pull rose from ${rest.toFixed(3)} to ${w.level.toFixed(3)} with no tell`);
    if (w.clock >= surge) told = false; // its surge has run: the next must be told again
  }
  return surges;
};

test('a period shortened mid-rest never starts a surge part way up: the rise is always announced and begins at rest', () => {
  for (const before of [1, 2, 3, 4, 4.9]) {
    const w = createWell({ ...STEADY, pulse: PULSE });
    toldFirst(w, before, 10);
    for (const period of [8, 7, 3]) toldFirst(w, 12, period);
  }
});

test('a pulse whose surge outlasts its period still surges every cycle, announced', () => {
  const w = createWell({ ...STEADY, pulse: PULSE });
  assert.ok(toldFirst(w, 20, 4) >= 3);
});

test('wells add their pulls, a shot\'s times each one\'s bend, and a carrier\'s own well skips it', () => {
  const a = carrier(0, 0, 0), b = carrier(400, 0, 0);
  const wa = placed({ ...STEADY, bend: 3 }, a), wb = placed({ ...STEADY, bend: 0 }, b);
  const pos = new Vector3(200, 0, 0), out = new Vector3();
  assert.ok(pullOfWells([wa, wb], pos, out).length() < 1e-9, 'equal and opposite');
  assert.ok(pullOfWells([wa, wb], pos, out, true).distanceTo(new Vector3(-180, 0, 0)) < 1e-9, 'only the bending well bends a shot');
  assert.ok(pullOfWells([wa, wb], pos, out, false, a).distanceTo(new Vector3(60, 0, 0)) < 1e-9, 'a carrier\'s own skipped');
});

test('a lead through the wells hits where a straight one misses, a shot flown as the world flies one', () => {
  const w = placed({ ...STEADY, strength: 80, core: 150, reach: 900, swirl: 0.5, bend: 4 });
  const from = new Vector3(450, 0, 0), at = new Vector3(0, 0, 0), still = new Vector3(), speed = 420, life = 1.5;
  /** Where a shot aimed at `aim` comes nearest `at`. */
  const miss = (aim) => {
    const p = from.clone(), v = aim.clone().sub(from).normalize().multiplyScalar(speed), out = new Vector3();
    let best = Infinity;
    for (let t = 0; t < life; t += 1 / 60) {
      v.addScaledVector(pullOfWells([w], p, out, true), 1 / 60);
      const was = p.clone();
      p.addScaledVector(v, 1 / 60);
      best = Math.min(best, new Line3(was, p).closestPointToPoint(at, true, out).distanceTo(at)); // along its travel, as hits are found
    }
    return best;
  };
  assert.ok(miss(at) > 15, `straight at it misses by ${miss(at).toFixed(1)}`);
  const lead = bentLead([w], { from, carry: still, speed, life }, at, still, new Vector3());
  assert.ok(miss(lead) < 1, `led round the pull, ${miss(lead).toFixed(2)}`);
  const none = bentLead([], { from, carry: still, speed, life }, at, still, new Vector3());
  assert.ok(none.distanceTo(at) < 1e-6, 'with no well, the straight lead');
  assert.ok(bentLead([w], { from, carry: still, speed, life, except: w.carrier }, at, still, new Vector3()).distanceTo(at) < 1e-6, 'its carrier\'s own shots are not bent');
});

test("the maelstrom's well: every ship boosting gains on it, even at its core and its peak, and at rest cruising holds anywhere", () => {
  const { strength, swirl, pulse } = ROLE_STATS.maelstrom.well;
  const most = strength * Math.hypot(1, swirl), slowest = Math.min(...Object.values(SHIPS).map((s) => s.speed)); // speed scales accel
  const boost = FLIGHT_DEFAULTS.accel * 3 * slowest, cruise = FLIGHT_DEFAULTS.accel * slowest;
  assert.ok(most < boost, `${most.toFixed(1)} against the slowest boost's ${boost.toFixed(1)}`);
  assert.ok(most * pulse.rest < cruise, `${(most * pulse.rest).toFixed(1)} at rest against the slowest cruise's ${cruise.toFixed(1)}`);
});

test('a lead through the wells converges wherever the shooter and target are, and a shot too short-lived to fly gets the straight lead', () => {
  const w = placed({ ...STEADY, strength: 85, core: 150, reach: 900, swirl: 0.5, bend: 4 });
  const speed = 420, life = 1.5, still = new Vector3(), dt = 1 / 60;
  /** How near a shot from `from` aimed at `aim` comes to `at`, moving at `vel`, along each step's travel. */
  const miss = (from, aim, at, vel) => {
    const p = from.clone(), v = aim.clone().sub(from).normalize().multiplyScalar(speed), g = new Vector3(), q = new Vector3();
    let best = Infinity;
    for (let t = dt; t <= life + 1e-9; t += dt) {
      v.addScaledVector(pullOfWells([w], p, g, true), dt);
      const was = p.clone();
      p.addScaledVector(v, dt);
      q.copy(at).addScaledVector(vel, t);
      best = Math.min(best, new Line3(was, p).closestPointToPoint(q, true, g).distanceTo(q));
    }
    return best;
  };
  let worst = 0;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, from = new Vector3(Math.cos(a) * (300 + (k % 4) * 80), ((k % 3) - 1) * 120, Math.sin(a) * 420);
    const at = new Vector3(Math.cos(a * 3) * 85, 0, Math.sin(a * 3) * 85), vel = new Vector3(Math.sin(a) * 20, 0, Math.cos(a) * 20);
    worst = Math.max(worst, miss(from, bentLead([w], { from, carry: still, speed, life }, at, vel, new Vector3()), at, vel));
  }
  assert.ok(worst < 0.5, `its worst miss: ${worst.toFixed(2)}`);
  const from = new Vector3(450, 0, 0), at = new Vector3(0, 0, 50);
  bentLead([w], { from, carry: still, speed, life }, at, still, new Vector3()); // leaves its last miss behind
  const short = bentLead([w], { from, carry: still, speed, life: dt / 2 }, at, still, new Vector3());
  assert.ok(short.distanceTo(at) < 1e-6, `the straight lead, not the last call's miss: ${short.toArray().join()}`);
});

test('how far through a surge a well is: 0 at rest or steady, 1 at its peak', () => {
  const w = createWell({ ...STEADY, pulse: PULSE });
  assert.equal(surgeShare(w), 0);
  w.level = 0.65;
  assert.ok(near(surgeShare(w), 0.5));
  w.level = 1;
  assert.equal(surgeShare(w), 1);
  assert.equal(surgeShare(createWell(STEADY)), 0);
  assert.equal(surgeShare(createWell({ ...STEADY, pulse: { ...PULSE, rest: 1 } })), 0);
});
