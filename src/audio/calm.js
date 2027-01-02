// The player of the calm pieces: recorded layers (pack.js) laid on one clock of bars, which starts with the first of them and runs on. A piece
// plays nearly as the flight did that it was cut from: it opens in mid bed, a bar before one of the tune's quiet phrases; the air runs on, and so does the tick (if it is not in the bed),
// which comes in later; a bed comes every so many bars with a phrase or, one in three at most, none; and near something great the swell comes once in a piece, however long it is near, whole, with the far horn after it. It opens over a
// bed's last bars, and the bed is then shut while it sounds, for its low notes clash with the swell's. Nothing is ever stopped while it is heard: what leaves falls, and what comes, comes on a bar.
import { unpackSound } from './pack.js';
import { SEAM, SOON, createBars, createRecorded } from './recorded.js';

const WAITS = 11, YOUNG = 7; // bars into a bed: a swell starts over its end; before YOUNG it need not wait for that, the bed falls into its own end
const QUIET = 0.25;     // how loud what is called away is after half a bar (12 dB down), out after one
const ENDS = [[1, 0.7], [2, 0]]; // and a swell called away for a fight, by bars of the fight's: it ends its phrase
const FALL = 2;         // bars anything leaving falls over
const BED = 18;         // bars from a swell's start to the next bed, if the pack does not say
const TICK = 0.5;       // how loud the tick is played, 6 dB under the flight's
const LASTS = 46;       // bars after which a piece has lasted: about two minutes at the end of its bed
const RISE = [[12, 0], [20, 0.37], [36, 1]];                    // the tick's loudness by beats, as a share of that: as a piece opens,
const SINK = [[2, 0.44], [10, 0.37], [22, 0], [62, 0], [74, 0.87], [86, 1]]; // and from a swell's start
const LOOPS = ['air', 'tick'];
const loopsOf = (pack) => LOOPS.filter((name) => pack.layers[name]);
const hornOf = ({ layers: { swell, horn } }) => horn.from - swell.from; // bars from a swell's start to the horn

/** The player on `ctx`, out to `out`. `rng` (core/rng.js) chooses the phrases; `unpack(bytes, rate)` gives a promise of a piece's sound; `bars`, the clock it shares
 *  with the fight's music (recorded.js). */
