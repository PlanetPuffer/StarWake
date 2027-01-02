// The baked sounds the page has: asked for by recipe, made in workers, kept as audio buffers. A recipe not here yet, or never to
// be (no worker, one that fails), is simply not `ready`, and the sound's own maker in its file plays instead.
import { RATE, TAIL_RATE } from './rates.js';
import { ORDER } from './users.js';

/** The baker's code, put in by the build (scripts/baker.mjs); in Node there is none, and nothing is baked. */
const CODE = typeof BAKER === 'string' ? BAKER : null;
const FEW_CORES = 4;
const LIMIT = 40e6; // bytes of samples kept: over it the recipe longest unheard goes, never one baked for everyone or one of those last kept for

/** A worker running the baker, or null where there is none to be had. */
function hire() {
  if (!CODE || typeof Worker !== 'function') return null;
  const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.letGo = () => URL.revokeObjectURL(url); // not before it has read it
  return worker;
}

/** `start()` gives a worker (or null, or throws), `hands` how many at once, `log` is told once of what went wrong. */
export function createShelf({ start = hire, hands = globalThis.navigator?.hardwareConcurrency > FEW_CORES ? 2 : 1, log = console.warn, limit = LIMIT, always = ORDER } = {}) {
  const kept = new Map(), asked = new Set(), workers = new Set();
  let due = [], queue = [], broken = false, makeBuffer = null, told = false;
  const tell = (fault) => { if (!told) log(`heavy sounds: ${fault}; the plain ones play instead`); told = true; };
  const dismiss = (worker) => { workers.delete(worker); worker.terminate(); worker.letGo?.(); };
  function fail(fault) {
    broken = true;
    queue = [];
    for (const worker of [...workers]) dismiss(worker);
    tell(fault);
  }
  /** Room made for `name`, just come: what goes is baked again when it is next asked for. */
  function clear(name) {
    let held = [...kept.values()].reduce((n, { bytes }) => n + bytes, 0);
    for (const [other, { bytes }] of [...kept]) {
      if (held <= limit) return;
      if (other === name || always.includes(other) || due.includes(other)) continue;
      kept.delete(other);
      asked.delete(other);
      held -= bytes;
    }
  }
  /** The next of the queue to `worker`, or its end. */
  function next(worker) {
    if (queue.length > 0) worker.postMessage(queue.shift());
    else dismiss(worker);
  }
  function arrive(worker, { name, takes, tail, rapid, fault }) {
    if (fault) tell(`${name}, ${fault}`);
    else if (asked.has(name)) { // (not let go of while it was made)
      kept.set(name, { rapid, takes: takes.map((x) => makeBuffer([x], RATE)), tail: makeBuffer(tail, TAIL_RATE), bytes: [...takes, ...tail].reduce((n, x) => n + x.byteLength, 0) });
      clear(name);
    }
    next(worker);
  }
  function work() {
    while (!broken && workers.size < Math.min(hands, workers.size + queue.length)) {
      try {
        const worker = start();
        if (!worker) { broken = true; queue = []; return; }
        workers.add(worker);
        worker.onmessage = ({ data }) => arrive(worker, data);
        worker.onerror = (e) => { e.preventDefault?.(); fail(e.message || 'the worker did not start'); };
        next(worker);
      } catch (e) {
        fail(String(e));
      }
    }
  }
  return {
    /** These recipes made, in this order, each once; `soon`: before those already waiting. `buffers(ears, rate)` makes an audio buffer, as the last time where none is given. */
    want(names, buffers = makeBuffer, soon = false) {
      makeBuffer = buffers;
      if (broken) return;
      const fresh = names.filter((name) => !kept.has(name) && (!asked.has(name) || (soon && queue.includes(name))));
      if (soon) queue = [...fresh, ...queue.filter((name) => !fresh.includes(name))];
      else queue.push(...fresh);
      for (const name of fresh) asked.add(name);
      work();
    },
    /** Only these, and what is baked for everyone, are kept and waited for: a last sector's own go. One still to be heard is made again. */
    keep(names) {
      due = names;
      const stays = (name) => names.includes(name) || always.includes(name);
      queue = queue.filter(stays);
      for (const name of [...asked]) if (!stays(name)) { asked.delete(name); kept.delete(name); }
    },
    /** `{ takes, tail, rapid }` of a recipe, its samples audio buffers, or undefined. */
    ready(name) {
      const baked = kept.get(name);
      if (baked) { kept.delete(name); kept.set(name, baked); } // the last heard at the end
      return baked;
    },
    /** Recipes asked for and not here yet, and whether there will be no more. */
    get waiting() { return broken ? 0 : queue.length + workers.size; },
  };
}
