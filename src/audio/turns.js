// The pieces of recorded music, and whose turn it is: the calm ones, the bag they are drawn from (the music design, §5), and the fight's.

/** The calm pieces: each one's pack in `music/`, and how many of the bag's cards are its. */
export const CALM = Object.freeze([
  { name: 'bloom-calm', file: 'bloom-calm.4d0f4a59.pack', cards: 2 },
  { name: 'synth-calm', file: 'synth-calm.a643ee4b.pack', cards: 1 },
  { name: 'piano-calm', file: 'piano-calm.e02cb734.pack', cards: 1 },
  { name: 'title-calm', file: 'title-calm.5b74a01d.pack', cards: 1 },
]);

/** The fight's. */
export const FIGHT = Object.freeze({ name: 'orchestra-fight', file: 'orchestra-fight.dc4cd5cc.pack' });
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
