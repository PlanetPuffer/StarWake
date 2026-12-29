// Where the Starwake stands behind the title, in the window's own pixels: out to the right of the list of keys and under the
// name, so that every word is on dark sky, whatever the window's shape.

const GAP = 24;                  // clear of the words and the window's edge
const LEAST = 150, MOST = 0.32;  // its width in pixels, and the most of the window's that it takes
const LOW = 0.6;                 // how far down the window its middle is

/** Its middle (`x`, `y`) and its width `wide`, in a window `width` by `height` whose list of keys ends at `words`. */
export function titleLayout(width, height, words) {
  const wide = Math.max(LEAST, Math.min(width * MOST, height * 0.6, width - words - 2 * GAP));
  return { x: Math.min(width - GAP - wide / 2, words + GAP + wide / 2 + Math.max(0, width - words - 2 * GAP - wide) / 3), y: height * LOW, wide };
}
