// When the waves of a ground attack set out (the ground war's design, section 3d): each wave is lots that come one after
// another, it ends when so little of it is left or so long after it came, and then there is a breath before the next. It knows
// nothing of ground, ships or models: who calls it says how much of theirs is left and whether there is room, and sends the lots.

/**
 * `list`: the waves in turn, each its lots, `{ count, after }`: how much comes in one, and how long after the wave begins (s; below 0: so long before, in the breath), in that order.
 * A wave begins as its breath is over, or, with no room for its first lot then, as that comes.
 * The rule: the `first` comes after so long; a wave ends with less than `share` of its count left (0: nothing at all), or `lasts` after its first
 * lot came, but never while a lot of it is still to come; then a `breath`, `[least, most]`, drawn from `rng`, and the next begins.
 * `send(lot, w)`: lot `lot` of wave `w` sets out. `told(w)`: the breath before wave `w` begins. `from`: how it stood (`state`), to go on from there.
 */
export function createWaves(list, { first, lasts, breath, share = 0, from = null }, rng, { send, told }) {
  const total = list.reduce((n, lots) => n + lots.reduce((m, { count }) => m + count, 0), 0);
  let { wave, lot, began, clock, out } = from ?? { wave: 0, lot: 0, began: -first, clock: -first, out: 0 }; // the wave that is on or next, its next lot, at what of `clock` its breath began, how long it has been on (below 0: still to go till it begins), how much has set out
  const count = (w) => list[w].reduce((n, l) => n + l.count, 0);
  return {
    /** How it stands, plain: what `from` takes. */
    get state() { return { wave, lot, began, clock, out }; },
    /** How much is still to set out. */
    get left() { return total - out; },
    /** How long till the next lot of the wave that is on or next is due (s, below 0: it waits for room); null with none left of it. */
    get next() { const lots = list[wave]; return lot < (lots?.length ?? 0) ? lots[lot].after - clock : null; },
    /** Whether all have set out. */
    get spent() { return wave >= list.length - 1 && lot >= (list.at(-1)?.length ?? 0); },
    /** Whether it is the breath between two waves: not before the first, nobody having fought yet, nor while a wave that is due waits for room. */
    get breath() { return wave > 0 && clock < 0; },
    /** The wave that is on, or that the breath is before, from 0. */
    get wave() { return wave; },
    /** The wave that is on, all of it out, counts as over: the breath before the next begins with the next step. */
    hurry() { if (lot >= list[wave].length) clock = Math.max(clock, lasts); },
    /** A step of `dt` with `standing` of theirs left, in the air or on the ground; `room(count)`: whether so many more may come now. */
    step(dt, standing, room) {
      clock += dt;
      const lots = list[wave];
      if (lot < lots.length) {
        const due = lots[lot];
        if (clock < due.after || !room(due.count)) return;
        if (lot === 0) clock = Math.max(began, due.after); // (it waited for room: the rest come as long after it all the same)
        lot++;
        out += due.count;
        send(due, wave);
        return;
      }
      if (wave >= list.length - 1 || (clock < lasts && standing >= Math.max(1, share * count(wave)))) return;
      wave++;
      lot = 0;
      began = clock = -rng.range(...breath);
      told(wave);
    },
  };
}
