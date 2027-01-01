// The mouse under pointer lock, as Chrome tells of it: what no hand did is dropped, what came in a lump after a hang is
// eased, and all else turns the aim as it always did (src/input/handmoves.js, fed by src/input/input.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAimFrame } from '../src/input/aimframe.js';
import { createMoveLog } from '../src/input/handmoves.js';
import { createInput } from '../src/input/input.js';
import { createStorage } from '../src/platform/storage.js';
import { buildSave, parseSave, readAll, writeAll } from '../src/platform/savefmt.js';
import { sanitizeSave } from '../src/platform/savemerge.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

const CURSOR = { x: 400, y: 300 };

/** A page in flight under the lock, its lock `since` ms old. `pieces` are [t, x, y]; `turned` is every turn the aim was given. */
function page({ since = 1000, invertY = false, whole = true } = {}) {
  const win = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
  const doc = Object.assign(new EventTarget(), { pointerLockElement: null });
  const canvas = new EventTarget();
  globalThis.window = win;
  globalThis.document = doc;
  const turned = [], odd = [];
  const aim = createAimFrame(), turn = aim.turn;
  aim.turn = function (x, y, ...rest) { turned.push([x, y]); turn.call(this, x, y, ...rest); };
  let now = 1000;
  const input = createInput(canvas, { tuning: { ...TUNING_DEFAULTS, invertY }, aim, onOddMove: (e) => odd.push(e), clock: () => now });
  const setLock = (on) => { doc.pointerLockElement = on ? canvas : null; doc.dispatchEvent(new Event('pointerlockchange')); };
  const event = (type, t, x, y, more) => {
    const e = Object.assign(new Event(type), { movementX: x, movementY: y, clientX: CURSOR.x, clientY: CURSOR.y, ...more });
    Object.defineProperty(e, 'timeStamp', { value: t });
    win.dispatchEvent(e);
  };
  const p = {
    input, aim, turned, odd, setLock,
    /** The page hears at `at` of these pieces as one event, and then its frame begins. */
    hears(at, pieces) {
      now = at;
      if (!pieces.length) return;
      const x = pieces.reduce((s, q) => s + q[1], 0), y = pieces.reduce((s, q) => s + (q[2] ?? 0), 0), t = pieces.at(-1)[0];
      const list = pieces.map(([pt, px, py = 0]) => ({ movementX: px, movementY: py, timeStamp: pt }));
      event('pointermove', t, x, y, whole ? { getCoalescedEvents: () => { p.read++; return list; } } : {});
      event('mousemove', t, x, y);
    },
    read: 0,
    frame(at, pieces = []) {
      p.hears(at, pieces);
      input.frame(at);
    },
    sum: () => turned.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]).map((v) => Math.round(v * 1000) / 1000),
  };
  setLock(true);
  input.active = true;
  for (now = 1000; now < 1000 + since; now += 16) input.frame(now);
  p.t = now;
  return p;
}

/** Plays a hand, `speed(ms)` → [x, y] px a ms, sent `hz` times a second to a page drawing 60; the events' own sums. */
function play(p, hz, ms, speed) {
  const sums = [], start = p.t, left = [0, 0]; // a mouse sends whole pixels, and the rest with the next
  let sent = 0;
  for (let f = 1; f * (1000 / 60) <= ms; f++) {
    const end = f * (1000 / 60), pieces = [];
    for (; (sent + 1) * (1000 / hz) <= end + 1e-6; sent++) {
      const at = (sent + 1) * (1000 / hz), [x, y] = speed(at).map((v, i) => {
        const far = left[i] + (v * 1000) / hz, sent = Math.round(far);
        left[i] = far - sent;
        return sent;
      });
      if (x || y) pieces.push([start + at, x, y]);
    }
    if (pieces.length) sums.push([pieces.reduce((s, q) => s + q[1], 0), pieces.reduce((s, q) => s + q[2], 0)]);
    p.frame(start + end, pieces);
  }
  p.t = start + ms;
  return sums;
}
/** A flick of `ms`, its quickest `top` px a ms, one way and back to rest. */
const flick = (top, ms, way = 1) => (t) => (t < ms ? [way * top * Math.sin((Math.PI * t) / ms) ** 2, 0.3 * top * Math.sin((Math.PI * t) / ms) ** 2] : [0, 0]);

