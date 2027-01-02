// The player of the places round the fights (the music design, §6): the title, the hangar, hyperspace, where the star map hangs, run over and run won, each a pack (pack.js) of loops and of leads that are played once, on the clock of
// bars all recorded music shares (recorded.js). What comes, comes on a bar, its lead on a beat if a bar of it is left; only the run's end does not wait for one: its high D is there at the blow. What goes, falls.
import { unpackSound } from './pack.js';
import { LET_GO, SEAM, createRecorded } from './recorded.js';

const NOTICE = 0.25;  // s from now to the earliest bar: a lead draws breath 0.1 before its own, and is unpacked before that
const STRUCK = 0.035; // s the D comes in over at the blow,
const ALONE = 1.25;   // and bars after it at the least that the piano begins
const SUNK = [[0.5, 0.6], [1, 0.25], [1.5, 0]]; // s, and what is left of a place under the blow
const GONE = [[0.5, 0.5], [1, 0.25], [1.5, 0.125], [2, 0.063], [2.5, 0.032], [3, 0.016], [3.5, 0]]; // and of the title, the hangar and the run over as you leave them: 6 dB each half second
const TURN = 8;       // bars that hyperspace's tune plays, and its bed after it, by turns, each there as the other begins to fall, over a bar: both loops are as long
const LOUD = { gather: 0.8, run: 0.56, map: 2.2, go: 0.7, up: 0.7 }; // how loud hyperspace's layers play, as people read there: its tune no more than 2 dB over the calm flight before it (tests/places.test.js), its bed near it
const LEADS = { title: 1, over: 0.8 }; // how loud the lead of each into the hangar plays: the piano's between its tune and the hangar, which is 3 dB softer
const RISE = 2;       // bars the hangar's slow pulse comes in over
const CLEAR = LET_GO + 0.2; // s after a layer is out that its sounds are gone, a tick of the music's timer late

