// The airfield's models (src/gen/shipkit/airfield.js): a lamp for each fighter there, doors that go up, and pieces that go one at a burst.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RESERVE } from '../src/gen/airfieldplan.js';
import { FIELD_UNIT, drawFalls, drawField } from '../src/gen/shipkit/airfield.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DESIGNS_OF_AIRFIELD } from '../src/gen/shipplan.js';

const drawn = (draw) => { const k = createKit(); draw(k); return k; };
const posed = (k, state) => k.parts.map((p) => p.pose(state));
const seen = (pose) => !pose.size || Math.min(...pose.size) > 0.01;

test('a lamp for each fighter it had, spread along the rail, and sunk in it once that one has gone', () => {
  for (const side of DESIGNS_OF_AIRFIELD) for (const full of [10, 14, 20]) {
    const k = drawn(drawField(side)), lamps = (left) => posed(k, { full, left, clock: 0 }).filter((p) => p.slide);
    assert.equal(lamps(full).length, RESERVE.most);
    for (const left of [full, 7, 1, 0]) {
      const on = lamps(left).filter((p) => seen(p) && p.slide[1] === 0);
      assert.equal(on.length, left, `${side}: ${left} of ${full}`);
      assert.equal(new Set(on.map((p) => p.slide[2].toFixed(2))).size, left);
    }
    assert.equal(lamps(3).filter(seen).length, full);
    assert.ok(Math.max(...lamps(full).filter(seen).map((p) => Math.abs(p.slide[2]))) < 60 / FIELD_UNIT);
  }
});

test('falling, each piece stands till its own burst and what is left of it is there after; its tower comes down', () => {
  for (const side of DESIGNS_OF_AIRFIELD) {
    const k = drawn(drawFalls(side)), whole = (burst) => posed(k, { burst, falls: 0 }).filter(seen).length;
    const changed = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => { const a = posed(k, { burst: n, falls: 0 }).map(seen), b = posed(k, { burst: n + 1, falls: 0 }).map(seen); return a.filter((v, i) => v !== b[i]).length; });
    assert.deepEqual(changed, [2, 2, 2, 2, 1, 2, 0, 0], side); // sheds and tanks one for one, the holes in the strip, and then the tower
    assert.equal(whole(0), whole(9) - 1);
    const [up, down] = [0, 1].map((falls) => posed(k, { burst: 9, falls }).find((p) => p.turn));
    assert.ok(up.turn[2] === 0 && Math.abs(down.turn[2]) > 1.4);
  }
});