for (const hz of [60, 125, 500, 1000]) {
  test(`a minute of an ordinary hand turns the aim bit for bit as it did, event by event, at ${hz} moves a second`, () => {
    const p = page();
    const before = createAimFrame();
    const hand = (t) => {
      const s = (t / 1000) % 10, k = ((t / 1000) % 1) * 1000;
      if (s < 3) return [0.3 * Math.sin(t / 400), 0.2 * Math.cos(t / 300)];      // slow aim
      if (s < 6) return flick([3, 6, 9.5][Math.floor(s) - 3], 180, s < 4 ? 1 : -1)(k); // flicks
      if (s < 9) return [2.5 * Math.cos(t / 90), 2.5 * Math.sin(t / 90)];        // circles
      return [0, 0];
    };
    const sums = play(p, hz, 60000, hand);
    assert.ok(sums.length > 1500 && sums.some(([x]) => Math.abs(x) > 150), 'the hand was too quiet to prove anything');
    for (const [x, y] of sums) before.turn(x, y, TUNING_DEFAULTS.mouseSensitivity, TUNING_DEFAULTS.invertY);
    assert.deepEqual(p.turned, sums);
    assert.deepEqual(p.aim.quaternion.toArray(), before.quaternion.toArray());
    assert.deepEqual(p.odd, []);
    assert.ok(p.read < sums.length / 10, `read the pieces of ${p.read} events of ${sums.length}`);
  });

  test(`two flicks running, out and back at 10,000 px a second, pass whole and at once at ${hz} a second`, () => {
    const p = page();
    const sums = play(p, hz, 500, (t) => (t < 200 ? flick(10, 200)(t) : flick(10, 200, -1)(t - 200)));
    assert.deepEqual(p.turned, sums);
    assert.deepEqual(p.odd, []);
  });

  test(`a false jump in a moving hand is dropped and the hand's own kept, at ${hz} a second`, () => {
    const p = page(), gap = 1000 / hz, t = p.t;
    const pieces = Array.from({ length: 40 }, (_, i) => [t + (i + 1) * gap, Math.max(1, Math.round(2 * gap))]);
    const own = pieces.reduce((s, q) => s + q[1], 0);
    pieces.splice(20, 0, [pieces[19][0] + 0.2, -640, 210]);
    for (let end = t + 1000 / 60, i = 0; i < pieces.length; end += 1000 / 60) {
      const now = [];
      while (i < pieces.length && pieces[i][0] <= end + 1e-6) now.push(pieces[i++]);
      p.frame(end, now);
    }
    assert.deepEqual(p.sum(), [own, 0]);
    assert.equal(p.odd.length, 1);
    assert.deepEqual([p.odd[0].why, p.odd[0].did, p.odd[0].x, p.odd[0].y], ['jump', 'dropped', -640, 210]);
  });
}

test('a false jump alone, the hand at rest, is never shown, and is gone after a frame', () => {
  const p = page();
  p.frame(p.t + 16, [[p.t + 15, 480, -90]]);
  p.frame(p.t + 32);
  p.frame(p.t + 48);
  p.frame(p.t + 1000 / 15, [[p.t + 66, 480, -90]]); // another like it is no proof of the first
  p.frame(p.t + 82, [[p.t + 82, 3]]);
  assert.deepEqual(p.turned, [[3, 0]]);
  assert.deepEqual(p.odd.map((o) => [o.why, o.did]), [['jump', 'dropped'], ['jump', 'dropped']]);
});

test('a jump there and back is dropped both ways', () => {
  const p = page();
  p.frame(p.t + 16, [[p.t + 8, 500], [p.t + 16, -500]]);
  p.frame(p.t + 32, [[p.t + 31, 2]]);
  p.frame(p.t + 48);
  assert.deepEqual(p.sum(), [2, 0]);
});

test('a piece too fast to be true is given a frame later when the next is like it', () => {
  const p = page();
  p.frame(p.t + 16, [[p.t + 16, 300]]);
  assert.deepEqual(p.turned, []);
  p.frame(p.t + 32, [[p.t + 32, 260]]);
  assert.deepEqual(p.sum(), [560, 0]);
  assert.deepEqual(p.odd.map((o) => o.did), ['given']);
});

