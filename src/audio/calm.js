// The player of the calm pieces: recorded layers (pack.js) laid on one clock of bars, which starts with the first of them and runs on. A piece
// plays as the flight did that it was cut from: air and tick (if it is not in the bed) run on, a bed comes every so many bars with one of the tune's
// quiet phrases or none, and near something great the swell comes once, whole, with the far horn after it. It opens over a
// bed's last bars, and the bed is then shut while it sounds, for its low notes clash with the swell's. Nothing is ever stopped while it is heard: what leaves falls, and what comes, comes on a bar.
import { unpackSound } from './pack.js';

const SOON = 0.1;       // s from a piece being ready to its first note
const SEAM = 0.02;      // s two pieces of a layer cross over in
const AHEAD = 2;        // bars before it is heard that a piece is unpacked
const WAITS = 11, YOUNG = 7; // bars into a bed: a swell starts over its end; before YOUNG it need not wait for that, the bed falls into its own end
const QUIET = 0.25;     // how loud what is called away is after 0.4 of a bar (12 dB down), out after one
const ENDS = [[1, 0.7], [2, 0]]; // and a swell called away for a fight, by bars of the fight's: it ends its phrase
const FALL = 2;         // bars anything leaving falls over
const BED = 18;         // bars from a swell's start to the next bed, if the pack does not say
const RISE = [[4, 0.37], [12, 1]];                              // the tick's loudness by beats: as a piece starts,
const SINK = [[2, 0.44], [10, 0.37], [22, 0], [62, 0], [74, 0.87], [86, 1]]; // and from a swell's start
const LOOPS = ['air', 'tick'];
const loopsOf = (pack) => LOOPS.filter((name) => pack.layers[name]);
const hornOf = ({ layers: { swell, horn } }) => horn.from - swell.from; // bars from a swell's start to the horn

