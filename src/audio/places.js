// The player of the places round the fights (the music design, §6): star map, hyperspace, run over and run won, each a pack (pack.js) of loops and of leads that are played once, on the clock of
// bars all recorded music shares (recorded.js). What comes, comes on a bar; only the run's end does not wait for one: its high D is there at the blow. What goes, falls.
import { unpackSound } from './pack.js';
import { LET_GO, SEAM, createRecorded } from './recorded.js';

const NOTICE = 0.25;  // s from now to the earliest bar: a lead draws breath 0.1 before its own, and is unpacked before that
const STRUCK = 0.035; // s the D comes in over at the blow,
const ALONE = 1.25;   // and bars after it at the least that the piano begins
const SUNK = [[0.5, 0.6], [1, 0.25], [1.5, 0]]; // s, and what is left of a place under the blow
const GONE = [[0.5, 0.5], [1, 0.25], [1.5, 0.125], [2, 0.063], [2.5, 0.032], [3, 0.016], [3.5, 0]]; // and of the run over as you leave it: 6 dB each half second
const CLEAR = LET_GO + 0.2; // s after a layer is out that its sounds are gone, a tick of the music's timer late

/** The player on `ctx`, out to `out`, on the clock `bars`. `unpack(bytes, rate)` gives a promise of a piece's sound. */
export function createPlaces(ctx, out, bars, unpack = unpackSound) {
  const { soundOf, take, feed, forgo, held, count } = createRecorded(ctx, bars, unpack, (name) => name === 'note', true);
  const all = []; // what is laid: `{ pack, name, takes }`, one take each
  let now = null, begins = 0, since = 0, lands = 0; // the place playing, the bar its first sound is for, the bar its own music begins on, and the bar the last lead out of it leads to
  const timeOf = (b) => bars.timeOf(b);

  /** Layer `name` of `pack` from bar `b`, over `rise` bars, if any. */
  function lay(pack, name, b, rise = 0) {
    const one = take(pack, name, b, out, rise ? 0 : 1, Boolean(pack.layers[name].loop));
    if (rise) one.to.go(timeOf(b), [[timeOf(b + rise), 1]]);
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
  const over = (n) => [[n * bars.bar, 0]];

  const ENTER = {
    map(pack, b) {
      sink(timeOf(b), over(2));
      lay(pack, 'map', b, 1);
      since = b;
    },
    jump(pack, b) {
      sink(timeOf(b), over(2));
      lay(pack, 'gather', b);
      since = b + pack.before.gather;
      lay(pack, 'run', since);
    },
    won(pack, b) {
      sink(timeOf(b), over(1));
      lay(pack, 'whole', b);
      since = b;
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
    /** What the place is, as often as wanted: its name and its pack; or null. Then what plays goes: hyperspace by its lead `how`, 'go' into calm flight or 'up' into what strikes on the bar it leads to, or, without one, under what comes. */
    tell(place, pack, clock, how = null) {
      if (place === now) return;
      if (place !== null && bars.origin === null) bars.start(clock + NOTICE, pack.bar);
      const b = Math.ceil(bars.at(clock + NOTICE)), was = now;
      now = place;
      if (place !== null) {
        [begins, lands] = [b, 0];
        return ENTER[place](pack, b, clock);
      }
      if (was === 'over') return sink(clock + SEAM, GONE);
      const own = all.findLast(({ name }) => name === 'run')?.pack;
      if (was !== 'jump' || !how) return sink(timeOf(b), over(1));
      sink(timeOf(b), over(0.5));
      lay(own, how, b);
      lands = b + own.before[how];
    },
    /** The place playing, by name. */
    now: () => now,
    /** The bar the last place to come began on. */
    begins: () => begins,
    /** Whether the theme of a won run has been played. */
    done: (clock) => now === 'won' && bars.at(clock + NOTICE) >= since + all.at(-1).pack.before.whole - 1,
    /** The bar the last lead out of hyperspace leads to. */
    lands: () => lands,
    /** The seconds from `clock` till all of it is silent and let go of, once the run over is left: what goes round still goes then. */
    left: (clock) => all.reduce((most, { takes: [one] }) => Math.max(most, (one.out === Infinity ? GONE.at(-1)[0] : timeOf(one.out) - clock) + CLEAR), 0),
    /** Starts all that is due; asked every few ms, `clock` the context's time. */
    run(clock) {
      if (bars.origin === null) return;
      for (const { pack, takes } of all) feed(takes, pack, clock);
      for (let i = all.length - 1; i >= 0; i--) if (!all[i].takes.length) all.splice(i, 1);
    },
    /** For the tests and the tools: `[layer, bar it starts in, bar it is out]` of what is laid, and the packs and the number of sounds kept. */
    laid: () => all.map(({ name, takes: [one] }) => [name, one.start, one.out]),
    held, count,
  };
}