test("a move equal to minus the cursor's place is dropped, like the hand's or not", () => {
  const p = page();
  p.frame(p.t + 16, [[p.t + 8, -300, -250], [p.t + 16, -CURSOR.x, -CURSOR.y]]);
  p.frame(p.t + 32, [[p.t + 24, -300, -250]]);
  assert.deepEqual(p.odd.filter((o) => o.did === 'dropped').map((o) => [o.why, o.x, o.y]), [['cursor', -400, -300]]);
  assert.deepEqual(p.sum(), [-600, -500]);
});

test('for 150 ms after the lock lands anything big is dropped and the small passes; after that a flick is a flick', () => {
  const p = page({ since: 0 });
  p.frame(1016, [[1016, 6]]);
  p.frame(1033, [[1033, 90]]);
  p.frame(1100, [[1090, 5], [1095, -500, 300], [1100, 5]]);
  p.frame(1149, [[1149, 60]]);
  assert.deepEqual(p.sum(), [16, 0]);
  assert.deepEqual(p.odd.map((o) => o.why), ['lock', 'lock', 'lock']);
  p.frame(1166, [[1166, 90]]);
  assert.deepEqual(p.sum(), [106, 0]);
});

/** Hangs the page `ms` with the hand going on at `speed` px a ms, 125 moves a second; then frames until it is over. */
function hang(p, ms, speed) {
  const pieces = [], from = p.turned.length;
  for (let at = 8; at <= ms; at += 8) pieces.push([p.t + at, speed * 8]);
  const gave = [];
  for (let at = p.t + ms, first = true; at < p.t + ms + 400; at += 16.7, first = false) {
    const before = p.sum()[0];
    p.frame(at, first ? pieces : []);
    gave.push(p.sum()[0] - before);
  }
  return { gave, total: p.turned.slice(from).reduce((s, q) => s + q[0], 0) };
}

test('after a hang the last 100 ms of the hand come over the next frames, no faster than a quick hand, and the rest is dropped', () => {
  const p = page();
  p.frame(p.t, [[p.t - 2, 1]]);
  const { gave, total } = hang(p, 304, 2);
  assert.ok(total > 180 && total < 220, `gave ${total} of 608 px`);
  assert.ok(Math.max(...gave) <= 90, `a frame of ${Math.max(...gave)} px`);
  assert.ok(gave[0] > 50, 'nothing in the first frame');
  assert.equal(p.odd.length, 1);
  assert.deepEqual([p.odd[0].why, p.odd[0].did, p.odd[0].x], ['hang', 'eased', 608]);
  assert.equal(p.odd[0].since, 306);
  assert.ok(Math.abs(p.odd[0].frame - 304) < 20 && Math.abs(p.odd[0].kept - total) < 1);
});

test('a hang in the middle of the fastest flick keeps its last 100 ms, is over in about 200, and never whips', () => {
  const { gave, total } = hang(page(), 400, 10);
  assert.ok(total >= 950 && total <= 1041 && Math.max(...gave) <= 90, `${total} px, ${Math.max(...gave)} in a frame`);
  assert.ok(gave.slice(14).every((v) => v === 0));
});

test('a false jump just after a short hang is dropped, not eased', () => {
  const p = page();
  p.frame(p.t + 70, [[p.t + 69, 600]]);
  for (let i = 1; i < 10; i++) p.frame(p.t + 70 + 16 * i);
  assert.deepEqual(p.turned, []);
});

test('a flick that is over in one event of a slow mouse passes at once, from rest', () => {
  const p = page();
  p.frame(p.t + 16, [[p.t + 16, 160]]);
  assert.deepEqual(p.turned, [[160, 0]]);
});

test('where the browser tells no pieces, a lump keeps its last 100 ms too', () => {
  const p = page({ whole: false });
  const { gave, total } = hang(p, 304, 2);
  assert.ok(total > 170 && total < 230, `gave ${total} of 608 px`);
  assert.ok(Math.max(...gave) <= 90);
});

test("a false jump inside a lump is dropped, and the hand's own beside it eased", () => {
  const p = page();
  p.frame(p.t + 200, [[p.t + 150, 16], [p.t + 158, 16], [p.t + 160, -700], [p.t + 166, 16], [p.t + 174, 16]]);
  for (let i = 1; i < 10; i++) p.frame(p.t + 200 + 16 * i);
  assert.deepEqual(p.sum(), [64, 0]);
});

