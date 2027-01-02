// How many objects and arrays a step makes, for a test that a frame makes none. Not by `heapUsed`: that counts the lone numbers the engine
// boxes as well, and how many of those there are (125 to 700 bytes a frame of the same code) is as its compiler happened to settle.
import { Session } from 'node:inspector';

const FRAMES = 500, NUMBER = 16, SETTLES = 20_000; // `NUMBER`: a boxed number's bytes; the smallest object or array is larger. `SETTLES`: ms

function counted(step, within) {
  const session = new Session();
  session.connect();
  const post = (method, params) => { let got; session.post(method, params, (error, result) => { if (error) throw new Error(error.message); got = result; }); return got; };
  post('HeapProfiler.startSampling', { samplingInterval: 1, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < FRAMES; i++) step(i);
  const { profile } = post('HeapProfiler.stopSampling');
  session.disconnect();
  const nodes = within && new Set();
  if (within) (function look(node, inside) {
    const its = inside || within.test(node.callFrame.url);
    if (its) nodes.add(node.id);
    for (const c of node.children) look(c, its);
  })(profile.head, false);
  return profile.samples.filter((s) => s.size > NUMBER && (!nodes || nodes.has(s.nodeId))).length / FRAMES;
}

/** Objects and arrays made a frame by `step(i)`: the least of 30 looks and as many as fit in `SETTLES` (no more once one is under `enough`, as the tests ask, for a step known to make something), as the engine makes some itself until it has compiled all of it, and its compiler is a thread that a busy machine keeps waiting: 30 looks of a short step are over in a second. The look's own are some 0.05. `within`, a pattern: only those made under code of a file whose address it matches, for a part of a step that cannot be run alone. */
export function madeBy(step, enough = 0.1, within = null) {
  const ends = performance.now() + SETTLES;
  let least = Infinity;
  for (let look = 0; (look < 30 || performance.now() < ends) && !(look && least < enough); look++) {
    for (let i = 0; i < 4000; i++) step(i);
    least = Math.min(least, counted(step, within));
  }
  return least;
}
