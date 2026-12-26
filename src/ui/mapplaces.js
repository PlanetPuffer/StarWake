// Where things stand on the war map, apart from the page (the war map design, §2 and §4): the line, the shores of open
// space and the Bloom, the homes and the named places of a front. The map is a place, the same whoever looks at it: the
// Compact's ground always on the left, the Hegemony's on the right. The same campaign and size give the same map.
import { createRng } from '../core/rng.js';
import { LINE_END, PLACES } from '../sim/campaign.js';

/** The side whose ground is on the left of the map; the other one's is on the right. */
export const LEFT = 'compact';
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** Where the line stands on the map, -100 to 100 to the right, when it stands at `line` from the point of view of side `near`: its gain on the right moves it left. */
export const lineOn = (line, near) => (near === LEFT ? line : -line);
/** How far across a map `w` wide the line's middle is, of 1, at `line` on the map (see lineOn): it moves less on a narrow one, so that either side keeps room for its choices. */
export const middle = (line, w) => 0.5 + (clamp(line, -LINE_END, LINE_END) / LINE_END) * clamp(0.08 + ((w - 340) / 560) * 0.1, 0.08, 0.18);

/**
 * The land of a map `w` by `h` with the line at `line` on it, for a pilot of `side`: `front(y)`, how far across the line is
 * there; `top(x)` and `foot(x)`, how far down the shores of open space and the Bloom are. `k`: how large things are drawn.
 */
export function land(w, h, line, side) {
  const k = clamp(w / 960, 0.68, 1), deep = side === 'bloom' ? 0.2 * h : 46 * k; // a Bloom pilot's own ground is deeper: it is their home
  return {
    w, h, k, line,
    front: (y) => middle(line, w) * w + 0.046 * w * Math.sin((y / h) * 6.1 + 0.75) * (1 - 0.35 * (y / h)),
    foot: (x) => h - deep - 0.022 * h * Math.sin((x / w) * 7.2 + 0.6) - 0.008 * h * Math.sin((x / w) * 15),
    top: (x) => 40 * k + 0.012 * h * Math.sin((x / w) * 6.3 + 2) + 0.006 * h * Math.sin((x / w) * 14),
  };
}

/** Where the homes stand, as shares of the map each way. */
const HOMES = { compact: [0.075, 0.3], hegemony: [0.925, 0.43], bloom: [0.13, 0.87] };
/** The homes on land `L` for a pilot of `side`, `{ [whose]: { x, y } }` in pixels, their names clear of its edges: the two navies', and a Bloom pilot's own. */
export function homesOn({ w, h, k }, side) {
  const least = 58 * k, shown = side === 'bloom' ? ['compact', 'hegemony', 'bloom'] : ['compact', 'hegemony'];
  return Object.fromEntries(shown.map((id) => [id, { x: clamp(HOMES[id][0] * w, least, w - least), y: Math.min(HOMES[id][1] * h, h - 57 * k) }]));
}

/** A front's six columns, a place in each, high and low in turn: how far across, and which way it starts. */
const COLUMNS = [[0.2, 1], [0.32, 0], [0.44, 1], [0.56, 0], [0.69, 1], [0.8, 0]];
/** The named places of the front `name` of a campaign of `seed`: `[{ name, x, y, r, look }]`, x and y shares of the map, the front's own first and near its middle; the same for the whole campaign. */
export function placesOf(seed, name) {
  const rng = createRng(seed).fork('places'), own = name.split(' ')[0], rest = PLACES.filter((p) => p !== own), flip = rng.int(0, 1);
  const names = COLUMNS.map((_, i) => (i === 2 ? own : rest.splice(rng.int(0, rest.length - 1), 1)[0]));
  const places = COLUMNS.map(([x, up], i) => ({
    name: names[i], x: x + rng.range(-0.025, 0.025), y: ((up + flip) % 2 ? 0.2 : 0.7) + rng.range(-0.05, 0.05),
    r: rng.range(7.5, 11), look: rng.pick(['band', 'cap', 'plain']),
  }));
  return [places[2], ...places.filter((_, i) => i !== 2)]; // where they are too close, the later gives way
}
