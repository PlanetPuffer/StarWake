// A message (a hail, your squadron's orders, a recording) waits while a missile's warning sounds: it is said in the warning's
// first pause, or at the latest a moment after it was asked for.

/** s of quiet after a missile's last chirp that make a pause, and the longest a message waits for one. */
export const WAIT = Object.freeze({ pause: 0.3, most: 1.5 });

/** `say(name, recipe, a, b, c, gap)` plays one (audio.js). Times are the audio clock's. */
export function createWaiting(say) {
  const held = new Map(); // by the sound's name, so the newest of two of a kind is the one said
  let quiet = -Infinity; // when the missile's last chirp is over
  const clear = (t) => t - quiet >= WAIT.pause;
  return {
    /** A missile's warning sounds until `till`. */
    warned(till) { quiet = till; },
    /** Whether message `name`, asked for at `t`, has to wait; if so it is kept. */
    keep(t, name, recipe, a, b, c, gap) {
      if (clear(t)) return false;
      const own = (x) => (typeof x === 'object' && x ? { ...x } : x); // a place is filled in afresh by the next sound (hearing.js)
      held.set(name, { since: held.get(name)?.since ?? t, recipe, a: own(a), b: own(b), c: own(c), gap });
      return true;
    },
    /** Every frame: what has waited long enough is said. */
    run(t) {
      if (!held.size) return;
      const pause = clear(t);
      for (const [name, { since, recipe, a, b, c, gap }] of held) {
        if (!pause && t - since < WAIT.most) continue;
        held.delete(name);
        say(name, recipe, a, b, c, gap);
      }
    },
    /** What was still to be said belongs to a sector or a run now over. */
    forget() { held.clear(); },
  };
}
