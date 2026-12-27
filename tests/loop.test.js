import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COOL_RATE, FRAME_RATE, IDLE_RATE, advanceAccumulator, createLoop, createPacer, drawRate, frameRateOf, graphicsOf, refreshesPerFrame } from '../src/platform/loop.js';

const DT = 1 / 60;

test('one frame of time is one step', () => {
  const r = advanceAccumulator(0, DT);
  assert.equal(r.steps, 1);
  assert.ok(Math.abs(r.acc) < 1e-12);
});

test('a long stall is capped, and the backlog is dropped instead of replayed', () => {
  const r = advanceAccumulator(0, 1.0);
  assert.equal(r.steps, 5);
  assert.ok(r.acc < DT, `acc ${r.acc}`);
});

test('no time, no steps', () => {
  assert.deepEqual(advanceAccumulator(0, 0), { steps: 0, acc: 0 });
});

test('leftover time carries to the next frame', () => {
  const r = advanceAccumulator(0, DT * 1.5);
  assert.equal(r.steps, 1);
  assert.ok(Math.abs(r.acc - DT * 0.5) < 1e-12);
  assert.equal(advanceAccumulator(r.acc, DT * 0.5).steps, 1);
});

test('a frame takes the whole number of refreshes that lands nearest the rate asked for, never far under it', () => {
  const at = (hz, target) => refreshesPerFrame(hz, target);
  assert.deepEqual([30, 48, 60, 75, 85, 90, 100, 120, 144, 165, 180, 200, 240, 360].map((hz) => at(hz, FRAME_RATE)), [1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 6]);
  assert.deepEqual([60, 75, 100, 120, 144, 165, 240].map((hz) => at(hz, IDLE_RATE)), [2, 3, 3, 4, 5, 6, 8]);
  for (let hz = 24; hz <= 500; hz++) {
    const n = at(hz, FRAME_RATE);
    assert.ok(Number.isInteger(n) && n >= 1);
    assert.ok(n === 1 || hz / n >= 49, `${hz} Hz drawn at ${hz / n}`);
    assert.ok(hz / n <= 90.5 || hz < 98.5, `${hz} Hz drawn at ${hz / n}`);
  }
  assert.equal(at(120, Infinity), 1, 'the display setting draws every refresh');
});

test('Low quality draws every third refresh of a 120 Hz display, and never fewer than 39 a second: at 60 Hz it draws all 60', () => {
  const hzs = [48, 60, 75, 90, 100, 120, 119.88, 144, 165, 200, 240, 360];
  assert.deepEqual(hzs.map((hz) => refreshesPerFrame(hz, COOL_RATE)), [1, 1, 1, 2, 2, 3, 3, 3, 4, 5, 6, 9]);
  for (const hz of hzs) assert.ok(refreshesPerFrame(hz, COOL_RATE) >= refreshesPerFrame(hz, FRAME_RATE), `${hz} Hz: never more frames than High`);
});

/** The times `pacer` draws at, of the refreshes in `times`. */
const drawn = (pacer, times, target = FRAME_RATE) => times.filter((t) => pacer.due(t, target));
const refreshes = (hz, seconds, from = 0) => Array.from({ length: Math.round(hz * seconds) }, (_, i) => from + (i * 1000) / hz);
const gaps = (times) => times.slice(1).map((t, i) => t - times[i]);
/** Small, repeatable noise, up to `ms` either way. */
const jitter = (times, ms) => times.map((t, i) => t + ms * Math.sin(i * 12.9898));

