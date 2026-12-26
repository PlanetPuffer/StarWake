import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { createJump, jumpLook } from '../src/render/jump.js';
import { JUMP, TORN } from '../src/render/jumpbeats.js';
import { READY, WAIT } from '../src/render/warmup.js';

const near = (a, b, keys, what) => { for (const k of keys) assert.ok(Math.abs(a[k] - b[k]) < 0.02 * Math.max(1, Math.abs(a[k])), `${what}: ${k} jumps from ${a[k]} to ${b[k]}`); };
const FRAME = 1 / 60;

test('each part of the jump takes up where the last left off, and the sectors change only behind the whole light', () => {
  const still = jumpLook(null, 0, false);
  near(still, jumpLook('enter', 0, false), ['light', 'cover', 'tunnel', 'stars', 'stretch', 'rush', 'pull', 'back'], 'into it');
  near(jumpLook('enter', JUMP.enter, false), jumpLook('tunnel', 0, false), ['light', 'cover', 'tunnel', 'pace', 'mouth', 'stars', 'rush', 'pull'], 'into the tunnel');
  near(jumpLook('tunnel', 5, false), jumpLook('leave', 0, false), ['light', 'cover', 'tunnel', 'pace', 'mouth', 'stars', 'rush', 'pull'], 'as it opens');
  near(jumpLook(null, 0, false, {}, 1), jumpLook('enter', 0, false, {}, 1), ['light', 'cover', 'stars', 'stretch', 'speed', 'rush', 'pull'], 'gathered by hand');
  near(still, jumpLook(null, 0, false, {}, 0.02), ['stretch', 'rush'], 'as you begin to');
  for (const calm of [false, true]) {
    assert.equal(jumpLook('leave', JUMP.leave, calm).light, 1, 'the sector is swapped in sight');
    assert.equal(jumpLook('leave', JUMP.leave - 2 * FRAME, calm).light, 1, 'the last frame shown before the swap is not all light');
  }
  for (const phase of ['drop', 'fade']) {
    assert.equal(jumpLook(phase, 0, false).light, 1);
    near(jumpLook(phase, JUMP.drop, false), still, Object.keys(still), 'out of it');
  }
});

test('nothing in it goes back on itself, and it is short', () => {
  const up = { enter: ['cover', 'stretch', 'pull', 'rush'], leave: ['light', 'mouth', 'pace'] };
  const down = { drop: ['light', 'back', 'stretch', 'stars', 'rush'] };
  for (const [phases, way] of [[up, 1], [down, -1]]) {
    for (const [phase, keys] of Object.entries(phases)) {
      for (let t = 0; t < JUMP[phase]; t += FRAME) {
        const a = jumpLook(phase, t, false), b = jumpLook(phase, t + FRAME, false);
        for (const k of keys) assert.ok((b[k] - a[k]) * way >= -1e-9, `${phase} at ${t.toFixed(2)}: ${k} turns back`);
      }
    }
  }
  assert.ok(JUMP.leave <= 0.5, 'choosing a card must feel immediate');
  assert.ok(JUMP.leave + JUMP.drop < 1.3);
  assert.ok(jumpLook('drop', 0.15, false).light < 0.4, 'the sector is flown before it is seen');
});

test('asked for less motion, it only fades', () => {
  for (const phase of ['enter', 'tunnel', 'leave', 'drop', 'fade', null]) {
    for (const t of [0, 0.1, 0.25, 0.4]) {
      const look = jumpLook(phase, t, true, {}, 1);
      for (const k of ['stars', 'stretch', 'speed', 'rush', 'pull', 'back', 'mouth']) assert.equal(look[k], 0, `${phase}: ${k}`);
      assert.ok(look.pace < 0.2 && look.tunnel < 0.5);
    }
  }
});

