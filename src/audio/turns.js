// The pieces of recorded music, and whose turn it is: the calm ones, the bag they are drawn from (the music design, §5), and the ordinary fights', drawn from another.

/** The calm pieces: each one's pack in `music/`, and how many of the bag's cards are its. */
export const CALM = Object.freeze([
  { name: 'bloom-calm', file: 'bloom-calm.5ea3090c.pack', cards: 1 },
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
/** The places round the fights (places.js); the star map hangs in hyperspace, and the hangar is every screen between runs. */
export const PLACES = Object.freeze({ title: { name: 'title', file: 'title.4c316828.pack' }, hangar: { name: 'hangar', file: 'hangar.5034b39c.pack' }, launch: { name: 'launch', file: 'launch.0e28ac41.pack' }, jump: { name: 'jump', file: 'jump.8ccf366e.pack' }, over: { name: 'over', file: 'over.39bc11ed.pack' }, won: { name: 'won', file: 'won.e8857274.pack' } });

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

/** The calm pieces' turns, for as long as the page is open: each calm has the next card's, and one that lasts goes on in another. Two packs are wanted at a time, `now`'s and the next
 *  card's, which is drawn once what played is out and `now` is heard; while that one is not there, what played comes back. */
export function createCalmTurns(packs, rng) {
  const draw = createTurns(CALM, rng), others = (p) => p !== now && !packs.broken(p);
  let now = draw(), next = draw(), played = false, left = false; // whether `now` has been heard; whether `next` is no new card but what played before it, till that is out and `now` is heard: should `now` not be unpacked, it comes back
  packs.calms(now, next);
  function another() {
    do next = draw(); while (next === now || (packs.broken(next) && CALM.some(others)));
    left = false;
    packs.calms(now, next);
    packs.fetch();
  }
  /** On to the next one, without what was to play. */
  function skip() {
    [now, played] = [next, false];
    another();
  }
  return {
    now: () => now,
    /** As often as wanted, `heard` the packs heard of calm pieces (calm.js), and `over`, whether a calm is over or has lasted: then it is the next one's turn. */
    run(heard, over) {
      const pack = packs.of(now);
      if (pack && heard.includes(pack)) played = true;
      if (left && played && heard.every((p) => p === pack)) another();
      else if (packs.broken(now) && !packs.broken(next)) skip();
      else if (!left && packs.broken(next) && CALM.some(others)) another();
      if (!over || !played || left || !packs.of(next)) return;
      [now, next, played, left] = [next, now, false, true];
      packs.calms(now, next);
    },
    /** `now` could not be unpacked. */
    fail() {
      packs.drop(now);
      skip();
    },
  };
}

/** The ordinary fights' turns, for as long as the page is open: one has its style from its first wave to its end, the next card's, and never the last one's, while another's pack (packs.js) is there. */
export function createFightTurns(packs, rng) {
  const draw = createTurns(FIGHTS, rng);
  let now = null, next = draw(), open = false, apart = 0; // the style of this fight, or of the last; the next card's, never the same; whether a fight may still go on in `now`; the seconds flown since there were an ordinary fight's enemies
  const others = () => FIGHTS.filter((piece) => piece !== next && piece !== now), isThere = (piece) => piece !== null && packs.of(piece) !== null;
  packs.fights([next, ...others()]);
  return {
    now: () => now,
    next: () => next,
    /** `seconds` flown with the sound on, and, `met`, an ordinary fight's enemies there: kept here, as a sound may be turned off and built again meanwhile. */
    fly(seconds) { apart += seconds; },
    met() { apart = 0; },
    /** A fight starts: whether there is a style for it. One that goes on has its own; another the next card's, which waits for its pack while a third style stands in, or the last one's, if nothing else is there. */
    begin() {
      if (open && isThere(now) && apart < SAME * packs.of(now).bar) return true;
      const style = [next, ...others(), now].find(isThere);
      if (!style) return false;
      [now, open] = [style, true];
      if (now === next) next = draw();
      return true;
    },
    /** Another sector: what comes is another fight, however soon. */
    end() { open = false; },
  };
}