/** The player on `ctx`, out to `out`. `rng` (core/rng.js) chooses the phrases; `unpack(bytes, rate)` gives a promise of a piece's sound. */
export function createCalm(ctx, out, rng, unpack = unpackSound) {
  /** A gain that knows where it will be at any time, so that a new way can start from there without a corner. */
  function lane(to, at = 1) {
    const node = ctx.createGain(), g = node.gain;
    let points = [[0, at]];
    g.value = at;
    node.connect(to);
    const value = (t) => {
      const n = points.findIndex(([when]) => when > t);
      if (n <= 0) return points[n < 0 ? points.length - 1 : 0][1];
      const [[a, from], [b, next]] = [points[n - 1], points[n]];
      return from + (next - from) * (t - a) / (b - a);
    };
    /** From `t` on, through `way`: `[time, loudness]`, each after the last. */
    const go = (t, way) => {
      const from = value(t);
      points = [...points.filter(([when]) => when < t), [t, from], ...way];
      g.cancelScheduledValues(t); // a ramp on its way at `t` goes whole with it, so what of it lies before `t` is laid again
      g.linearRampToValueAtTime(from, t);
      for (const [when, loud] of way) g.linearRampToValueAtTime(loud, when);
    };
    /** From `t` on down through `way`, each a share of how loud it is there: what is silent stays so. */
    const sink = (t, way) => { const from = value(t); go(t, way.map(([when, share]) => [when, share * from])); };
    return { node, value, go, sink };
  }

  let origin = null, bar = 0;    // the clock time of bar 0, and a bar's seconds
  let planned = -1;              // the last bar laid out
  let wanted = null, near = false;
  let last = null;               // the last pack asked for: what comes back after a fight
  let now = null;                // the piece playing
  const leaving = [];            // pieces falling, until they are out
  const kept = new Map();        // by pack: its sounds that come again and again, by their packed bytes
  const timeOf = (b) => origin + b * bar;

  /** Piece `n` of layer `name` of `pack`, unpacked or on its way to be. */
  function soundOf(pack, name, n) {
    const { pieces, rate } = pack.layers[name], bytes = pieces[n], known = kept.get(pack)?.get(bytes);
    if (known) return known;
    const sound = { buffer: null, failed: false };
    unpack(bytes, rate).then((b) => { sound.buffer = b; }, () => { sound.failed = true; });
    if (LOOPS.includes(name) || (name === 'bed' && n === 0)) { // a bed's start too: a piece begins with it
      if (!kept.has(pack)) kept.set(pack, new Map());
      kept.get(pack).set(bytes, sound);
    }
    return sound;
  }
  /** Only the sounds of what plays, what falls and what comes next are kept. */
  function letGo() {
    for (const pack of kept.keys()) if (pack !== last && pack !== now?.pack && !leaving.some(({ piece }) => piece.pack === pack)) kept.delete(pack);
  }
  const create = (pack) => {
    const all = lane(out);
    return { pack, all, tick: lane(all.node, 0), air: lane(all.node, 0), takes: [], runs: 0, bed: null, bedNext: 0, swell: null, after: false, phrase: null, began: null };
  };
  /** Layer `name` of `piece` from bar `b`, `at` loud. */
  function take(piece, name, b, at = 1) {
    const layer = piece.pack.layers[name], to = lane(piece[name]?.node ?? piece.all.node, at);
    const one = { name, layer, start: b, out: b + layer.bars, to, next: 0, sound: null, sources: new Set() };
    piece.takes.push(one);
    return one;
  }
  /** `one` falls from bar `b`; what of it would start after the fall is not unpacked. */
  const fall = (one, b) => {
    one.to.go(timeOf(b), [[timeOf(b + FALL), 0]]);
    one.out = b + FALL;
  };
  const beats = (way, b) => way.map(([beat, loud]) => [timeOf(b) + beat * bar / 4, loud]);

  function begin(piece, b) {
    Object.assign(piece, { began: b, runs: b, bedNext: b });
    piece.tick.go(timeOf(b), beats(RISE, b));
    piece.air.go(timeOf(b), [[timeOf(b + 1), 1]]);
  }
  /** What starts in bar `b` of `piece`. */
  function lay(piece, b) {
    if (b >= piece.runs) {
      for (const name of loopsOf(piece.pack)) take(piece, name, b);
      piece.runs = b + piece.pack.layers.air.every;
    }
    const { swell } = piece;
    if (swell !== null && b >= swell.start) {
      if (!near && b < swell.start + hornOf(piece.pack)) { // left early
        fall(swell, b);
        for (const x of piece.takes) if (x.name === 'horn') [x.start, x.out] = [b, b + x.layer.bars];
        piece.tick.go(timeOf(b), [[timeOf(b + 3), 1]]);
        piece.bedNext = b + FALL;
        piece.swell = null;
      } else if (b >= piece.bedNext) piece.swell = null;
    } else if (swell === null && near && b > piece.began) {
      const age = b - piece.bed, young = age < YOUNG && !piece.after;
      if (piece.bed !== null && (age >= WAITS || young)) {
        const s = young ? b + FALL : b;
        if (age !== WAITS) { // its opening is nearly still: the bed's last bars come under it, and what plays falls into them
          for (const x of piece.takes) if (x.name === 'bed' || (young && ['first', 'second'].includes(x.name))) fall(x, b);
          const end = take(piece, 'bed', s - WAITS, 0);
          end.next = Math.floor((b - end.start) / piece.pack.piece);
          end.to.go(timeOf(b), [[timeOf(b + FALL), 1]]);
        }
        piece.swell = take(piece, 'swell', s);
        take(piece, 'horn', s + hornOf(piece.pack));
        piece.tick.go(timeOf(s), beats(SINK, s));
        piece.bedNext = s + (piece.pack.layers.swell.bed ?? BED);
        piece.after = true;
        piece.bed = null;
        return;
      }
    }
    if (piece.swell === null && b >= piece.bedNext) {
      if (piece.bed !== null) piece.after = false; // a whole bed since the last swell
      piece.bed = b;
      piece.bedNext = b + piece.pack.layers.bed.every;
      take(piece, 'bed', b);
      piece.phrase = rng.pick(['first', 'second', null].filter((x) => x !== piece.phrase));
      if (piece.phrase) take(piece, piece.phrase, b + piece.pack.layers[piece.phrase].from);
    }
  }
  /** The pieces of sound that are due are unpacked, and started as they come. */
  function feed(piece, clock) {
    const { spare, piece: long } = piece.pack;
    for (const one of piece.takes) {
      for (;;) {
        const b = one.start + one.next * long;
        if (one.next >= one.layer.pieces.length || b >= one.out || clock < timeOf(b - AHEAD)) break;
        one.sound ??= soundOf(piece.pack, one.name, one.next);
        if (one.sound.buffer === null && !one.sound.failed) break;
        const last = one.next === one.layer.pieces.length - 1, end = timeOf(last ? one.start + one.layer.bars : b + long);
        // late: the rest of it, from the next bar
        const from = clock + SOON < timeOf(b) - spare ? timeOf(b) : timeOf(Math.max(b, Math.ceil((clock + SOON - origin) / bar)));
        if (one.sound.buffer && from < end) {
          const source = ctx.createBufferSource(), edge = lane(one.to.node, 0), lead = from > timeOf(b) ? 0 : SEAM / 2;
          source.buffer = one.sound.buffer;
          source.connect(edge.node);
          edge.go(from - lead, [[from - lead + (lead ? SEAM : 0.3), 1], [end - SEAM / 2, 1], [end + SEAM / 2, 0]]);
          source.start(from - lead, from - lead - timeOf(b) + spare);
          source.onended = () => {
            edge.node.disconnect();
            one.sources.delete(source);
          };
          one.sources.add(source);
        }
        one.sound = null;
        one.next++;
      }
    }
    piece.takes = piece.takes.filter((x) => {
      const over = clock > timeOf(x.out) + 1;
      if (over) x.to.node.disconnect();
      return !over;
    });
  }
  function leave(piece, t, way) {
    piece.all.sink(t, way);
    leaving.push({ piece, end: way.at(-1)[0] });
  }
  /** `piece` is called away at `t`. A swell sounding, and its horn, go out over two bars of `theirs` s, if there is such; all else within a bar, its beat first. */
  function callAway(piece, t, theirs) {
    const soon = [[t + 0.4 * bar, QUIET], [t + bar, 0]];
    if (!theirs || piece.swell === null || timeOf(piece.swell.start) > t) return leave(piece, t, soon);
    const slow = ENDS.map(([bars, loud]) => [t + bars * theirs, loud]);
    for (const x of piece.takes) {
      if (timeOf(x.start) > t) { // not begun, though it may be on its way to: it stays away
        x.to.go(t, [[t + SEAM, 0]]);
        x.out = x.start;
      } else if (x.name === 'swell' || x.name === 'horn') x.to.sink(t, slow);
      else if (!LOOPS.includes(x.name)) x.to.sink(t, soon);
    }
    piece.tick.sink(t, soon);
    piece.air.sink(t, slow);
    leaving.push({ piece, end: slow.at(-1)[0] });
  }
  /** What `pack` starts with. */
  const firstOf = (pack) => [...loopsOf(pack), 'bed'].map((name) => soundOf(pack, name, 0));

  return {
    /** What to play: a pack (pack.js readPack), from the next bar once its first sounds are unpacked, what plays till then falling under it. */
    play(pack) {
      wanted = pack;
      if (pack === last) return;
      last = pack;
      letGo();
    },
    /** Whether something great is near: the swell comes, when it may. */
    near(on) { near = on; },
    /** Whether what is to play cannot: one of its first sounds would not be unpacked. */
    broken: () => Boolean(wanted && wanted !== now?.pack && firstOf(wanted).some((s) => s.failed)),
    /** What plays is called away at `clock`, for a fight whose bar is `theirs` s, or, without, for an ending or for nothing. The seconds till all of it is out. */
    leave(clock, theirs = 0) {
      wanted = null;
      if (now) callAway(now, clock, theirs);
      now = null;
      return Math.max(0, ...leaving.map(({ end }) => end - clock));
    },
    /** Lays out and starts all that is due; asked every few ms, `clock` the context's time. */
    run(clock) {
      if (origin !== null && !now && !leaving.length && !wanted) return;
      const coming = wanted && wanted !== now?.pack && firstOf(wanted).every((s) => s.buffer);
      if (coming && origin === null) {
        bar = wanted.bar;
        origin = clock + SOON;
      }
      if (origin === null) return;
      const due = Math.floor((clock + SOON - origin) / bar) + 1;
      if (due > planned + 2) planned = due - 1; // it slept, or nothing was played
      for (; planned < due; planned++) {
        const b = planned + 1;
        if (coming && now?.pack !== wanted) {
          if (now) leave(now, timeOf(b), [[timeOf(b + FALL), 0]]);
          now = create(wanted);
          begin(now, b);
        }
        if (now) lay(now, b);
      }
      if (now) feed(now, clock);
      for (let i = leaving.length - 1; i >= 0; i--) {
        const { piece, end } = leaving[i];
        if (clock <= end) feed(piece, clock);
        else {
          for (const one of piece.takes) for (const s of one.sources) s.stop();
          piece.all.node.disconnect();
          leaving.splice(i, 1);
          letGo();
        }
      }
    },
    /** The packs heard: of the piece playing, and of those still falling. */
    heard: () => [now, ...leaving.map(({ piece }) => piece)].filter(Boolean).map(({ pack }) => pack),
    /** What is laid out, for the tests and the tools: `[layer, bar it starts in]` of the piece playing. */
    laid: () => now?.takes.map((x) => [x.name, x.start]) ?? [],
    /** The packs with sounds kept unpacked, for the tests and the tools. */
    held: () => [...kept.keys()],
  };
}