/** A jump with no GL behind it, its clock moved by hand: each step of `work` takes `cost` ms. */
function rig({ calm = false } = {}) {
  let ms = 0;
  const gfx = { camera: new PerspectiveCamera(), quality: 'high' };
  const after = [], jump = createJump(gfx, { calm: () => calm, now: () => ms, later: (fn) => after.push(fn) });
  const log = [];
  const work = function* (costs) {
    for (const cost of costs) {
      if (cost === WAIT || cost === READY) {
        while (!(yield cost)) log.push('waits');
        log.push('hurried');
        continue;
      }
      ms += cost;
      log.push(cost);
      yield;
    }
    return 'the sector';
  };
  const frames = (seconds) => { for (let i = 0; i < Math.round(seconds / FRAME); i++) jump.update(FRAME); };
  return { jump, log, work, frames, after };
}

test('through the gate into the tunnel, which stays until a card is chosen', () => {
  const { jump, frames } = rig();
  assert.deepEqual([jump.phase, jump.moving], [null, false]);
  jump.enter();
  frames(JUMP.enter / 2);
  assert.deepEqual([jump.phase, jump.moving], ['enter', true]);
  frames(JUMP.enter);
  assert.deepEqual([jump.phase, jump.moving, jump.look.cover], ['tunnel', false, 1]);
  frames(20);
  assert.equal(jump.phase, 'tunnel');
});

test('the next sector is made a few milliseconds a frame, and takes the screen once, when the light is whole', () => {
  const { jump, log, work, frames } = rig();
  const arrived = [];
  jump.leave('leave', work([3, 3, 3, 12, 1, 1]), (made) => { arrived.push([made, jump.look.light]); return 'drop'; });
  jump.update(FRAME);
  assert.deepEqual(log, [3, 3, 3], 'more than its share of a frame');
  jump.update(FRAME);
  assert.deepEqual(log, [3, 3, 3, 12]);
  frames(JUMP.leave - 4 * FRAME);
  assert.deepEqual(log, [3, 3, 3, 12, 1, 1]);
  assert.deepEqual(arrived, [], 'seen before the light was whole');
  frames(4 * FRAME);
  assert.deepEqual(arrived, [['the sector', 1]]);
  assert.equal(jump.phase, 'drop');
  frames(JUMP.drop + FRAME);
  assert.deepEqual([jump.phase, jump.look.light, jump.look.back], [null, 0, 0]);
  assert.equal(arrived.length, 1);
});

test('what has to wait waits a frame at a time, and no longer than the light', () => {
  const { jump, log, work, frames } = rig();
  let made = null;
  jump.leave('leave', work([1, WAIT, 70, 70]), (m) => { made = m; return 'fade'; });
  frames(JUMP.leave - 2 * FRAME);
  assert.ok(!log.includes(70) && log.filter((l) => l === 'waits').length > 10);
  assert.equal(made, null);
  frames(3 * FRAME);
  assert.deepEqual([log.slice(-3), made, jump.phase], [['hurried', 70, 70], 'the sector', 'fade']);
});

test('gathered by hand, the stars stretch with you, and the jump goes on from there', () => {
  const { jump, frames, work } = rig();
  jump.gather(0.5);
  frames(FRAME);
  const half = { ...jump.look };
  assert.ok(half.stars > 0 && half.stretch > 0 && half.cover === 0 && half.light === 0 && jump.phase === null);
  jump.gather(0);
  frames(FRAME);
  assert.deepEqual([jump.look.stars, jump.look.stretch], [0, 0], 'let go, they are as they were');
  jump.gather(1);
  frames(FRAME);
  const full = { ...jump.look };
  jump.leave('through', work([1]), () => 'drop');
  frames(FRAME);
  assert.ok(jump.look.stars >= full.stars * 0.99 && jump.look.stretch >= full.stretch, 'nothing lets go as the jump takes over');
  frames(JUMP.enter + JUMP.through + JUMP.leave + JUMP.drop + 1);
  assert.deepEqual([jump.phase, jump.look.stars], [null, 0]);
});

test('the tunnel runs on for a sector that is not ready, but not for ever', () => {
  const slow = rig(), waits = Array(60).fill(8);
  slow.jump.leave('through', slow.work([...waits, READY]), () => 'drop');
  slow.frames(JUMP.enter + JUMP.through - 0.1);
  assert.equal(slow.jump.phase, 'through');
  slow.frames(0.3);
  assert.equal(slow.jump.phase, 'leave', 'ready: out at the usual time');
  const late = rig();
  late.jump.leave('through', late.work([1, WAIT]), () => 'drop');
  late.frames(JUMP.enter + JUMP.through + 2);
  assert.equal(late.jump.phase, 'through', 'the GPU is still at it');
  late.frames(4);
  assert.notEqual(late.jump.phase, 'through');
});

