// The prison barge is shaped while she is warned of, 3 ms of each frame (render/kitbuild.js), and must stand ready before she comes: what there is to
// do is held here by its triangles and its slices, whatever computer it is on; its time by hand, tests/tools/buildtime.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createKit } from '../src/gen/shipkit/kit.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { BARGE } from '../src/gen/warships/barge.js';
import { CUTS, LENGTH, bargePlan, lostPlan } from '../src/gen/warships/bargelayout.js';
import { MAX_WRECK_HULKS } from '../src/sim/wreck.js';
import { createRig } from '../src/gen/warships/fittings.js';
import { buildSlices, get, peek, pending, want } from '../src/render/kitbuild.js';

const MOST = 185000; // triangles: at this she takes 180 to 200 of the warning's 240 frames in Node, and stands ready some 3 s into it in the browser
const STEP = 13500;  // …and what one step of her drawing puts down, at most

test('she is no more to shape than her warning has time for, and is drawn in small steps', () => {
  const k = createKit(), rig = createRig(k, BARGE.fittings.map((f) => f.name));
  let was = 0, most = 0;
  const steps = BARGE.draw(k, rig);
  for (let done = false; !done; was = k.size()) { ({ done } = steps.next()); most = Math.max(most, k.size() - was); }
  assert.ok(most <= STEP, `${most} triangles in one step`);
  want({ warship: BARGE }, true);
  let slices = 0;
  for (; pending() > 0; slices++) buildSlices(0);
  const triangles = peek({ warship: BARGE }, true).geometry.attributes.position.count / 3;
  assert.ok(triangles <= MOST, `${triangles} triangles`);
  assert.ok(slices > triangles / 400 && slices < 800, `${slices} slices`);
});

test('she is as long as she is said to be, and shorter than every capital ship: they are the largest there are but for the Gate', () => {
  const { position } = get({ warship: BARGE }, true).geometry.attributes;
  let fore = Infinity, aft = -Infinity;
  for (let v = 0; v < position.count; v++) { fore = Math.min(fore, position.getZ(v)); aft = Math.max(aft, position.getZ(v)); }
  const drawn = (aft - fore) * BARGE.unit;
  assert.ok(Math.abs(drawn - LENGTH) < 1, `drawn ${drawn.toFixed(1)} long`);
  assert.equal(BARGE.length, LENGTH);
  for (const { name, length } of Object.values(CAPITAL_PLANS)) assert.ok(drawn < length, `${drawn.toFixed(0)}, the ${name} ${length}`);
});

test('she is cut across in two places, and each of her nine pieces lies in its own third of her', () => {
  const { broken, geometry, lots } = peek({ warship: BARGE }, true), { position } = geometry.attributes, ends = [-Infinity, ...CUTS, Infinity];
  assert.equal(broken.length, 9);
  assert.equal(broken.reduce((sum, g) => sum + g.index.count, 0) > 0 && new Set(broken.map((g) => g.index)).size, 1, 'one list of triangles, theirs and what is left without a block');
  for (const [n, g] of broken.entries()) {
    const { start, count } = g.drawRange;
    let out = 0;
    for (let i = start; i < start + count; i += 3) {
      const z = [0, 1, 2].reduce((sum, c) => sum + position.getZ(g.index.array[i + c]) * BARGE.unit / 3, 0);
      if (z < ends[n % 3] - 60 || z > ends[(n % 3) + 1] + 60) out++;
    }
    assert.ok(count > 3000 && out / (count / 3) < 0.02, `piece ${n}: ${count / 3} triangles, ${out} of them out of its third`);
  }
  const whole = bargePlan(), middle = (g) => g.boundingSphere.center.clone().multiplyScalar(BARGE.unit), all = position.count;
  assert.ok(whole.breaks.reduce((n, b) => n + b.spheres.length, 0) <= MAX_WRECK_HULKS, 'a hulk for each sphere that stands for her');
  const agree = (left, { breaks }) => { assert.equal(left.length, breaks.length); left.forEach((g, i) => assert.ok(middle(g).distanceTo(new Vector3(...breaks[i].center)) < 130, `piece ${i} ${middle(g).distanceTo(new Vector3(...breaks[i].center)).toFixed(0)} from where the sim has it`)); };
  agree(broken, whole);
  for (const side of [-1, 1]) {
    const plan = lostPlan(whole, side);
    agree(broken.filter((_, n) => !BARGE.sheds[plan.shed].includes(n)), plan);
    assert.ok(middle(lots[plan.shed].lost).x * side > 120, 'the block that goes is the one on that side');
    const far = (at, { center }) => new Vector3(...at).distanceTo(new Vector3(...center)), gone = whole.breaks.filter((b) => !plan.breaks.some((o) => o.center === b.center));
    for (const [, at] of plan.falls.runs) assert.ok(Math.min(...plan.breaks.map((b) => far(at, b))) < Math.min(...gone.map((b) => far(at, b))), `a blast at ${at.map(Math.round)}, where the block was`);
  }
  for (const { lost, rest } of lots) assert.equal(lost.drawRange.count + rest.drawRange.count, all, 'what goes and what stands are all of her');
});
