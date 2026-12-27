// What the graft can do, the Starwake's second relic (the story design, Part 4): what is kept of a move made is storyrelics.js's.
import { isOrdinary } from './run.js';

/** Whether card `c` is a plain sector, which a twist may be moved between: an ordinary one, and no planet. */
const plain = (c) => !c.planet && isOrdinary(c);
/** The moves the graft offers `run` among `cards`: a twist from one plain sector to another that has none, `{ from, to, twist }`, the first two places in `cards`; none without it, or once it is spent. */
export function graftMoves(run, cards) {
  if (run.voyage?.relic !== 'graft' || run.voyage.grafted !== undefined) return [];
  return cards.flatMap((a, from) => (!a.twist || !plain(a) ? [] : cards.flatMap((b, to) => (b.twist || !plain(b) ? [] : [{ from, to, twist: a.twist }]))));
}
