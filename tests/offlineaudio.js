// An audio context that plays into memory, in step with whoever drives it: what the players of recorded music (src/audio/calm.js, fightmusic.js) lay out is heard as samples, without a
// browser. It has what they use and no more: gains, a low-pass, buffers, and a parameter's `value`, cancelScheduledValues and linearRampToValueAtTime, as the Web Audio standard has them.
// It also keeps `cuts`: how loud each sound was (its gains' product) when it was stopped or let go of before its end.

const BLOCK = 64;

/** A parameter: what it is told, and `fill`, its values for `n` samples from `t`. */
function param(ctx, value) {
  let events = [], rest = value; // `{ t, v, ramp }` by time; `rest`, where it stands before the first
  const at = (t) => {
    let i = events.findIndex((e) => e.t > t);
    if (i < 0) i = events.length;
    const last = events[i - 1], next = events[i];
    if (!next?.ramp || !last) return last ? last.v : rest;
    return last.v + (next.v - last.v) * (t - last.t) / (next.t - last.t);
  };
  const put = (e) => {
    if (!events.length) events.push({ t: ctx.currentTime, v: rest, ramp: false });
    let i = events.length;
    while (i > 0 && events[i - 1].t > e.t) i--;
    events.splice(i, 0, e);
  };
  return {
    get value() { return at(ctx.currentTime); },
    set value(v) { [events, rest] = [[], v]; },
    cancelScheduledValues(t) { const had = at(Math.min(t, ctx.currentTime)); events = events.filter((e) => e.t < t); if (!events.length) rest = had; },
    linearRampToValueAtTime(v, t) { put({ t, v, ramp: true }); },
    at,
    fill(into, t, n, rate) {
      while (events.length > 1 && events[1].t <= t) events.shift();
      if (events.length < 2) return into.fill(events[0]?.v ?? rest, 0, n); // nothing to come
      for (let i = 0; i < n; i++) into[i] = at(t + i / rate);
      return into;
    },
  };
}

