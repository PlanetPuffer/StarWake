import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameStats, probeText, SPIKE_MS } from '../src/ui/perf.js';
import { createGpuTimer } from '../src/render/gputimer.js';

let ids = 0;
/** One frame's parts as main.js reports them; `t` in seconds. */
const parts = (t, more = {}, events = []) => ({ id: ids++, t, sim: 0, scene: 0, draw: 0, ...more, events });

test("a frame's whole time is the interval that follows it, so it is recorded when the next frame comes", () => {
  const stats = createFrameStats();
  const first = parts(0, { sim: 2, scene: 3, draw: 5 });
  stats.frame(16, first);
  assert.equal(stats.worst(0), null, 'nothing until the next frame says how long this one took');
  stats.frame(40, parts(0.04));
  const w = stats.worst(0.04);
  assert.equal(w.id, first.id);
  assert.equal(w.total, 40);
  assert.equal(w.browser, 30, 'what our own work does not explain');
});

test('the browser share is never negative', () => {
  const stats = createFrameStats();
  stats.frame(16, parts(0, { sim: 2, scene: 3, draw: 5 }));
  stats.frame(5, parts(0.005));
  assert.equal(stats.worst(0.005).browser, 0);
});

test('an interval of 0 (the first frame after a pause) drops the frame before the pause', () => {
  const stats = createFrameStats();
  stats.frame(16, parts(0));
  stats.frame(0, parts(5));      // the pause's length is not a frame time
  stats.frame(16, parts(5.016));
  assert.equal(stats.worst(5.016).t, 5, 'only the frame after the pause is recorded');
});

test('a frame drawn outside the loop (null interval) records neither itself nor the frame before it', () => {
  const stats = createFrameStats();
  stats.frame(16, parts(0));
  stats.frame(null, parts(0.01, { sim: 500 }));
  stats.frame(16, parts(0.02));
  assert.equal(stats.worst(0.02), null);
  stats.frame(16, parts(0.036));
  assert.equal(stats.worst(0.036).t, 0.02);
});

test('the worst frame comes from the last two seconds only', () => {
  const stats = createFrameStats();
  stats.frame(16, parts(0));
  stats.frame(90, parts(1.5)); // ends the t=0 frame: 90 ms
  stats.frame(30, parts(2.5)); // the t=1.5 frame: 30 ms
  stats.frame(20, parts(2.6)); // the t=2.5 frame: 20 ms
  assert.equal(stats.worst(2.6).total, 30, 'the 90 ms frame at t=0 has aged out');
  assert.equal(stats.worst(10), null, 'nothing recent');
});

test('a frame over SPIKE_MS is logged with each event type once, newest last, at most 20', () => {
  const stats = createFrameStats();
  stats.frame(SPIKE_MS - 1, parts(0));
  stats.frame(16, parts(0.1, {}, ['missile', 'explode', 'missile']));
  assert.equal(stats.spikes.length, 0);
  for (let i = 0; i < 25; i++) stats.frame(SPIKE_MS + i, parts(1 + i, {}, ['missile', 'explode', 'missile']));
  assert.equal(stats.spikes.length, 20);
  assert.equal(stats.spikes.at(-1).total, SPIKE_MS + 24);
  assert.deepEqual(stats.spikes.at(-1).events, ['missile', 'explode']);
});

test('a GPU time that arrives later lands on the frame it measured, even once it is only a logged spike', () => {
  const stats = createFrameStats();
  const a = parts(0);
  stats.frame(16, a);
  const b = parts(0.02);
  stats.frame(16, b);            // a took 16 ms
  stats.frame(25, parts(0.04));  // b took 25 ms
  stats.gpu(a.id, 14.5);
  assert.equal(stats.worst(0.04).id, b.id);
  assert.equal(stats.worst(0.04).gpu, undefined, 'the other frame has none yet');
  const spike = parts(5);
  stats.frame(16, spike);
  stats.frame(80, parts(9)); // the spike took 80 ms, and has aged out of the window by t=9
  stats.gpu(spike.id, 70);
  assert.equal(stats.spikes.at(-1).gpu, 70);
});

