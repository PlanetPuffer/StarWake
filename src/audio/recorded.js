// What every player of recorded music (calm.js, fightmusic.js) is made of: one clock of bars, lanes of loudness that know where they will be,
// a pack's sounds unpacked (pack.js), and its layers' pieces started one into the next on those bars.
export const SOON = 0.1; // s from something being ready to its first note
export const SEAM = 0.02;       // s two pieces of a layer cross over in
const AHEAD = 2;         // bars before it is heard that a piece is unpacked
const LATE = 0.3;        // s a piece comes in that was not ready for its bar, and a layer goes in whose next piece is not
export const LET_GO = 1; // s after a layer is out that its sounds are let go of
const NIGH = 0.35;       // s before its bar that a piece is given up

/** The clock of bars that whatever plays recorded music shares: it starts with the first to play and runs on. `bar`, a bar's seconds. */
export function createBars() {
  return {
    origin: null, bar: 0,
    start(t, bar) { [this.origin, this.bar] = [t, bar]; },
    timeOf(b) { return this.origin + b * this.bar; },
    /** Which bar `t` lies in, and how far. */
    at(t) { return (t - this.origin) / this.bar; },
  };
}

/** What `param` is told to do, which stands `at` something now: where it will be at any time is known, so a new way can start from there without a corner. */
export function wayOf(param, at) {
  let points = [[0, at]];
  param.value = at;
  const value = (t) => {
    const n = points.findIndex(([when]) => when > t);
    if (n <= 0) return points[n < 0 ? points.length - 1 : 0][1];
    const [[a, from], [b, next]] = [points[n - 1], points[n]];
    return from + (next - from) * (t - a) / (b - a);
  };
  /** From `t` on, through `way`: `[time, value]`, each after the last. */
  const go = (t, way) => {
    const from = value(t);
    points = [...points.filter(([when]) => when < t), [t, from], ...way];
    param.cancelScheduledValues(t); // a ramp on its way at `t` goes whole with it, so what of it lies before `t` is laid again
    param.linearRampToValueAtTime(from, t);
    for (const [when, to] of way) param.linearRampToValueAtTime(to, when);
  };
  /** From `t` on down through `way`, each a share of what it is there: what is silent stays so. */
  const sink = (t, way) => { const from = value(t); go(t, way.map(([when, share]) => [when, share * from])); };
  return { value, go, sink };
}

/** The sounds of packs for the player on `ctx`, on the clock `bars` (createBars). `unpack(bytes, rate)` gives a promise of a piece's sound; `lasting(name, pack)`, whether the sounds
 *  of a layer are kept. `live`, for music that follows a fight: what is played once starts `spare` before its bar, where its players draw breath; a layer may come at short notice; and one whose
 *  next piece is not there in time falls, and comes back with it. */
