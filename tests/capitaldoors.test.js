// The Bastion's armoured bay doors (see src/sim/capitaldoors.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §1, "the Bastion's bay doors"): a shut door is a solid of its hull across its bay's mouth, so nothing flies or shoots
// in; opened, it swings open over DOOR_OPENING, a solid until it is open all the way, is gone from the hull for a few
// seconds, then is a solid again as it swings shut; jammed, it stays open for good.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { createCapital } from '../src/sim/capital.js';
import { DOOR_HOLD, DOOR_OPENING, doorShut, jamDoor, openDoor, stepDoors } from '../src/sim/capitaldoors.js';
import { hullPoint, shipHit } from '../src/sim/boss.js';

const bastion = () => {
  const cap = createCapital(1, BASTION, new Vector3(100, 0, -300), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.4));
  cap.arrival = 0;
  return cap;
};

/** A segment from 60 out in front of bay `i`'s mouth to its middle, in the world. */
function intoBay(cap, i) {
  const b = cap.plan.bays[i], c = new Vector3(...b.center), open = new Vector3(...b.open);
  return [hullPoint(cap, c.clone().addScaledVector(open, 60), new Vector3()), hullPoint(cap, c, new Vector3())];
}

/** Whether a segment into bay `i` meets its hull before the bay's middle (its door). */
const blocked = (cap, i) => {
  const [a, b] = intoBay(cap, i), t = shipHit(cap, a, b, 0, 1);
  return t !== null && t < 0.95;
};

test('a Bastion jumps in with every door shut, each a solid across its bay\'s mouth; a Meridian has no doors', () => {
  const cap = bastion();
  assert.equal(cap.doors.length, BASTION.bays.length);
  BASTION.bays.forEach((_, i) => {
    assert.ok(doorShut(cap, i), `door ${i}`);
    assert.ok(blocked(cap, i), `bay ${i} is shut to a shot or a ship`);
  });
  const m = createCapital(2, MERIDIAN, new Vector3(), new Quaternion());
  assert.deepEqual(m.doors, []);
  assert.equal(doorShut(m, 0), false, 'a bay without a door is never shut');
});

/** Step `cap`'s doors `seconds` on, 0.05 s at a time. */
const stepFor = (cap, seconds) => {
  for (let t = 0; t < seconds - 1e-9; t += 0.05) stepDoors(cap, 0.05);
};

test('an opened door swings open, a solid until it is open all the way; open, it is gone from the hull for DOOR_HOLD', () => {
  const cap = bastion(), solids = cap.hull.solids.length;
  openDoor(cap, 3);
  stepFor(cap, DOOR_OPENING - 0.1);
  assert.ok(cap.doors[3].swing > 0.5 && cap.doors[3].swing < 1, 'swinging');
  assert.ok(doorShut(cap, 3) && blocked(cap, 3), 'still a solid while it swings');
  stepFor(cap, 0.15);
  assert.equal(doorShut(cap, 3), false);
  assert.equal(cap.hull.solids.length, solids - 1, 'its solid gone from the hull');
  assert.ok(!blocked(cap, 3), 'its mouth open to fly or shoot into');
  assert.ok(blocked(cap, 2), 'the others still shut');
  assert.ok(DOOR_HOLD >= 2 && DOOR_HOLD <= 6, `held open ${DOOR_HOLD} s: a few seconds`);
  stepFor(cap, DOOR_HOLD - 0.15);
  assert.equal(doorShut(cap, 3), false, 'still open just before its hold is up');
  stepFor(cap, 0.2);
  assert.ok(doorShut(cap, 3) && cap.doors[3].swing > 0, 'swinging shut');
  assert.equal(cap.hull.solids.length, solids, 'a solid again as it starts to shut');
  assert.ok(blocked(cap, 3));
  stepFor(cap, DOOR_OPENING);
  assert.equal(cap.doors[3].swing, 0, 'shut');
});

test('opening a door again holds it open from then, and one swinging shut swings open again', () => {
  const cap = bastion(), solid = cap.doors[0].solid;
  openDoor(cap, 0);
  stepFor(cap, DOOR_OPENING + DOOR_HOLD - 0.5);
  openDoor(cap, 0);
  stepFor(cap, 1);
  assert.equal(doorShut(cap, 0), false);
  assert.ok(!cap.hull.solids.includes(solid));
  openDoor(cap, 0, 10);
  stepFor(cap, 8);
  assert.equal(doorShut(cap, 0), false, 'held as long as it is asked');
  stepFor(cap, 2.2);
  assert.ok(doorShut(cap, 0) && cap.doors[0].swing > 0.5, 'swinging shut');
  openDoor(cap, 0);
  stepFor(cap, DOOR_OPENING);
  assert.equal(doorShut(cap, 0), false, 'open again');
  assert.equal(cap.hull.solids.filter((s) => s === solid).length, 0, 'never in the hull twice over');
  stepFor(cap, DOOR_HOLD + DOOR_OPENING + 0.1);
  assert.equal(cap.hull.solids.filter((s) => s === solid).length, 1, 'and back once when shut');
});

test('a jammed door swings open and stays so for good', () => {
  const cap = bastion();
  jamDoor(cap, 5);
  assert.ok(doorShut(cap, 5), 'swinging open first');
  stepFor(cap, 120);
  assert.equal(doorShut(cap, 5), false);
  assert.ok(cap.doors[5].jammed);
  assert.ok(!blocked(cap, 5));
  openDoor(cap, 5);
  stepDoors(cap, 120);
  assert.equal(doorShut(cap, 5), false);
});