test('a slow machine, every frame of it long, has no hangs: after a moment each frame\'s movement comes whole', () => {
  const p = page();
  for (let i = 1; i <= 30; i++) p.frame(p.t + 130 * i);
  const t = p.t + 130 * 30;
  for (let i = 0; i < 30; i++) p.frame(t + 130 * (i + 1), Array.from({ length: 16 }, (_, k) => [t + 130 * i + 8 * (k + 1), 20]));
  assert.deepEqual(p.turned, Array.from({ length: 30 }, () => [320, 0]));
});

for (const [name, stop] of [['the lock lost', (p) => { p.setLock(false); p.setLock(true); }], ['a pause', (p) => { p.input.active = false; p.input.active = true; }]]) {
  test(`${name} with a piece held back, or a lump half given: nothing of it comes after`, () => {
    const p = page();
    p.frame(p.t + 16, [[p.t + 16, 700]]);
    stop(p);
    p.frame(p.t + 32, [[p.t + 32, 20]]);
    p.frame(p.t + 48);
    p.frame(p.t + 64);
    assert.deepEqual(p.sum(), [20, 0]);
    p.frame(p.t + 364, Array.from({ length: 30 }, (_, i) => [p.t + 124 + 8 * i, 30]));
    const given = p.sum();
    assert.ok(given[0] > 20 && given[0] < 120);
    stop(p);
    for (let i = 1; i < 9; i++) p.frame(p.t + 364 + 16 * i);
    assert.deepEqual(p.sum(), given);
  });
}

test('inverted Y turns what was held or eased the same way as what passes at once', () => {
  const up = (invertY, pieces, at) => {
    const p = page({ invertY });
    p.frame(p.t + at, pieces.map(([t, y]) => [p.t + t, 0, y]));
    p.frame(p.t + at + 16, [[p.t + at + 16, 0, pieces.at(-1)[1]]]);
    return p.aim.quaternion.x;
  };
  for (const [pieces, at] of [[[[16, 30]], 16], [[[16, 300]], 16], [Array.from({ length: 30 }, (_, i) => [8 * (i + 1), 10]), 240]]) {
    assert.ok(up(false, pieces, at) < 0, 'down did not pitch down');
    assert.ok(up(true, pieces, at) > 0, 'down did not pitch up, inverted');
  }
});

test('the last 30 odd moves are written when the page is idle, once for many, go into the save file, and an older save loads as before', () => {
  const kept = new Map();
  let writes = 0;
  const backing = {
    getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { writes++; kept.set(k, v); }, removeItem: (k) => kept.delete(k),
    key: (i) => [...kept.keys()][i], get length() { return kept.size; },
  };
  const storage = createStorage('starwake', backing), idle = [];
  storage.set('progress', { best: 3 });
  const log = createMoveLog(storage, (fn) => idle.push(fn));
  writes = 0;
  for (let i = 0; i < 40; i++) log({ why: 'jump', did: 'dropped', x: i, y: 0, since: 8, frame: 2, usual: 16.7 });
  assert.equal(writes, 0, 'written in the frame it happened');
  assert.equal(idle.length, 1);
  idle.shift()();
  assert.equal(writes, 1);
  const moves = storage.get('moves');
  assert.deepEqual([moves.length, moves[0].x, moves[29].x], [30, 10, 39]);
  assert.ok(moves[0].at > 1e12);
  createMoveLog(storage, (fn) => idle.push(fn))({ why: 'lock', x: 99 });
  idle.shift()();
  assert.deepEqual([storage.get('moves').length, storage.get('moves')[29].x], [30, 99], 'a new visit forgot the old ones');

  const saved = parseSave(JSON.stringify(buildSave('one', readAll(backing, 'starwake'))));
  assert.ok(saved.ok, saved.error);
  assert.equal(sanitizeSave(saved.save, 1).keys.moves.length, 30);
  const old = parseSave(JSON.stringify(buildSave('old', { progress: { best: 2 } })));
  assert.ok(!('moves' in sanitizeSave(old.save, 1).keys));
  assert.ok(old.ok && writeAll(backing, 'starwake', old.save.keys));
  assert.equal(storage.get('moves', null), null);
  for (const broken of [null, 'x', { a: 1 }]) {
    storage.set('moves', broken);
    createMoveLog(storage, (fn) => idle.push(fn))({ why: 'jump', x: 1 });
    idle.shift()();
    assert.equal(storage.get('moves').length, 1);
  }
});