const AT = [[60, 60, 60], [75, 75, 75], [90, 90, 45], [100, 50, 50], [120, 60, 40], [144, 72, 48], [165, 55, 41.25], [240, 60, 40]]; // Hz, frames a second at High, at Low
for (const [hz, high, low] of AT) for (const [target, fps] of [[FRAME_RATE, high], [COOL_RATE, low]]) {
  test(`on a ${hz} Hz display frames meant for ${target} a second are drawn at ${fps}, evenly, with whole or rounded or shaky timestamps`, () => {
    for (const [what, times] of [['exact', refreshes(hz, 4)], ['in whole ms', refreshes(hz, 4).map(Math.round)], ['shaky', jitter(refreshes(hz, 4), 0.4)]]) {
      const settled = drawn(createPacer(), times, target).filter((t) => t > 500);
      assert.ok(Math.abs(settled.length / 3.5 - fps) < 1, `${what}: ${settled.length / 3.5} a second`);
      for (const g of gaps(settled)) assert.ok(Math.abs(g - 1000 / fps) < 1.6, `${what}: a gap of ${g} ms`); // the timestamps' own error, no refresh more or less
    }
  });
}

test('the window moved to another display: the pace is even again within half a second, and never falls below the new one', () => {
  for (const [from, to] of [[120, 60], [60, 120], [120, 144], [144, 60], [60, 165], [240, 75], [165, 240]]) {
    const pacer = createPacer();
    drawn(pacer, refreshes(from, 2));
    const times = drawn(pacer, refreshes(to, 2, 2000)), want = 1000 * refreshesPerFrame(to, FRAME_RATE) / to;
    for (const g of gaps(times.filter((t) => t > 2500))) assert.ok(Math.abs(g - want) < 0.01, `${from} to ${to}: a gap of ${g}`);
    for (const g of gaps(times)) assert.ok(g < 30, `${from} to ${to}: a gap of ${g} as it moved`);
  }
});

test('a display of variable rate: no frame waits a refresh past the one that is due', () => {
  const pacer = createPacer(), times = [0];
  for (let i = 0; i < 600; i++) times.push(times.at(-1) + 1000 / (80 + 40 * Math.sin(i / 25))); // 40 to 120 Hz
  for (const g of gaps(drawn(pacer, times))) assert.ok(g < 30, `a gap of ${g}`);
});

test('a machine too slow for the limit draws at every refresh it is given, and is paced again once it keeps up', () => {
  const pacer = createPacer(), frame = 1000 / 120;
  drawn(pacer, refreshes(120, 2));
  const slow = Array.from({ length: 80 }, (_, i) => 2000 + i * 3 * frame); // each frame taking three refreshes
  assert.equal(drawn(pacer, slow).length, slow.length);
  const after = drawn(pacer, refreshes(120, 2, slow.at(-1) + frame)).filter((t) => t > slow.at(-1) + 500);
  for (const g of gaps(after)) assert.ok(Math.abs(g - 2 * frame) < 0.01, `a gap of ${g}`);
});

test('some frames late: the others keep their pace', () => {
  const frame = 1000 / 120, pacer = createPacer();
  drawn(pacer, refreshes(120, 1));
  const times = [];
  let t = 1000;
  for (let i = 0; i < 300; i++) times.push(t += i % 7 === 0 ? 3 * frame : frame);
  for (const g of gaps(drawn(pacer, times))) assert.ok(g > 1.9 * frame && g < 4.1 * frame, `a gap of ${g}`);
});

/** The gaps, in refreshes, of 20 s drawn at `target` on `hz`, a drawn frame holding up the next refresh for 11 ms or, for `share` of them, 6; past the first half second, in which it learns the display's rate. */
function heavy(hz, target, share) {
  const pacer = createPacer(), period = 1000 / hz, times = [];
  let asked = 0, seed = 1;
  for (let k = 1; k < 20 * hz;) {
    asked++;
    if (!pacer.due(k * period, target)) { k++; continue; }
    times.push(k * period);
    seed = (seed * 16807) % 2147483647;
    k += Math.ceil((seed / 2147483647 < share ? 6 : 11) / period);
  }
  return { asked, drawn: times.length, gaps: gaps(times.filter((t) => t > 500)).map((g) => Math.round(g / period)) };
}