export function createCalm(ctx, out, rng, unpack = unpackSound, bars = createBars()) {
  // kept: the sounds that come again and again, and what a piece to come opens with, till it has; a bed after that is unpacked as it is due
  const { lane, soundOf, take: takeOf, feed, letGo: drop, held, count } = createRecorded(ctx, bars, unpack, (name, pack) => LOOPS.includes(name) || (name === 'bed' && pack !== now?.pack));
  const timeOf = (b) => bars.timeOf(b);
  let planned = -1;              // the last bar laid out
  let wanted = null, near = false, bedFrom = 0; // the pack to play; whether something great is near; and the bar before which its bed does not come
  let now = null;                // the piece playing
  let follows = false;           // whether what is to play waits for the end of a bed
  let opens = rng.pick(['first', 'second']); // the phrase the next piece opens with
  const leaving = [];            // pieces falling, until they are out

  /** Only the sounds of what comes next are kept, and of what plays and what falls those that run on in it. */
  const letGo = () => {
    const comes = (pack) => pack === wanted && pack !== now?.pack;
    drop((pack) => pack === wanted || pack === now?.pack || leaving.some(({ piece }) => piece.pack === pack), (bytes, pack) => comes(pack) || loopsOf(pack).some((name) => pack.layers[name].pieces.includes(bytes)));
  };
  const create = (pack) => {
    const all = lane(out);
    return { pack, all, tick: lane(all.node, 0), air: lane(all.node, 0), takes: [], runs: 0, bed: null, bedNext: 0, swell: null, after: false, had: false, phrase: null, full: 0, enters: 0, began: null }; // `full`: beds with a phrase since one without; `enters`: the bar of its first bed it opens in
  };
  /** Layer `name` of `piece` from bar `b`, `at` loud. */
  function take(piece, name, b, at = 1) {
    const one = takeOf(piece.pack, name, b, piece[name]?.node ?? piece.all.node, at);
    piece.takes.push(one);
    return one;
  }
  /** `one` falls from bar `b`; what of it would start after the fall is not unpacked. */
  const fall = (one, b) => {
    one.to.go(timeOf(b), [[timeOf(b + FALL), 0]]);
    one.out = b + FALL;
  };
  const beats = (way, b) => way.map(([beat, loud]) => [timeOf(b) + beat * bars.bar / 4, loud * TICK]);
  /** The bar of its bed that `pack` opens in. */
  const entryOf = (pack) => pack.layers[opens].from - 1;

  function begin(piece, b) {
    Object.assign(piece, { began: b, runs: b, bedNext: Math.max(b, bedFrom), enters: entryOf(piece.pack), phrase: opens });
    opens = rng.pick(['first', 'second']);
    piece.tick.go(timeOf(piece.bedNext), beats(RISE, piece.bedNext));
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
        piece.tick.go(timeOf(b), [[timeOf(b + 3), TICK]]);
        piece.bedNext = b + FALL;
        piece.swell = null;
      } else if (b >= piece.bedNext) piece.swell = null;
    } else if (swell === null && near && !piece.had && b > piece.began) {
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
        piece.after = piece.had = true;
        piece.bed = null;
        return;
      }
    }
    const waits = near && !piece.had && piece.bed !== null && b - piece.bed < WAITS; // for the swell, which comes over the end of this bed
    if (piece.swell === null && b >= piece.bedNext && !waits) {
      if (piece.bed !== null) piece.after = false; // a whole bed since the last swell
      const { enters, pack } = piece, opening = enters > 0;
      piece.bed = b - enters;
      piece.bedNext = piece.bed + pack.layers.bed.every;
      const bed = take(piece, 'bed', piece.bed, opening ? 0 : 1);
      if (opening) {
        [bed.next, bed.from] = [Math.floor(enters / pack.piece), timeOf(b)];
        bed.to.go(timeOf(b), [[timeOf(b + 1), 1]]);
        piece.enters = 0;
      } else piece.phrase = rng.pick(['first', 'second', ...(piece.full < 2 ? [] : [null])].filter((x) => x !== piece.phrase));
      piece.full = piece.phrase ? piece.full + 1 : 0;
      if (piece.phrase) take(piece, piece.phrase, piece.bed + pack.layers[piece.phrase].from);
    }
  }
  function leave(piece, t, way) {
    piece.all.sink(t, way);
    outAt(piece, way.at(-1)[0]);
  }
  /** `piece` is out at `end`: what of it would start after that is not unpacked. */
  function outAt(piece, end) {
    for (const x of piece.takes) x.out = Math.min(x.out, bars.at(end));
    leaving.push({ piece, end });
  }
  /** `piece` is called away at `t`. A swell sounding, and its horn, go out over two bars of `theirs` s, if there is such; all else within a bar, its beat first. */
  function callAway(piece, t, theirs) {
    const soon = [[t + 0.5 * bars.bar, QUIET], [t + bars.bar, 0]];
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
    outAt(piece, slow.at(-1)[0]);
  }
  /** Whether what is to play has played for about two minutes. */
  const lasted = () => now !== null && now.pack === wanted && planned - now.began >= LASTS;
  /** What `pack` starts with. */
  const firstOf = (pack) => [...loopsOf(pack).map((name) => soundOf(pack, name, 0)), soundOf(pack, 'bed', Math.floor(entryOf(pack) / pack.piece))];

  return {
    /** What to play: a pack (pack.js readPack), from the next bar once its first sounds are unpacked, what plays till then falling under it. Its bed waits for bar `bed`, by where a lead into it lands; what has `lasted` plays to the end of its bed or swell first. */
    play(pack, bed = 0) {
      if (pack === wanted) return;
      [wanted, bedFrom, follows] = [pack, bed, lasted()];
      letGo();
    },
    /** Whether what `pack` starts with is unpacked, or cannot be; it is kept till something is played. */
    ready(pack) { return pack === now?.pack || firstOf(pack).every((s) => s.buffer || s.failed); },
    /** What plays goes from bar `b` over two, under what comes on it. */
    sink(b) {
      if (!wanted) return;
      wanted = null;
      if (now) leave(now, timeOf(b), [[timeOf(b + FALL), 0]]);
      now = null;
      letGo();
    },
    /** Whether nothing is to play, or what plays has lasted: another may have its turn. */
    over: () => wanted === null || lasted(),
    /** Whether something great is near: the swell comes, when it may, and once in each piece while it stays. */
    near(on) {
      near = on;
      if (!on && now) now.had = false;
    },
    /** Whether `pack` is to play and cannot: one of its first sounds would not be unpacked. */
    broken: (pack) => Boolean(wanted && wanted === pack && wanted !== now?.pack && firstOf(wanted).some((s) => s.failed)),
    /** What plays is called away at `clock`, for a fight whose bar is `theirs` s, or, without, for an ending or for nothing. The seconds till all of it is out. */
    leave(clock, theirs = 0) {
      if (wanted) {
        wanted = null;
        if (now) callAway(now, clock, theirs);
        now = null;
        letGo();
      }
      return Math.max(0, ...leaving.map(({ end }) => end - clock));
    },
    /** Lays out and starts all that is due; asked every few ms, `clock` the context's time. */
    run(clock) {
      if (bars.origin !== null && !now && !leaving.length && !wanted) {
        planned = -Infinity; // the bars that go by now are nobody's
        return;
      }
      const coming = wanted && wanted !== now?.pack && firstOf(wanted).every((s) => s.buffer);
      if (coming && bars.origin === null) bars.start(clock + SOON, wanted.bar);
      if (bars.origin === null) return;
      const due = Math.floor(bars.at(clock + SOON)) + 1;
      if (due > planned + 2) planned = due - 1; // it slept, or nothing was played
      if (coming && !now && clock + SOON + wanted.spare < timeOf(due)) planned = Math.min(planned, due - 1); // ready within a bar that went by with nothing: the next one is in time
      const before = now;
      for (; planned < due; planned++) {
        const b = planned + 1;
        if (coming && now?.pack !== wanted && !(follows && now && b < now.bedNext)) {
          const after = now?.after ?? false;
          if (now) leave(now, timeOf(b), [[timeOf(b + FALL), 0]]);
          now = Object.assign(create(wanted), { after }); // a swell just heard is not at once another's
          begin(now, b);
        }
        if (now) lay(now, b);
      }
      if (now) feed(now.takes, now.pack, clock);
      if (now !== before) letGo(); // it has opened
      for (let i = leaving.length - 1; i >= 0; i--) {
        const { piece, end } = leaving[i];
        if (clock <= end) feed(piece.takes, piece.pack, clock);
        else {
          for (const one of piece.takes) for (const s of one.sources.keys()) s.stop();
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
    /** The packs with sounds kept unpacked, for the tests and the tools, and how many of one. */
    held, count,
  };
}