export function createRecorded(ctx, bars, unpack, lasting, live = false) {
  const kept = new Map(); // by pack: its sounds that are kept, by their packed bytes
  const sounding = new Map(); // by their packed bytes: the sounds still in a source, which are in memory whether kept or not, and in how many

  /** A gain into `to`, and its way. */
  function lane(to, at = 1) {
    const node = ctx.createGain();
    node.connect(to);
    return { node, ...wayOf(node.gain, at) };
  }
  /** Piece `n` of layer `name` of `pack`, unpacked or on its way to be. */
  function soundOf(pack, name, n) {
    const { pieces, rate } = pack.layers[name], bytes = pieces[n], known = kept.get(pack)?.get(bytes), again = sounding.get(bytes)?.sound;
    if (known) return known;
    const sound = again ?? { buffer: null, failed: false };
    if (!again) unpack(bytes, rate).then((b) => { sound.buffer = b; }, () => { sound.failed = true; });
    if (lasting(name, pack)) {
      if (!kept.has(pack)) kept.set(pack, new Map());
      kept.get(pack).set(bytes, sound);
    }
    return sound;
  }
  /** Layer `name` of `pack` from bar `b`, `at` loud, into `to`. `round`: again and again, till its `out` is set. */
  function take(pack, name, b, to, at = 1, round = false) {
    const layer = pack.layers[name];
    return { name, layer, start: b, out: round ? Infinity : b + layer.bars, round, from: null, to: lane(to, at), next: 0, sound: null, edge: null, sources: new Map() };
  }
  /** `sound`, unpacked from `bytes`, whose bar is at `begin`, is heard in `one` from `t`, whole after `rise`, to `end`. */
  function start(one, bytes, sound, t, rise, begin, end, spare) {
    const source = ctx.createBufferSource(), edge = lane(one.to.node, 0);
    source.buffer = sound.buffer;
    const held = sounding.get(bytes) ?? { sound, sources: 0 };
    held.sources++;
    sounding.set(bytes, held);
    source.connect(edge.node);
    edge.go(t, [[t + rise, 1], [end - SEAM / 2, 1], [end + SEAM / 2, 0]]);
    source.start(t, Math.max(0, t - begin + spare)); // from its very first sound the sum may come out a hair under 0, which a browser refuses
    source.onended = () => {
      edge.node.disconnect();
      one.sources.delete(source);
      if (!--held.sources) sounding.delete(bytes);
    };
    one.sources.set(source, begin);
    one.edge = edge;
  }
  /** The pieces of `one` that are due are unpacked, and started as they come. Its `from`, where the first starts if that is not on its bar. */
  function feedOne(one, pack, clock) {
    const { spare, piece: long } = pack, { pieces } = one.layer;
    for (;;) {
      const n = one.round ? one.next % pieces.length : one.next, past = one.round ? one.start + Math.floor(one.next / pieces.length) * one.layer.bars : one.start; // the bar its round began on
      const b = past + n * long, begin = bars.timeOf(b);
      if (n >= pieces.length || b >= one.out || clock < bars.timeOf(b - AHEAD)) return;
      one.sound ??= soundOf(pack, one.name, n);
      const { buffer, failed } = one.sound;
      if (live && !buffer && one.edge && (failed || clock > begin - NIGH)) {
        const t = Math.max(clock + SEAM, begin - NIGH);
        if (t < begin) one.edge.go(t, [[Math.min(t + LATE, begin + spare - SEAM), 0]]); // no longer than it sounds
        one.edge = null;
      }
      if (!buffer && !failed) return;
      const end = bars.timeOf(n === pieces.length - 1 ? past + one.layer.bars : b + long);
      const breath = live && one.from === null && !one.round && n === 0, due = one.from ?? (breath ? begin - spare : begin);
      // late: the rest of it, from the next bar
      const from = clock + (live ? SEAM : SOON + spare) < due ? due : bars.timeOf(Math.max(b, Math.ceil(bars.at(clock + SOON)))), late = from > due;
      const lead = late || breath ? 0 : SEAM / 2;
      if (buffer && from < end) start(one, pieces[n], one.sound, from - lead, late ? LATE : SEAM, begin, end, spare);
      one.sound = one.from = null;
      one.next++;
    }
  }
  return {
    lane, soundOf, take,
    /** All that is due of `takes` is started; takes long over go. */
    feed(takes, pack, clock) {
      for (let i = 0; i < takes.length; i++) feedOne(takes[i], pack, clock);
      for (let i = takes.length - 1; i >= 0; i--) {
        if (clock <= bars.timeOf(takes[i].out) + LET_GO) continue;
        takes[i].to.node.disconnect();
        for (const source of takes[i].sources.keys()) source.stop(); // it would hold its sound to the end of it
        takes.splice(i, 1);
      }
    },
    /** What of `takes` would begin after its `out` stays away, and its sounds are not held for it. */
    forgo(takes) {
      for (const { out, sources } of takes) for (const [source, begin] of sources) if (begin >= bars.timeOf(out) + SEAM) source.stop();
    },
    /** Of what is kept, only the packs go on that are `wanted(pack)`, and of those the sounds that are `needed(bytes, pack)`. */
    letGo(wanted, needed = null) {
      for (const [pack, sounds] of kept) {
        if (!wanted(pack)) kept.delete(pack);
        else if (needed) for (const bytes of sounds.keys()) if (!needed(bytes, pack)) sounds.delete(bytes);
      }
    },
    /** The packs with sounds kept, for the tests and the tools; and how many of `pack`, or their sum by `weigh(buffer)`. */
    held: () => [...kept.keys()],
    count: (pack, weigh = () => 1) => [...kept.get(pack)?.values() ?? []].reduce((sum, { buffer }) => sum + weigh(buffer), 0),
  };
}