test('frames that mostly miss a fast display\'s refresh, and now and then make it, are still evenly spaced', () => {
  for (const share of [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.8, 1]) {
    for (const hz of [120, 144]) assert.deepEqual([...new Set(heavy(hz, FRAME_RATE, share).gaps)], [2], `${hz} Hz, ${share} of the frames quick`);
    const all = heavy(120, Infinity, share);
    assert.equal(all.drawn, all.asked, `the display setting skipped a refresh with ${share} of the frames quick`);
  }
});

test('the display setting draws every refresh, and a change of setting takes hold at once', () => {
  const pacer = createPacer(), times = refreshes(120, 1);
  assert.equal(drawn(pacer, times, Infinity).length, times.length);
  assert.equal(drawn(pacer, refreshes(120, 1, 1000)).length, 60);
});

test('the frame rate setting is 60 unless saved as the display\'s', () => {
  assert.equal(frameRateOf('display'), 'display');
  for (const v of [null, undefined, '60', 60, 'fast', {}]) assert.equal(frameRateOf(v), '60');
});

/** Animation frames by hand: `refresh(ms)` runs what waits, `waiting()` says how many do. */
function byHand() {
  const real = { ask: globalThis.requestAnimationFrame, drop: globalThis.cancelAnimationFrame };
  let queue = new Map(), id = 0;
  globalThis.requestAnimationFrame = (fn) => (queue.set(++id, fn), id);
  globalThis.cancelAnimationFrame = (n) => queue.delete(n);
  return {
    waiting: () => queue.size,
    refresh(t) { const due = queue; queue = new Map(); for (const fn of due.values()) fn(t); },
    done() { globalThis.requestAnimationFrame = real.ask; globalThis.cancelAnimationFrame = real.drop; },
  };
}

test('the loop steps the sim 60 times a second whatever is drawn, and a paused one asks for no animation frames', () => {
  const screen = byHand();
  try {
    for (const [target, fps] of [[FRAME_RATE, 60], [IDLE_RATE, 30], [Infinity, 120]]) {
      let steps = 0;
      const frames = [];
      const loop = createLoop({ step: () => { steps++; }, frame: (dt, alpha, interval) => frames.push({ dt, alpha, interval }), rate: () => target });
      loop.start();
      loop.start();
      assert.equal(screen.waiting(), 1);
      for (const t of refreshes(120, 3, 5000)) screen.refresh(t);
      assert.ok(Math.abs(steps - 180) <= 2, `${steps} steps`);
      const late = frames.slice(-fps);
      assert.ok(Math.abs(late.reduce((s, f) => s + f.dt, 0) - 1) < 0.01, `a second of frames is ${late.reduce((s, f) => s + f.dt, 0)}`);
      for (const f of late) assert.ok(f.alpha >= 0 && f.alpha < 1 && f.interval === f.dt);
      loop.setPaused(true);
      assert.equal(screen.waiting(), 0, 'paused, it still asks for animation frames');
      const before = frames.length;
      loop.setPaused(false);
      loop.start();
      assert.equal(screen.waiting(), 1);
      screen.refresh(60000);
      assert.equal(frames.length, before + 1, 'the first refresh after a pause draws');
      assert.equal(frames.at(-1).dt, 0, 'the pause is not time that passed');
      loop.setPaused(true);
    }
  } finally {
    screen.done();
  }
});

test('a loop paused, or paused and resumed, from inside its own frame is left with none or one animation frame to come', () => {
  const screen = byHand();
  try {
    let then = () => {};
    const loop = createLoop({ step() {}, frame: () => then(), rate: () => Infinity });
    loop.start();
    then = () => loop.setPaused(true);
    screen.refresh(1000);
    assert.equal(screen.waiting(), 0);
    loop.setPaused(false);
    then = () => { loop.setPaused(true); loop.setPaused(false); };
    screen.refresh(2000);
    assert.equal(screen.waiting(), 1);
  } finally {
    screen.done();
  }
});

