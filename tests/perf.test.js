import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameStats, probeText, SPIKE_MS } from '../src/ui/perf.js';
import { createGpuTimer } from '../src/render/gputimer.js';

let ids = 0;
const frame = (stats, t, total, parts = {}, events = []) => stats.push({ id: ids++, t, total, sim: 0, scene: 0, draw: 0, ...parts, events });

test('the browser share is what is left of the frame after our own work', () => {
  const stats = createFrameStats();
  const f = frame(stats, 0, 40, { sim: 2, scene: 3, draw: 5 });
  assert.equal(f.browser, 30);
  assert.equal(frame(stats, 0.1, 5, { sim: 2, scene: 3, draw: 5 }).browser, 0, 'never negative');
});

test('the worst frame comes from the last two seconds only', () => {
  const stats = createFrameStats();
  frame(stats, 0, 90);
  frame(stats, 1.5, 30);
  frame(stats, 2.5, 20);
  assert.equal(stats.worst(2.6).total, 30, 'the 90 ms frame at t=0 has aged out');
  assert.equal(stats.worst(10), null, 'nothing recent');
});

test('a frame over SPIKE_MS is logged with the events it drew, newest last, at most 20', () => {
  const stats = createFrameStats();
  frame(stats, 0, SPIKE_MS - 1);
  assert.equal(stats.spikes.length, 0);
  for (let i = 0; i < 25; i++) frame(stats, i, SPIKE_MS + i, {}, ['missile', 'explode', 'missile']);
  assert.equal(stats.spikes.length, 20);
  assert.equal(stats.spikes.at(-1).total, SPIKE_MS + 24);
  assert.deepEqual(stats.spikes.at(-1).events, ['missile', 'explode'], 'each event type once');
});

test('a GPU time that arrives later lands on the frame it measured', () => {
  const stats = createFrameStats();
  const a = frame(stats, 0, 20);
  frame(stats, 0.02, 25);
  stats.gpu(a.id, 14.5);
  assert.equal(stats.worst(0.03).gpu ?? null, null, 'the second frame has none yet');
  assert.equal(a.gpu, 14.5);
});

test('the probe line names every part, the canvas size and the events', () => {
  const text = probeText({ total: 84.4, sim: 0.6, scene: 3.2, draw: 2.1, gpu: 70.2, browser: 8.4, events: ['missile', 'explode'] }, [2880, 1620]);
  assert.equal(text, 'WORST 84 MS · SIM 0.6 · SCENE 3.2 · DRAW 2.1 · GPU 70.2 · BROWSER 8.4 · 2880×1620 · missile explode');
  assert.equal(probeText({ total: 16.7, sim: 1, scene: 1, draw: 1, browser: 13.7, events: [] }, [1280, 720]),
    'WORST 17 MS · SIM 1.0 · SCENE 1.0 · DRAW 1.0 · GPU – · BROWSER 13.7 · 1280×720');
  assert.equal(probeText(null, [1280, 720]), 'WORST – · 1280×720');
});

/** A WebGL2 stand-in with the timer extension: queries finish when `ready` says so. */
function fakeGl({ ext = true } = {}) {
  const queries = [];
  const gl = {
    ready: new Set(), elapsed: new Map(), disjoint: false,
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    getExtension: (name) => (ext && name === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: 9, GPU_DISJOINT_EXT: 10 } : null),
    createQuery: () => { const q = { n: queries.length }; queries.push(q); return q; },
    deleteQuery() {},
    beginQuery: (target, q) => { gl.active = q; },
    endQuery: () => { gl.active = null; },
    getParameter: (p) => (p === 10 ? gl.disjoint : null),
    getQueryParameter: (q, p) => (p === 1 ? gl.ready.has(q.n) : gl.elapsed.get(q.n)),
  };
  return gl;
}

test('the GPU timer reports each frame once its query is ready, in nanoseconds turned to ms', () => {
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
});

test('a disjoint GPU (clock change, context switch) drops the pending results', () => {
  const gl = fakeGl();
  const timer = createGpuTimer(gl);
  timer.begin(1); timer.end();
  gl.ready.add(0); gl.elapsed.set(0, 5_000_000);
  gl.disjoint = true;
  assert.deepEqual(timer.poll(), []);
});

test('without the extension the timer does nothing and says so', () => {
  const timer = createGpuTimer(fakeGl({ ext: false }));
  assert.equal(timer.available, false);
  timer.begin(1); timer.end();
  assert.deepEqual(timer.poll(), []);
});
