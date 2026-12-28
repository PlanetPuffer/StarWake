// The Devilfish as it is heard (src/audio/devilfish.js, devilfishear.js): a sign for every attack, no two alike, each as long as its
// warning, and a sound for what every attack then does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createDevilfishEar } from '../src/audio/devilfishear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { RAY } from '../src/sim/devilfishattacks.js';
import { attacked, ray } from './raykit.js';

/** An ear, and what it played: `[name, args, place]`. */
function ear() {
  const played = [];
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], `${name} is a sound`); played.push([name, args.slice(0, SOUNDS[name].takes), args[SOUNDS[name].takes]]); } });
  return { played, told: createDevilfishEar(audio, (pos, how) => ({ ...how })).told };
}
const lasts = ([name, args]) => (typeof SOUNDS[name].dur === 'function' ? SOUNDS[name].dur(...args) : SOUNDS[name].dur);

test('every attack has a warning of its own, over as the attack begins, loud enough wherever it is if it is for you', () => {
  const signs = Object.keys(RAY).map((what) => {
    const { played, told } = ear();
    told({ type: 'ray', what, pos: new Vector3(), id: 7, mate: false });
    told({ type: 'ray', what, pos: new Vector3(), id: 7, mate: true });
    const [mine, theirs] = played;
    assert.equal(played.length, 2, what);
    assert.equal(SOUNDS[mine[0]].bus, 'warn', what);
    assert.ok(Math.abs(lasts(mine) - RAY[what].tell - (what === 'breach' ? RAY.breach.rises + 0.72 : 0)) < 1e-9, `${what}: ${lasts(mine)} s`);
    assert.ok(mine[2].least > 0.3 && theirs[2].least === 0 && mine[2].of === 7, what);
    return mine[0];
  });
  assert.equal(new Set(signs).size, signs.length);
});

test("the ripple's notes leave out the gun that is dark, whichever it is; a torn wing has but three", () => {
  const notes = (dark) => { const at = []; SOUNDS.rayLights.play({ tone: (type, f) => { if (type === 'triangle') at.push(Math.round(7 * Math.log2(f / 392))); } }, 0, null, 0.9, dark); return at; };
  assert.deepEqual([2, 3, 4, -1].map(notes), [[0, 1, 3, 4, 5, 6], [0, 1, 2, 4, 5, 6], [0, 1, 2, 3, 5, 6], [0, 1, 2]]);
  for (let seed = 1; seed <= 4; seed++) {
    const { events, act } = attacked(ray({ seed }), 'ripple');
    assert.equal(events.find((e) => e.what === 'ripple').dark, act.dark[0]);
  }
});

test('all it does is heard, but its letting go, its hits and its glow, which your ship tells', () => {
  const heard = new Set(), dumb = new Set();
  for (const what of Object.keys(RAY)) for (const seed of [1, 2, 3]) { // (it holds what it catches less than half the time)
    for (const ev of [...attacked(ray({ seed, stage: 3 }), what).events, ...(what === 'horns' ? attacked(ray({ seed }), what, { out: true }).events : [])]) if (ev.type === 'ray') {
      const { played, told } = ear();
      told(ev);
      (played.length ? heard : dumb).add(ev.what);
    }
  }
  assert.deepEqual([...heard].sort(), [...Object.keys(RAY), 'again', 'beam', 'closed', 'cut', 'gun', 'held', 'shut', 'snap', 'tight', 'walls'].sort());
  assert.deepEqual([...dumb].sort(), ['cling', 'freed', 'hit']);
});