test('the probe line names every part, the canvas size and the events', () => {
  const text = probeText({ total: 84.4, sim: 0.6, scene: 3.2, draw: 2.1, gpu: 70.2, browser: 8.4, events: ['missile', 'explode'] }, [2880, 1620]);
  assert.equal(text, 'WORST 84 MS · SIM 0.6 · SCENE 3.2 · DRAW 2.1 · GPU 70.2 · BROWSER 8.4 · 2880×1620 · missile explode');
  assert.equal(probeText({ total: 16.7, sim: 1, scene: 1, draw: 1, browser: 13.7, events: [] }, [1280, 720]),
    'WORST 17 MS · SIM 1.0 · SCENE 1.0 · DRAW 1.0 · GPU – · BROWSER 13.7 · 1280×720');
  assert.equal(probeText(null, [1280, 720]), 'WORST – · 1280×720');
});

/** A WebGL2 stand-in with the timer extension: queries finish when `ready` says so; reading the disjoint flag clears it, as on a real GPU. */
function fakeGl({ ext = true } = {}) {
  const gl = {
    ready: new Set(), elapsed: new Map(), disjoint: false, begun: 0, deleted: 0, made: 0,
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    getExtension: (name) => (ext && name === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: 9, GPU_DISJOINT_EXT: 10 } : null),
    createQuery: () => ({ n: gl.made++ }),
    deleteQuery: () => { gl.deleted++; },
    beginQuery: () => { gl.begun++; },
    endQuery() {},
    getParameter(p) {
      if (p !== 10) return null;
      const d = gl.disjoint;
      gl.disjoint = false;
      return d;
    },
    getQueryParameter: (q, p) => (p === 1 ? gl.ready.has(q.n) : gl.elapsed.get(q.n)),
  };
  return gl;
}

test('the GPU timer reports each frame once its query is ready, in nanoseconds turned to ms, and frees the query', () => {
  const gl = fakeGl();
  const timer = createGpuTimer(gl);
  assert.equal(timer.available, true);
  timer.begin(7); timer.end();
  timer.begin(8); timer.end();
  assert.deepEqual(timer.poll(), [], 'nothing ready yet');
  gl.ready.add(0); gl.elapsed.set(0, 12_500_000);
  assert.deepEqual(timer.poll(), [{ id: 7, ms: 12.5 }]);
  gl.ready.add(1); gl.elapsed.set(1, 3_000_000);
  assert.deepEqual(timer.poll(), [{ id: 8, ms: 3 }]);
  assert.deepEqual(timer.poll(), [], 'each result once');
  assert.equal(gl.deleted, 2);
});

test('a second begin before end is ignored, so queries never nest', () => {
  const gl = fakeGl();
  const timer = createGpuTimer(gl);
  timer.begin(1); timer.begin(2); timer.end();
  assert.equal(gl.begun, 1);
  gl.ready.add(0); gl.elapsed.set(0, 1_000_000);
  assert.deepEqual(timer.poll(), [{ id: 1, ms: 1 }]);
});

test('a disjoint GPU (clock change, context switch) drops and frees the results it spoiled', () => {
  const gl = fakeGl();
  const timer = createGpuTimer(gl);
  timer.begin(1); timer.end();
  gl.ready.add(0); gl.elapsed.set(0, 5_000_000);
  gl.disjoint = true;
  assert.deepEqual(timer.poll(), []);
  assert.deepEqual(timer.poll(), [], 'the spoiled result does not come back once the flag clears');
  assert.equal(gl.deleted, 1);
});

test('disposing the timer frees every query still in flight', () => {
  const gl = fakeGl();
  const timer = createGpuTimer(gl);
  timer.begin(1); timer.end();
  timer.begin(2); timer.end();
  timer.begin(3);
  timer.dispose();
  assert.equal(gl.deleted, 3);
});

test('without the extension the timer does nothing and says so', () => {
  const timer = createGpuTimer(fakeGl({ ext: false }));
  assert.equal(timer.available, false);
  timer.begin(1); timer.end();
  assert.deepEqual(timer.poll(), []);
  timer.dispose();
});
