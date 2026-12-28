// The Devilfish's attacks are seen from the seat as they were drawn: over many fights by hands that keep their nose on it, its
// sign and its fire are on the screen, whole and not so near that it fills it (tests/rayseen.js says what reads). Its horns come again so near that
// it seldom is: then the HUD's arrow to it says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { begin } from '../src/sim/devilfishmind.js';
import { forwardOf } from '../src/sim/flight.js';
import { projectToScreen } from '../src/ui/aim.js';
import { createHud } from '../src/ui/hud.js';
import { flyBoss } from './bossquarrykit.js';
import { DT, controls } from './simkit.js';
import { SIDES, RAY, attacked, ray } from './raykit.js';
import { heeder } from './raypilots.js';
import { READS, seenBy, summed } from './rayseen.js';

/** Those that are a shape in front of you, and stand off for it. */
const SHAPES = Object.keys(RAY).filter((what) => RAY[what].holds);

/** The share of `attacks` whose sign, and it with it, is on the screen within half a second of its beginning. */
const begins = (attacks) => attacks.filter((a) => a.tell.slice(0, 10).some((s) => s.body >= READS.body && s.sign >= READS.sign)).length / attacks.length;

/** All its attacks at `hands` in a fight held in `stage` (`marked`: seenBy's). */
function fought(stage, hands, seed, marked) {
  const eye = seenBy(marked);
  flyBoss({ boss: 'devilfish', number: 10, wing: 0, mates: 0, tier: 'regular', hands, seed, roster: seed, seconds: 75, level: 5, watch(sim) {
    const b = sim.boss;
    if (b?.alive) [b.phase, b.dmg.hull] = [stage, b.dmg.hullMax * [1, 0.55, 0.25][stage - 1]];
    eye.watch(sim);
  } });
  return eye.done();
}
/** All its attacks at you in some fights, held in each stage (more of them in the last, where its shears come but now and then; enough that a share near its limit is not one seed's luck). */
const flown = [1, 2, 3].flatMap((stage) => ['average', 'good'].flatMap((hands) => Array.from({ length: stage === 3 ? 20 : 12 }, (_, i) => i + 1).flatMap((seed) => fought(stage, hands, seed))));

// [of its signs, of its fire]: the least share that reads. The signs of its shapes and of its drill are to be read, all of them; its horns
// swing wide and are upon you by the end of their sign, and its lance begins as you sit at its tail. Its body is on you as the horns, the
// breach and the great move land, the noose is a ring round you, and the drill flies on over you as it fires; a pilot who flies at its shears is soon too near to see both.
const LEAST = { ripple: [0.85, 0.75], drill: [0.85, 0.5], horns: [0.6, 0], lance: [0.6, 0.75], whip: [0.85, 0.75], cross: [0.85, 0.75], breach: [0.85, 0], noose: [0.85, 0], shears: [0.85, 0.55], wrap: [0.85, 0] };
for (const [what, [sign, fire]] of Object.entries(LEAST)) test(`the ${what} reads from the seat`, () => {
  const mine = flown.filter((a) => a.what === what && !a.again), { tell, does } = summed(mine);
  assert.ok(mine.length >= 4, `${mine.length} of them came`);
  assert.ok(tell.reads >= sign, `${(100 * tell.reads).toFixed(0)}% of its signs read (at least ${100 * sign}), ${tell.off.toFixed(0)} off`);
  assert.ok(begins(mine) >= 0.8, `${(100 * begins(mine)).toFixed(0)}% of them are seen as they begin (at least 80)`);
  assert.ok(does.reads >= fire, `${(100 * does.reads).toFixed(0)}% of its fire (at least ${100 * fire}), ${does.off.toFixed(0)} off`);
});

/** The game's own HUD: `blinks(sim, camera)` draws a frame of it: whether an arrow of the boss's blinks in it, on the side it is on. */
async function drawnHud() {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  Object.assign(globalThis.window, { innerWidth: 1280, innerHeight: 720 });
  const root = document.createElement('div'), hud = createHud(root), view = { poseOf: (x) => x.flight };
  return (sim, camera) => {
    hud.update(sim, view, camera, 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [], tell: null, seconds: 0 });
    const [arrow] = root.querySelectorAll('.arrow-tail').filter((e) => e.classList.contains('arrow-boss') && e.style.display !== 'none');
    if (!arrow) return false;
    const s = projectToScreen(sim.boss.flight.position, camera, 1280, 720), [x, y] = arrow.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    return ((s.x - 640) * (x - 640) + (s.y - 360) * (y - 360)) * (s.inFront ? 1 : -1) > 0;
  };
}

test('as its horns come again at whoever got out of them, the whole of the sign is seen: it is on the screen, or its arrow blinks at the edge on its side', async () => {
  const again = [];
  for (const hands of ['average', 'good']) for (let seed = 1; seed <= 6; seed++) again.push(...fought(1, heeder(hands), seed, await drawnHud()).filter((a) => a.what === 'horns' && a.again && a.tell.length));
  assert.ok(again.length >= 20, `${again.length} of them came`);
  assert.ok(again.every((a) => a.again <= 2), 'twice at most');
  const looks = again.flatMap((a) => a.tell);
  assert.ok(looks.filter((s) => !s.there).length > looks.length / 2, 'mostly it is out of view');
  assert.deepEqual(looks.filter((s) => s.there === s.mark), [], 'on the screen, or marked');
});

test('its arrow at the edge of the screen blinks while it winds up at you, however far off, and not at a wingman nor before or after', async () => {
  const { sim, boss } = ray({ stage: 1 }), f = sim.player.flight, blinking = await drawnHud(), camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  sim.step(DT, controls(sim)); // its draws come with its first step
  const act = begin(boss, 'horns', sim.player, 1);
  const blinks = (mode, off, who = sim.player) => {
    Object.assign(act, { mode, who });
    boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), off).y += 20;
    camera.position.copy(f.position);
    camera.quaternion.copy(f.quaternion);
    camera.updateMatrixWorld(true);
    return blinking(sim, camera);
  };
  assert.equal(blinks('set', -150), false, 'before its sign');
  assert.equal(blinks('tell', -150), true);
  assert.equal(blinks('tell', -1200), true, 'far off');
  assert.equal(blinks('do', -150), false, 'its sign over');
  assert.equal(blinks('tell', 300), false, 'on the screen');
  assert.equal(blinks('tell', -150, { wing: true, flight: f, alive: true }), false, 'at a wingman');
});

test("in a nebula's gas, where you see but so far, it stands off nearer for them, and begins none that you would not see", () => {
  const begun = (what, fog) => {
    const kit = ray({ stage: 3 });
    kit.sim.plan.fog = fog;
    let off = null;
    attacked(kit, what, { watch({ sim, boss, act }) { if (act.mode === 'tell') off ??= boss.flight.position.distanceTo(sim.player.flight.position); } });
    return off;
  };
  for (const what of SHAPES) {
    const clear = begun(what, null), murk = begun(what, { color: 0, density: 0.003 });
    assert.ok(clear > 400 && murk < 400 && murk > 260, `the ${what}: ${clear.toFixed(0)} off, and ${murk.toFixed(0)}`);
  }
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