/** The player on `ctx`, out to `out`, on the clock `bars`. `unpack(bytes, rate)` gives a promise of a piece's sound. */
export function createPlaces(ctx, out, bars, unpack = unpackSound) {
  const { soundOf, take, feed, forgo, held, count } = createRecorded(ctx, bars, unpack, (name) => name === 'note', true);
  const all = []; // what is laid: `{ pack, name, takes }`, one take each
  let now = null, begins = 0, since = 0, lands = 0, lead = null, turned = 0, ends = Infinity; // the bar of a place that is played once whose last it is; the place playing, the bar its first sound is for, the bar its own music begins on; the bar the last lead out of hyperspace leads to, and its name; and the turns of its tune and bed laid out
  const timeOf = (b) => bars.timeOf(b);

  /** Layer `name` of `pack` from bar `b`, `at` loud. */
  function lay(pack, name, b, at = 1) {
    const one = take(pack, name, b, out, at, Boolean(pack.layers[name].loop));
    all.push({ pack, name, takes: [one] });
    return one;
  }
  /** All that is laid, but for `but`, goes from `t` by `way`: s, and what is left. */
  function sink(t, way, but = []) {
    for (const { name, takes } of all) {
      const end = bars.at(t + way.at(-1)[0]);
      if (but.includes(name) || takes[0].out <= end) continue;
      takes[0].to.sink(t, way.map(([s, left]) => [t + s, left]));
      takes[0].out = end;
      forgo(takes);
    }
  }
  /** Lead `name` of `pack`, from the next beat if a bar of it or more is left from there, else whole from the next bar. The bar it starts on, or the part of one, and the bar it leads to. */
  function run(pack, name, clock) {
    const beat = Math.ceil(bars.at(clock + NOTICE) * 4) / 4, cut = beat % 1, b = pack.before[name] - cut >= 1 ? beat : Math.ceil(beat), start = Math.floor(b), one = lay(pack, name, start, LOUD[name]);
    if (b > start) one.from = timeOf(b);
    return [b, start + pack.before[name]];
  }
  /** Hyperspace's tune and its bed take turns, in step as if both went round all the while: each comes in the last bar of its loop, and goes with the first of the next. */
  function takeTurns(clock) {
    while (now === 'jump' && bars.at(clock) > since + (turned + 1) * TURN - 2) {
      const b = since + ++turned * TURN, [comes, goes] = turned % 2 ? ['map', 'run'] : ['run', 'map'], { pack, takes: [old] } = all.findLast(({ name }) => name === goes);
      old.to.go(timeOf(b), [[timeOf(b + 1), 0]]);
      old.out = b + 1;
      const one = lay(pack, comes, b - TURN, 0);
      [one.next, one.from] = [Math.floor((TURN - 1) / pack.piece), timeOf(b - 1)];
      one.to.go(one.from, [[timeOf(b), LOUD[comes]]]);
    }
  }
  const over = (n) => [[n * bars.bar, 0]];

  const ENTER = {
    title(pack, b) {
      sink(timeOf(b), over(1));
      lay(pack, 'intro', b);
      since = b + pack.before.intro;
      lay(pack, 'loop', since);
      ends = since + pack.layers.loop.bars;
    },
    /** Out of the title, or a run that is over, by the lead of each; out of a run that was left, under what sinks. */
    hangar(pack, b, clock, was) {
      since = b;
      if (LEADS[was]) {
        const old = all.at(-1).pack;
        sink(timeOf(b), [[bars.bar / 2, 0.35], [bars.bar, 0]]); // its lead is there: together they are no louder than either
        lay(old, 'out', b, LEADS[was]);
        since += old.before.out;
      } else sink(clock + SEAM, SUNK);
      lay(pack, 'music', since);
      lay(pack, 'machine', since, 0).to.go(timeOf(since), [[timeOf(since + RISE), 1]]);
    },
    jump(pack, _, clock) {
      [begins, since] = run(pack, 'gather', clock);
      sink(timeOf(begins), over(2), ['gather']);
      lay(pack, 'run', since, LOUD.run);
      turned = 0;
    },
    won(pack, b) {
      sink(timeOf(b), over(1));
      lay(pack, 'whole', b);
      ends = b + pack.before.whole;
    },
    over(pack, b, clock) {
      const t = clock + 2 * SEAM, at = bars.at(t), start = Math.floor(at);
      sink(t, SUNK);
      const note = lay(pack, 'note', start);
      note.from = t;
      note.to.go(t, [[t + STRUCK, 1]]);
      since = Math.ceil(at + ALONE);
      lay(pack, 'alone', since);
      note.to.go(timeOf(since + 1), over(2.5).map(([s, left]) => [timeOf(since + 1) + s, left]));
      note.out = since + 3.5;
    },
  };
  return {
    /** The run over's pack, whose D is kept unpacked from now on. */
    ready(pack) { if (pack) soundOf(pack, 'note', 0); },
    /** What the place is, as often as wanted: its name and its pack; or null. Then what plays goes: by its lead `how`, hyperspace's 'go' into calm flight or 'up' into what strikes on the bar it leads to, or, without one, under what comes. */
    tell(place, pack, clock, how = null) {
      if (place === now) return;
      if (place !== null && bars.origin === null) bars.start(clock + NOTICE, pack.bar);
      const b = Math.ceil(bars.at(clock + NOTICE)), was = now;
      now = place;
      ends = Infinity;
      if (place !== null) {
        [begins, lands, lead] = [b, 0, null];
        return ENTER[place](pack, b, clock, was);
      }
      if (!how) return sink(clock + SEAM, was === 'jump' || was === 'won' ? over(1) : GONE); // what comes is there; out of the title, the hangar and a run that is over there is silence first
      const [from, to] = run(all.at(-1).pack, how, clock);
      sink(timeOf(from), over(0.5), [how]);
      [lands, lead] = [to, how];
    },
    /** Whether all else waits for the run up to what strikes. */
    strikes: (clock) => now === null && lead === 'up' && timeOf(lands) > clock,
    /** Whether the lead into calm flight is still heard: you have only just arrived. */
    arriving: () => now === null && all.some(({ name }) => name === 'go'),
    /** That lead goes, under a fight. */
    yield(clock) {
      if (lead !== 'go') return;
      sink(clock + SEAM, over(1));
      lead = null;
    },
    /** The place playing, by name. */
    now: () => now,
    /** The bar the last place to come began on. */
    begins: () => begins,
    /** Whether a place that is played once is in its last bar: a won run's theme, or the title's piece. */
    done: (clock) => bars.at(clock + NOTICE) > ends - 1,
    /** The bar the last lead out of hyperspace leads to. */
    lands: () => lands,
    /** The seconds from `clock` till all of it is silent and let go of, once the run over is left: what goes round still goes then. */
    left: (clock) => all.reduce((most, { takes: [one] }) => Math.max(most, (one.out === Infinity ? GONE.at(-1)[0] : timeOf(one.out) - clock) + CLEAR), 0),
    /** Starts all that is due; asked every few ms, `clock` the context's time. */
    run(clock) {
      if (bars.origin === null) return;
      takeTurns(clock);
      for (const { pack, takes } of all) feed(takes, pack, clock);
      for (let i = all.length - 1; i >= 0; i--) if (!all[i].takes.length) all.splice(i, 1);
    },
    /** For the tests and the tools: `[layer, bar it starts in, bar it is out]` of what is laid, and the packs and the number of sounds kept. */
    laid: () => all.map(({ name, takes: [one] }) => [name, one.start, one.out]),
    held, count,
  };
}