test('at Low quality frames are evenly spaced, and the ship moves as far in each', () => {
  for (const [hz, gap] of [[60, 1], [90, 2], [100, 2], [120, 3], [144, 3]]) {
    const times = refreshes(hz, 3, 1000), late = drawn(createPacer(), times, COOL_RATE).slice(-60);
    for (let i = 1; i < late.length; i++) assert.ok(Math.abs((late[i] - late[i - 1]) * hz / 1000 - gap) < 0.1, `${hz} Hz: a frame after ${late[i] - late[i - 1]} ms`);
    // As drawn: the steps done, and `alpha` of the last one still to come.
    const screen = byHand(), seen = [];
    try {
      let steps = 0;
      const loop = createLoop({ step: () => { steps++; }, frame: (dt, alpha) => seen.push(steps + alpha), rate: () => COOL_RATE });
      loop.start();
      for (const t of times) screen.refresh(t);
      loop.setPaused(true);
    } finally {
      screen.done();
    }
    const last = seen.slice(-60);
    for (let i = 1; i < last.length; i++) assert.ok(Math.abs(last[i] - last[i - 1] - (60 * gap) / hz) < 0.05, `${hz} Hz: ${last[i] - last[i - 1]} steps of motion in a frame`);
  }
});

test('a display with frames to spare at Low is known after a second and more, whatever is drawn, and told once', () => {
  const spare = (hz, target = COOL_RATE) => { const pacer = createPacer(); drawn(pacer, refreshes(hz, 3, 1000), target); return pacer.spare; };
  assert.deepEqual([60, 75, 90, 100, 120, 144, 165, 240].map((hz) => spare(hz)), [false, false, true, false, true, true, true, true]);
  assert.deepEqual([FRAME_RATE, IDLE_RATE, Infinity].map((target) => spare(120, target)), [true, true, true], 'ready for when Low is asked for');
  const screen = byHand(), told = [];
  try {
    const loop = createLoop({ step() {}, frame() {}, rate: () => COOL_RATE, onSpare: (is) => told.push(is) });
    loop.start();
    for (const t of refreshes(120, 1, 1000)) screen.refresh(t);
    assert.deepEqual(told, [], 'not yet sure');
    for (const t of refreshes(120, 3, 2000)) screen.refresh(t);
    assert.deepEqual(told, [true]);
    for (const t of refreshes(60, 0.6, 5000)) screen.refresh(t); // slowed for a moment
    for (const t of refreshes(120, 3, 5600)) screen.refresh(t);
    assert.deepEqual(told, [true], 'a slow moment does not change the picture');
    for (const t of refreshes(60, 3, 8600)) screen.refresh(t); // the window moved to another display
    assert.deepEqual(told, [true, false]);
    loop.setPaused(true);
  } finally {
    screen.done();
  }
});

test('what is drawn a second: Low 40 where High draws 60, a waiting screen 30 at either, and every refresh when asked', () => {
  assert.deepEqual([false, true].map((low) => drawRate('60', low)), [FRAME_RATE, COOL_RATE]);
  assert.deepEqual([false, true].map((low) => drawRate('60', low, true)), [IDLE_RATE, IDLE_RATE]);
  assert.deepEqual([false, true].map((low) => drawRate('display', low, true)), [Infinity, Infinity]);
});

test('the pause screen names the rate it comes to, and only Low at that rate is drawn sharper', () => {
  assert.deepEqual(graphicsOf('60', true, true), { sharper: true, shown: '40' });
  assert.deepEqual(graphicsOf('60', true, false), { sharper: false, shown: '60' }, 'a 60 Hz display');
  assert.deepEqual(graphicsOf('60', false, true), { sharper: true, shown: '60' }, 'High: ready for when Low is asked for');
  assert.deepEqual(graphicsOf('display', true, true), { sharper: false, shown: 'display' });
});
