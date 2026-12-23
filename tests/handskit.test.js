// The scripted shooting hand (tests/handskit.js): what `hunts` adds, on a foe set where the bare hand lets it be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { HANDS, shooter } from './handskit.js';

/** A ship at `pos`, its nose down -z (turned half round about y for `back`), flying at `vel`. */
const flight = (pos, vel = [0, 0, -70], back = false) => ({
  position: new Vector3(...pos), velocity: new Vector3(...vel), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), back ? Math.PI : 0),
});
/** A sim of you at the origin and one foe `role` in `mode`, as much of one as the hand reads. */
const field = (foe, role = 'skimmer', mode = 'attack') => ({
  time: 1, aid: {}, enemies: [{ role, alive: true, friendly: false, flight: foe, ai: { mode }, dmg: {} }],
  player: { flight: flight([0, 0, 0]), secondaries: [], selected: 0, hasLead: false, target: null },
});
const hand = (hunts) => shooter({ ...HANDS.good, wander: 0 }, 1, { hunts });

test('a foe keeping station close ahead is flown past by the bare hand and shot by a hunter', () => {
  const sim = () => field(flight([0, 0, -50]));
  assert.equal(hand(false)(sim()).fire, false);
  assert.equal(hand(true)(sim()).fire, true);
});

test('a hunter slows to turn onto a foe close behind, and goes round to a shut shell\'s mouth', () => {
  assert.equal(hand(true)(field(flight([0, 0, 50]))).throttle, 0);
  // A shell 300 ahead with its mouth away from you: a hunter holds fire and makes for the far side of it.
  const shut = () => field(flight([0, 0, -300], [0, 0, 0]), 'barbshell', 'shut');
  assert.equal(hand(false)(shut()).fire, true);
  assert.equal(hand(true)(shut()).fire, false);
});