export function createOffline(rate) {
  const ctx = { sampleRate: rate, currentTime: 0, cuts: [], starts: [], deaf: 0 }, live = new Set();
  const loose = []; // what a part let go of held, till time goes on: joined again by then, it was only led another way
  let made = 0, block = 0; // samples and blocks made

  function node(make) {
    const own = { inputs: new Set(), to: null, done: -1, out: [new Float32Array(BLOCK), new Float32Array(BLOCK)], quiet: true };
    own.connect = (to) => { own.to = to; to.inputs.add(own); return to; };
    own.disconnect = () => {
      for (const s of live) if (!s.ended && reaches(s, own)) loose.push({ s, cut: { name: s.buffer.name, t: ctx.currentTime, loud: loudness(s) } });
      own.to?.inputs.delete(own);
      own.to = null;
    };
    own.pull = () => {
      if (own.done === block) return own;
      own.done = block;
      const [l, r] = own.out;
      l.fill(0);
      r.fill(0);
      own.quiet = true;
      for (const from of own.inputs) {
        const { quiet, out } = from.pull();
        if (quiet) continue;
        own.quiet = false;
        for (let i = 0; i < BLOCK; i++) { l[i] += out[0][i]; r[i] += out[1][i]; }
      }
      make(own);
      return own;
    };
    return own;
  }
  const reaches = (from, to) => { for (let x = from; x; x = x.to) if (x === to) return true; return false; };
  /** How loud source `s` is heard: 0, if it leads nowhere. */
  const loudness = (s) => { let loud = 1, x = s; for (; x.to; x = x.to) if (x.to.gain) loud *= x.to.gain.at(ctx.currentTime); return x === ctx.destination ? loud : 0; };

  ctx.destination = node(() => {});
  ctx.createGain = () => {
    const gains = new Float32Array(BLOCK), own = node(({ out: [l, r], quiet }) => {
      if (quiet) return;
      own.gain.fill(gains, ctx.currentTime, BLOCK, rate);
      for (let i = 0; i < BLOCK; i++) { l[i] *= gains[i]; r[i] *= gains[i]; }
    });
    own.gain = param(ctx, 1);
    return own;
  };
  ctx.createBiquadFilter = () => { // a low-pass: the standard's, but that it never opens whole, and its frequency is the same through a block
    const past = [[0, 0, 0, 0], [0, 0, 0, 0]], own = node(({ out }) => {
      const t = ctx.currentTime, f = Math.min(0.47 * rate, own.frequency.at(t) * 2 ** (own.detune.at(t) / 1200)), w = 2 * Math.PI * f / rate;
      own.quiet = false;
      const c = Math.cos(w), a = Math.sin(w) / 2 / 10 ** (own.Q.at(t) / 20), b = (1 - c) / 2;
      out.forEach((x, n) => {
        let [x1, x2, y1, y2] = past[n];
        for (let i = 0; i < BLOCK; i++) {
          const y = (b * x[i] + 2 * b * x1 + b * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a);
          [x2, x1, y2, y1] = [x1, x[i], y1, y];
          x[i] = y;
        }
        past[n] = [x1, x2, y1, y2];
      });
    });
    return Object.assign(own, { frequency: param(ctx, 350), detune: param(ctx, 0), Q: param(ctx, 1) });
  };
  ctx.createBufferSource = () => {
    let when = Infinity, from = 0, start = null;
    const own = node(({ out: [l, r] }) => {
      const t = ctx.currentTime, { sampleRate, channels } = own.buffer ?? {};
      if (own.ended || t + BLOCK / rate <= when) return;
      const [a, b = a] = channels, end = a.length - 1;
      if (t < ctx.deaf) { // only its end is kept
        own.ended = (t + (BLOCK - 1) / rate - when + from) * sampleRate + 1e-6 >= end;
        return;
      }
      own.quiet = false;
      start.first ??= loudness(own);
      for (let i = 0; i < BLOCK; i++) {
        const now = t + i / rate - when;
        if (now < 0) continue;
        const x = (now + from) * sampleRate, n = Math.floor(x + 1e-6), part = Math.max(0, x - n);
        if (n >= end) { own.ended = true; break; }
        l[i] = a[n] + (a[n + 1] - a[n]) * part;
        r[i] = b[n] + (b[n + 1] - b[n]) * part;
      }
    });
    own.start = (t, offset = 0) => {
      if (offset < 0) throw new RangeError(`start(${t}, ${offset}): under 0, which no browser takes`);
      [when, from] = [Math.max(t, ctx.currentTime), offset];
      ctx.starts.push(start = { name: own.buffer.name, sound: own.buffer, t, offset, late: t < ctx.currentTime }); // and `first`, how loud it is as it is first heard
      live.add(own);
    };
    own.stop = () => { if (!own.ended) ctx.cuts.push({ name: own.buffer.name, t: ctx.currentTime, loud: loudness(own) }); own.ended = true; };
    return own;
  };
  /** Every sound that plays now or is to, and how loud it is heard. */
  ctx.playing = () => [...live].map((s) => ({ name: s.buffer.name, buffer: s.buffer, loud: loudness(s) }));

  /** Plays on to `end`, into `left` and `right` from their start, where nothing is put before `ctx.deaf` s; whoever drives it has been asked first. */
  ctx.playTo = (end, left, right) => {
    for (const { s, cut } of loose.splice(0)) if (!reaches(s, ctx.destination)) ctx.cuts.push(cut);
    while ((made + BLOCK) / rate <= end) {
      block++;
      const deaf = made / rate < ctx.deaf;
      if (!deaf) {
        const { out } = ctx.destination.pull();
        left.set(out[0].subarray(0, Math.max(0, left.length - made)), Math.min(made, left.length));
        right?.set(out[1].subarray(0, Math.max(0, right.length - made)), Math.min(made, right.length));
      }
      made += BLOCK;
      ctx.currentTime = made / rate;
      for (const s of live) {
        if (!s.to) { s.ended = true; } // led nowhere: nobody hears it
        if (!s.ended) { if (deaf || !reaches(s, ctx.destination)) s.pull(); continue; }
        live.delete(s);
        s.onended?.();
      }
    }
  };
  return ctx;
}
