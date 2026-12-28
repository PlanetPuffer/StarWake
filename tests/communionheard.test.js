// When Communion is heard (src/audio/communionear.js): one breath every 6 s with the folds', the names thicker and thinner again, your guns dull till the first tear, and a silence before the chord.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMUNION_SOUNDS, SAID } from '../src/audio/communion.js';
import { createCommunionEar } from '../src/audio/communionear.js';
import { DUCKS } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { COMMUNION, FRIENDS, createCommunion } from '../src/sim/starwakecommunion.js';
import { createRng } from '../src/core/rng.js';
import { Quaternion, Vector3 } from 'three';

const DT = 1 / 60, OURS = ['cut', 'setMuffled'];

/** Communion heard, each `hits` s into the many struck: `[name, arguments, s since it began, hits]` of all that was asked for. */
function heardThrough(hits) {
  const c = createCommunion(createRng(3)), asked = [], sim = { player: { alive: true }, starwake: { road: { communion: c } } }, left = [...hits];
  const ear = createCommunionEar(new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name] || OURS.includes(name), name); asked.push([name, args, c.v, c.hits]); } }));
  const flight = () => ({ position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3(0, 0, -60) }), you = flight(), its = flight();
  its.position.z = -200;
  const tell = { stands() {}, empties() {}, homes() {}, says() {}, mends() {}, fires() {} };
  c.begin();
  ear.told({ type: 'starwakeCommunion', what: 'opens' });
  for (let t = 0; c.on; t += DT) {
    const was = c.mode;
    c.step(DT, its, you, tell);
    if (was !== c.mode) ear.told({ type: 'starwakeCommunion', what: c.mode });
    if (c.mode === 'many' && c.t > left[0]) { left.shift(); c.struck(its.position, you); ear.told({ type: 'starwakeCommunion', what: c.mode === 'light' ? 'light' : 'tears' }); }
    ear.listen(sim);
  }
  return asked;
}
const of = (asked, name) => asked.filter(([n]) => n === name);

test('the breath comes every 6 s, the names after it, more and more, and fewer with each strip torn', () => {
  const asked = heardThrough([12, 20, 28]), breaths = of(asked, 'communionBreath').map(([, , v]) => v), names = of(asked, 'communionName');
  assert.deepEqual(breaths.map((v) => Math.round(v)), [6, 12, 18, 24, 30, 36]);
  assert.ok(names[0][2] > 6 && names[0][1][1] === 1, 'one voice at first');
  assert.ok(names.some(([, [, many]]) => many === 3));
  assert.ok(names.filter(([, , , hits]) => hits === 2).every(([, [, many]]) => many === 1));
  assert.ok(new Set(names.map(([, [who]]) => who)).size > 5 && new Set(names.map(([, [, , { side }]]) => Math.sign(side))).size === 3, 'many names, from all sides');
  assert.equal(of(asked, 'communionTears').length, 2);
});

test('your guns are dull from the sky\'s opening till the first tear', () => {
  const [, on, off, ...more] = of(heardThrough([12, 20, 28]), 'setMuffled').filter(([, [dull]], i, all) => dull !== all[i - 1]?.[1][0]); // (plain at first)
  assert.ok(on[1][0] === true && on[2] < COMMUNION.shuts);
  assert.ok(off[1][0] === false && off[3] === 1);
  assert.equal(more.length, 0);
});

test('the third hit cuts every voice; for a second and a half there is nothing, and the chord ends with the light', () => {
  const asked = heardThrough([5, 10, 15]), at = asked.findIndex(([n]) => n === 'communionLight');
  assert.deepEqual(asked[at - 1].slice(0, 2), ['cut', ['communion']]);
  assert.deepEqual(asked.slice(at + 1).filter(([n]) => n !== 'setMuffled').map(([n]) => n), ['cut']); // (what is left of it, once all of it is over)
  for (const bus of ['music', 'yours', 'guns', 'hits', 'blasts']) assert.equal(DUCKS.stilled[bus], 0, bus);
  assert.equal(DUCKS.stilled.warn, undefined, 'a warning is heard');
  assert.ok(Math.abs(COMMUNION_SOUNDS.communionLight.dur - COMMUNION.light) < 0.3);
  assert.equal(of(heardThrough([]), 'communionLight').length, 1, 'left alone it ends the same way');
});

test('left in the middle, as the sky opens or in the light, what sounds of it ends and nothing is held down after it', () => {
  for (const light of [false, true]) {
    const cuts = [], ofIt = [], ear = createCommunionEar({ cut: (of) => cuts.push(of), communionOpens: ({ of }) => ofIt.push(of), communionLight: ({ of }) => ofIt.push(of), setMuffled() {} });
    ear.told({ type: 'starwakeCommunion', what: 'opens' });
    if (light) ear.told({ type: 'starwakeCommunion', what: 'light' });
    ear.listen({ player: { alive: true }, starwake: { road: { communion: { on: true, mode: light ? 'light' : 'turn', v: 1, hits: 0 } } } });
    cuts.length = 0;
    for (let i = 0; i < 2; i++) ear.listen({ player: { alive: true } }); // another flight
    assert.deepEqual(cuts, ['communion']);
    assert.ok(ofIt.every((of) => of === 'communion'));
  }
});

test('every friend on the radar has a name to be said, in their order', () => assert.deepEqual(Object.keys(SAID), [...FRIENDS]));