test('a jump can be over at once, or given up, and leaves nothing on screen', () => {
  const { jump, log, work, frames, after } = rig();
  let made = null, scrapped = null;
  jump.leave('leave', work([1, WAIT, 1]), (m) => { made = m; return 'drop'; });
  jump.finish();
  assert.deepEqual([made, jump.phase, jump.look.light, jump.look.cover], ['the sector', null, 0, 0]);
  jump.finish();
  jump.drop(() => assert.fail('there is nothing to scrap'));
  made = null;
  jump.leave('leave', work([1, 1]), (m) => { made = m; return 'drop'; });
  jump.update(FRAME);
  jump.drop((m) => { scrapped = m; });
  assert.deepEqual([scrapped, after.length], [null, 1], 'the page is held up as it is left');
  jump.leave('leave', work([1]), (m) => { made = m; return 'drop'; }); // off again before then
  after[0]();
  assert.deepEqual([made, scrapped], [null, 'the sector']);
  jump.stop();
  jump.drop(() => {});
  frames(2);
  assert.equal(made, null, 'it arrived all the same');
});

test('a sector may take the screen with none of the way out (a pause asked for on the way)', () => {
  const { jump, work, frames } = rig();
  jump.leave('leave', work([1]), () => null);
  frames(JUMP.leave + FRAME);
  assert.deepEqual([jump.phase, jump.look.light], [null, 0]);
});

test('a frame that took long holds the picture where it was, and does not skip what comes next', () => {
  const { jump, work, frames } = rig();
  jump.leave('leave', work([1]), () => 'drop');
  frames(JUMP.leave + FRAME);
  assert.equal(jump.phase, 'drop');
  const { light } = jump.look;
  jump.update(0.2);
  assert.ok(light - jump.look.light < 0.25, `the light went from ${light} to ${jump.look.light} in one picture`);
});

test('a jump trap tears you out of the tunnel: it takes up from the tunnel, leans, rents, and the sector comes behind the whole light', () => {
  near(jumpLook('tunnel', 5, false), jumpLook('torn', 0, false), ['light', 'cover', 'tunnel', 'pace', 'pull', 'lean', 'tear'], 'as the card is chosen');
  assert.equal(jumpLook('torn', TORN.crack / 2, false).tear, 0, 'it leans before it rents');
  assert.ok(jumpLook('torn', TORN.crack, false).lean > 0.99);
  assert.ok(jumpLook('torn', TORN.rip, false).tear > 0.5);
  assert.equal(jumpLook('torn', TORN.rip, false).light, 0, 'the quiet, the rent seen');
  assert.equal(jumpLook('torn', JUMP.torn - 2 * FRAME, false).light, 1);
  for (let t = 0; t < JUMP.torn; t += FRAME) {
    const calm = jumpLook('torn', t, true);
    for (const k of ['lean', 'tear', 'pull', 'rush']) assert.equal(calm[k], 0, `less motion: ${k}`);
  }
});

test('out of a jump trap the tunnel closes, is seen, and opens on the sector already picked, which lands once', () => {
  const { jump, work, frames } = rig();
  let landed = 0;
  jump.enter();
  jump.leave('through', work([1]), () => { landed++; return 'drop'; });
  const seen = [];
  for (let i = 0; i < 400 && jump.phase !== 'drop'; i++) {
    jump.update(FRAME);
    if (seen.at(-1) !== jump.phase) seen.push(jump.phase);
  }
  assert.deepEqual(seen, ['enter', 'through', 'leave', 'drop']);
  assert.equal(landed, 1);
  frames(1);
  assert.equal(jump.phase, null);
});

test('a jump broken off on the way through leaves none of its phases for the next', () => {
  const { jump, work, frames } = rig();
  jump.leave('through', work([1]), () => 'drop');
  frames(0.2);
  jump.drop(() => {});
  jump.enter();
  frames(JUMP.enter + 0.1);
  assert.equal(jump.phase, 'tunnel');
});
