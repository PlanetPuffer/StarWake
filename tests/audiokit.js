// A Web Audio stand-in for the sound's tests: it plays nothing, and remembers what it was asked for.

/**
 * `log`: every source and filter a sound builds, with its type; `starts`: when each source starts, against the clock;
 * `targets`: every gain fade's target; `peaks`: the loudest each gain is ramped to. A node keeps where it leads (`to`) and
 * a parameter its events (`events`). A context runs a moment after it is made or asked to, as a browser's does, and not
 * at all if it has been put to sleep by then: `await heardFrom()` for that moment.
 */
export function fakeContext() {
  const log = [], starts = [], targets = [], peaks = [], contexts = [], nodes = [];
  let clock = null;
  const param = (value = 0, isGain = false) => {
    const p = { value, events: [] };
    const event = (kind) => (v, at, over) => { p.events.push({ kind, v, at, over }); if (isGain && kind === 'target') targets.push(v); if (isGain && /Ramp/.test(kind)) peaks.push(v); return p; };
    return Object.assign(p, { setValueAtTime: event('set'), exponentialRampToValueAtTime: event('expRamp'), linearRampToValueAtTime: event('linRamp'), setTargetAtTime: event('target'), cancelScheduledValues: (at) => { p.events = p.events.filter((e) => e.at < at); } });
  };
  const node = (kind, extra = {}) => {
    const n = { kind, to: [], connect(next) { n.to.push(next); return next; }, disconnect(one) { n.to = one ? n.to.filter((to) => to !== one) : []; }, ...extra };
    nodes.push(n);
    return n;
  };
  const source = (kind, name) => {
    const n = node(kind, { frequency: param(440), detune: param(), loop: false, setPeriodicWave() { n.type = 'wave'; } });
    n.start = (t, offset) => { if (t < 0 || offset < 0) throw new RangeError(`start(${t}, ${offset}): under 0, which no browser takes`); n.began = t ?? clock.currentTime; n.offset = offset; log.push(name(n)); starts.push({ t: n.began, now: clock.currentTime }); };
    n.stop = (t) => { n.ends = t; };
    return n;
  };
  class Ctx {
    constructor() {
      this.currentTime = 0;
      this.state = 'suspended';
      this.sampleRate = 8000;
      this.destination = node('out');
      clock = this;
      contexts.push(this);
      this.become('running');
    }
    become(state) { this.asked = state; return Promise.resolve().then(() => { if (this.state !== 'closed') this.state = this.asked; }); }
    resume() { return this.become('running'); }
    suspend() { return this.become('suspended'); }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createGain() { return node('gain', { gain: param(1, true) }); }
    createDynamicsCompressor() { return node('comp', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createDelay() { return node('delay', { delayTime: param() }); }
    createChannelMerger() { return node('ears'); }
    createWaveShaper() { return node('ceiling'); }
    createStereoPanner() { return node('pan', { pan: param() }); }
    createPeriodicWave() { return {}; }
    createBuffer(ch, len) { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / 8000, getChannelData: (c) => d[c], copyToChannel: (x, c) => d[c].set(x) }; }
    createOscillator() { return source('osc', (n) => `osc:${n.type}`); }
    createBufferSource() { return Object.assign(source('noise', () => 'noise'), { playbackRate: param(1) }); }
    createBiquadFilter() {
      const f = node('filter', { type: 'lowpass', frequency: param(350), detune: param(), Q: param(), gain: param() }), { connect } = f;
      f.connect = (next) => { log.push(`filter:${f.type}`); return connect(next); };
      return f;
    }
  }
  return { Ctx, log, starts, targets, peaks, contexts, nodes, clock: () => clock };
}

export const heardFrom = () => new Promise((r) => { setImmediate(r); });

/** Timers the test drives by hand: `every` (the music's) and `later`, each handing back its cancel; `fire()` runs the first kind, `pass()` the second's as if their time had come. */
export function fakeTimer() {
  const timers = [], due = [];
  const add = (list, entry) => {
    list.push(entry);
    return () => { const i = list.indexOf(entry); if (i >= 0) list.splice(i, 1); };
  };
  return {
    timers, due,
    every: (fn) => add(timers, fn),
    later: (fn, ms) => add(due, { fn, ms }),
    fire: () => [...timers].forEach((fn) => fn()),
    pass: () => due.splice(0).forEach(({ fn }) => fn()),
  };
}
