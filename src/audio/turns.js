// The pieces of recorded music, and whose turn it is: the calm ones, the bag they are drawn from (the music design, §5), and the ordinary fights', drawn from another.

/** The calm pieces: each one's pack in `music/`, and how many of the bag's cards are its. */
export const CALM = Object.freeze([
  { name: 'bloom-calm', file: 'bloom-calm.4d0f4a59.pack', cards: 2 },
  { name: 'synth-calm', file: 'synth-calm.a643ee4b.pack', cards: 1 },
  { name: 'piano-calm', file: 'piano-calm.e02cb734.pack', cards: 1 },
  { name: 'title-calm', file: 'title-calm.5b74a01d.pack', cards: 1 },
]);

/** The ordinary fights' styles. */
export const FIGHTS = Object.freeze([
  { name: 'orchestra-fight', file: 'orchestra-fight.dc4cd5cc.pack', cards: 1 },
  { name: 'chase-fight', file: 'chase-fight.772107b7.pack', cards: 1 },
  { name: 'synth-fight', file: 'synth-fight.d62ef47a.pack', cards: 1 },
]);
/** Enemies back within so many bars of the last are the same fight, in its style. */
const SAME = 8;
/** How loud each kind is played: 2 dB down and 2 up, so that a hot fight, where blasts and warnings take their share of the speaker, is louder than calm flight (tests/fightloud.test.js). */
export const LOUD = Object.freeze({ calm: 0.8, fight: 1.258 });

/** `draw()`, the next of `pieces`: a bag of their cards, shuffled by `rng` (core/rng.js) so that none comes twice running, while there is another. */
export function createTurns(pieces, rng) {
  const cards = pieces.flatMap((p) => Array(p.cards).fill(p));
  let bag = [], last = null;
  const twice = (order) => pieces.length > 1 && order.some((p, i) => p === (i ? order[i - 1] : last));
  return () => {
    if (!bag.length) do bag = cards.map((p) => [rng.next(), p]).sort(([a], [b]) => a - b).map(([, p]) => p); while (twice(bag));
    return (last = bag.shift());
  };
}

/**
 * The ordinary fights' turns, for as long as the page is open: one has its style from its first wave to its end, and the next one's is drawn as it starts, so that its pack (packs.js) is there in
 * time. `fetch()` has the packs sent for, if there is music to be heard.
 */
export function createFightTurns(packs, rng, fetch) {
  const draw = createTurns(FIGHTS, rng);
  let now = null, next = draw(), open = false; // the style of this fight, or of the last; the next one's; whether a fight may still go on in `now`
  const isThere = (piece) => piece !== null && packs.of(piece) !== null;
  /** Draws the next fight's style: not this one's, nor one whose pack will not come, while there is another. */
  function deal() {
    const good = FIGHTS.filter((piece) => piece !== now && !packs.lost(piece));
    do next = draw(); while (good.length && !good.includes(next));
    packs.fight(now, next);
    fetch();
  }
  packs.fight(now, next);
  return {
    now: () => now,
    next: () => next,
    /** A fight starts, `apart` seconds after the last enemies: whether there is a style for it. One that goes on has its own; another has the next card's, or, its pack not being there, that of the last. */
    begin(apart) {
      if (open && isThere(now) && apart < SAME * packs.of(now).bar) return true;
      if (isThere(next)) now = next;
      else if (!isThere(now)) return false;
      open = true;
      if (now === next) deal();
      return true;
    },
    /** Another sector: what comes is another fight, however soon. */
    end() { open = false; },
    /** The next fight's pack will not come: another card, if there is one. */
    mend() { if (packs.lost(next) && FIGHTS.some((piece) => piece !== now && !packs.lost(piece))) deal(); },
  };
}
