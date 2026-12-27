// The Devilfish's attacks are seen from the seat as they were drawn: over many fights by hands that keep their nose on it, its
// sign and its fire are on the screen, whole and not so near that it fills it (tests/rayseen.js says what reads).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { flyBoss } from './bossquarrykit.js';
import { SIDES, RAY, attacked, ray } from './raykit.js';
import { READS, seenBy, summed } from './rayseen.js';

/** Those that are a shape in front of you, and stand off for it. */
const SHAPES = Object.keys(RAY).filter((what) => RAY[what].holds);

/** The share of `attacks` whose sign, and it with it, is on the screen within half a second of its beginning. */
const begins = (attacks) => attacks.filter((a) => a.tell.slice(0, 10).some((s) => s.body >= READS.body && s.sign >= READS.sign)).length / attacks.length;

/** All its attacks at you in some fights, held in each stage (more of them in the last, where its shears come but now and then; enough that a share near its limit is not one seed's luck). */
const flown = [1, 2, 3].flatMap((stage) => ['average', 'good'].flatMap((hands) => Array.from({ length: stage === 3 ? 20 : 12 }, (_, i) => i + 1).flatMap((seed) => {
  const eye = seenBy();
  flyBoss({ boss: 'devilfish', number: 10, wing: 0, mates: 0, tier: 'regular', hands, seed, roster: seed, seconds: 75, level: 5, watch(sim) {
    const b = sim.boss;
    if (b?.alive) [b.phase, b.dmg.hull] = [stage, b.dmg.hullMax * [1, 0.55, 0.25][stage - 1]];
    eye.watch(sim);
  } });
  return eye.done();
})));

// [of its signs, of its fire]: the least share that reads. The signs of its shapes and of its drill are to be read, all of them; its horns
// swing wide and are upon you by the end of their sign, and its lance begins as you sit at its tail. Its body is on you as the horns, the
// breach and the great move land, the noose is a ring round you, and the drill flies on over you as it fires; a pilot who flies at its shears is soon too near to see both.
const LEAST = { ripple: [0.85, 0.75], drill: [0.85, 0.5], horns: [0.6, 0], lance: [0.6, 0.75], whip: [0.85, 0.75], cross: [0.85, 0.75], breach: [0.85, 0], noose: [0.85, 0], shears: [0.85, 0.55], wrap: [0.85, 0] };
for (const [what, [sign, fire]] of Object.entries(LEAST)) test(`the ${what} reads from the seat`, () => {
  const mine = flown.filter((a) => a.what === what), { tell, does } = summed(mine);
  assert.ok(mine.length >= 4, `${mine.length} of them came`);
  assert.ok(tell.reads >= sign, `${(100 * tell.reads).toFixed(0)}% of its signs read (at least ${100 * sign}), ${tell.off.toFixed(0)} off`);
  assert.ok(begins(mine) >= 0.8, `${(100 * begins(mine)).toFixed(0)}% of them are seen as they begin (at least 80)`);
  assert.ok(does.reads >= fire, `${(100 * does.reads).toFixed(0)}% of its fire (at least ${100 * fire}), ${does.off.toFixed(0)} off`);
});

test("in a nebula's gas, where you see but so far, it stands off nearer for them", () => {
  const begun = (fog) => {
    const kit = ray({ stage: 3 });
    kit.sim.plan.fog = fog;
    let off = null;
    attacked(kit, 'cross', { watch({ sim, boss, act }) { if (act.mode === 'tell') off ??= boss.flight.position.distanceTo(sim.player.flight.position); } });
    return off;
  };
  const clear = begun(null), murk = begun({ color: 0, density: 0.003 });
  assert.ok(clear > 400 && murk < 400 && murk > 260, `${clear.toFixed(0)} off, and ${murk.toFixed(0)}`);
});

test('for a shape it stands off, its face to you, and flies on across you: it never stops, and never comes round on the spot', () => {
  assert.deepEqual(SHAPES, ['ripple', 'whip', 'cross', 'noose', 'shears']);
  const to = new Vector3(), nose = new Vector3(), was = new Vector3();
  for (const what of SHAPES) SIDES.forEach((at, i) => {
    let turned = 0, last = null;
    attacked(ray({ at, stage: 3, seed: 5 + i }), what, { throttle: 0.5, watch({ sim, boss, act }) {
      const f = boss.flight, from = `the ${what} from side ${i}`;
      forwardOf(f.quaternion, nose);
      if (last) turned = Math.max(turned, was.angleTo(nose));
      was.copy(nose);
      last = true;
      assert.ok(f.velocity.length() >= 85, `${from}: ${f.velocity.length().toFixed(0)} a second`);
      if (act.mode !== 'tell' || act.t > 0.1) return;
      to.copy(sim.player.flight.position).sub(f.position);
      assert.ok(to.length() >= RAY[what].near - 60 && to.length() <= RAY[what].far + 20, `${from}: begun ${to.length().toFixed(0)} off`);
      assert.ok(nose.angleTo(to) < 0.8, `${from}: its face ${nose.angleTo(to).toFixed(2)} rad off you`);
    } });
    assert.ok(turned < 0.06, `the ${what} from side ${i}: ${turned.toFixed(3)} rad in a step`);
  });
});
