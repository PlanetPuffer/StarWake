// Where things stand on the war map, apart from the page (the war map design, §2 and §4): the line, the shores of open
// space and the Bloom, the homes, the named places of a front, a spot for each choice of a warp and the way you came. The
// map is a place, the same whoever looks at it: the Compact's ground always on the left, the Hegemony's on the right. The
// same campaign, warp and size give the same map: a search here stops at a count of tries, never by the clock.
import { createRng, hashSeed } from '../core/rng.js';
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

/**
 * The road the Starwake left its gates along (the story design, Part 4), a curve in shares of the map: out of open space,
 * across both navies' ground and into the Bloom, between the columns the places stand in. The same for every front.
 */
export const OLD_ROAD = Object.freeze([[0.26, 0], [0.27, 0.62], [0.62, 0.34], [0.625, 1]]);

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

/** The two shores, and the zones (frontmapmodel.js zoneOf) that lie on them. A shore swells a little under a choice of its own, so far up its picture, and eases away over `EASE` (times `k`). */
const SHORES = { open: 'open', bloom: 'bloom', border: 'bloom' };
const EASE = 150;
/** Whether boxes `a` and `b` (`{ x, y, w, h }`, their middles) come within `gap` of each other. */
export const meets = (a, b, gap = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;
/** How far down the map the shore comes to for choice `s`: through its picture, a little higher for one wholly in it. */
const crest = (s) => s.y - s.up + (s.zone === 'open' ? 0.2 : s.zone === 'bloom' ? -0.2 : 0) * (s.h - 2 * s.up);
/** The shore `base(x)` of `zone`, `open` or `bloom`, with a soft swell of it under each of the `chosen` that lies on it. */
export const shoreOf = (zone, base, chosen, { k }) => (x) => chosen.filter((c) => SHORES[c.zone] === zone).reduce((y, c) => {
  const t = clamp(1 - Math.max(0, Math.abs(x - c.x) - 0.2 * c.w) / (0.3 * c.w + EASE * k), 0, 1), to = base(x) + (crest(c) - base(x)) * t * t * t * (10 - 15 * t + 6 * t * t);
  return zone === 'open' ? Math.max(y, to) : Math.min(y, to);
}, base(x));

/** The last so many sectors of your way are drawn. */
export const SHOWN = 3;
/** Where the sector flown at choice `c` is on your way, as shares of the map: its picture's middle, or in open space or the Bloom, 0 or 1 down: the middle of that shore's strip. */
export const markOf = (c, { w, h }) => [c.x / w, c.zone === 'open' ? 0 : c.zone === 'bloom' ? 1 : (c.y - c.up) / h];
/** Point `x` of the strip `b` (0 open space, 1 the Bloom) of land `L`, halfway down it. */
const inStrip = (x, b, { h, top, foot }) => ({ x, y: b === 0 ? top(x) / 2 : (foot(x) + h) / 2 });
/** Your way over land `L` (`trail`, as markOf says, from your home) in pixels, its last point you: at the sector you left, or a little on from it where that is outside the middle half of the map's height; `ahead`, 1 or -1, the way to the rival's ground. */
export function wayOver(trail, L, ahead) {
  const { w, h } = L, way = trail.map(([a, b]) => (b === 0 || b === 1 ? inStrip(a * w, b, L) : { x: a * w, y: b * h })), last = way.at(-1), y = clamp(last.y, 0.25 * h, 0.75 * h);
  if (y === last.y) return way;
  const on = Math.sign(last.x - (way.at(-2) ?? last).x || ahead) * 0.1 * w, x = last.x + on;
  return [...way, { x: x > 0.92 * w || x < 0.08 * w ? last.x - on : x, y }];
}
/** The room you take on the map standing at `p`, with your name. */
export const youAt = ({ x, y }, { k }) => ({ x, y: y + 8 * k, w: 62 * k, h: 76 * k });
/** The room a home takes standing at `p`, with its name. */
export const homeAt = ({ x, y }, { k }) => ({ x, y: y + 12 * k, w: 118 * k, h: 90 * k });

/** How your way goes on: a step this long (of the width), bearing this much (radians) to one hand. */
const STEP = 0.2, BEAR = 0.8;
/** The least room between two choices, times `k`, where it can be had; half of it between a choice and you. */
export const APART = 26;
/** How many times each pass of a search (spotsFor has two, and choose searches up to seven times) may try a spot against the others before it makes do with what it has: this is what holds a warp under 15 ms. */
const TRIES = 5000;
/**
 * A spot for each of `choices` (`[{ zone, left, w, h, up }]`: where it is, whether that is the Compact's ground, on the left, and its size with its name; `up`, how far its
 * picture's middle is over its own) on land `L`: `[{ x, y }]`, their middles in pixels, or null where they do not fit. Each
 * wants to be a step on from where you are (`way`, see wayOver; `ahead`), across its own ground, up or down the front the way
 * `seed` says. `over`: the share of its half that may lie over the line, and `apart` of 1, how much of the room between them
 * is kept, where there is no room else. None covers another, nor you but where all else fails (`over` 1); they keep off the
 * homes and the sectors you came through as far as they can.
 */
export function spotsFor(choices, L, { way, seed, ahead, homes = [], over = 0, apart = 1 }) {
  const { w, h, k, front, foot } = L, gap = Math.max(8, APART * apart) * k, you = way.at(-1), from = way.at(-2) ?? null, me = youAt(you, L);
  const path = way.slice(-SHOWN - 1).flatMap((p, i, all) => { const q = all[i + 1], n = q ? Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (40 * k)) : 0; return Array.from({ length: n }, (_, j) => ({ x: p.x + ((q.x - p.x) * j) / n, y: p.y + ((q.y - p.y) * j) / n, w: 12, h: 12, cost: j ? 80 : 300 })); }); // the sectors you came through, and the way between them
  const quiet = [...homes.map((p) => ({ ...homeAt(p, L), cost: 500 })), ...path];
  // The way goes round, never back: a step on along your heading, bearing always to the one hand (the seed's at first).
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hand = createRng(hashSeed(seed, 'spots')).chance(0.5) ? ahead : -ahead; // the same hand for either navy, seen from its own ground
  const last = from ? angle(from, you) : ahead > 0 ? 0 : Math.PI, heading = last + (way.length > 2 ? BEAR : 0.2) * hand, step = STEP * w;
  const want = { x: clamp(you.x + step * Math.cos(heading), 0.12 * w, 0.88 * w), y: clamp(you.y + step * Math.sin(heading), 0.2 * h, 0.72 * h) };
  const old = way.slice(-SHOWN, -1).map((p, i, all) => [p, all[i + 1] ?? you]), side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const crosses = (p) => { let n = 0; for (let i = 0; i < old.length - 1; i++) { const [a, b] = old[i]; if (side(a, b, you) * side(a, b, p) < 0 && side(you, p, a) * side(you, p, b) < 0) n += 1; } return n; };
  const all = choices.map((c) => {
    const out = [], grid = Math.max(8, 12 * k) * (over ? 1.5 : 1), half = c.w / 2, tall = c.h / 2, { zone } = c, shore = SHORES[zone];
    for (let y = tall + 5; y <= h - tall - 5; y += grid) {
      const deep = zone === 'open' ? y - tall : shore ? h - tall - y : 0;
      if (shore && deep > (over ? 0.35 * h : 5 + grid * 2)) continue;
      const row = quiet.filter((q) => Math.abs(q.y - y) < (q.h + c.h) / 2 + 2), ys = [y - tall, y, y + tall].map(front), lo = Math.min(...ys), hi = Math.max(...ys);
      for (let x = half + 5; x <= w - half - 5; x += grid) {
        let px = x;
        if (!shore) {
          if (zone === 'line') { if (x > half + 5) break; px = clamp(front(y - c.up), half + 5, w - half - 5); } // one spot a row
          else if (c.left ? x + half * (1 - over) > lo - 4 : x - half * (1 - over) < hi + 4) continue;
          if (y + tall >= foot(x) - 6 * k || y - tall <= L.top(x) + 6 * k) continue;
        }
        const past = zone === 'border' && (c.left ? x > lo : x < hi); // on its shore, but not on the side of whoever holds it
        if (past && !over) continue;
        const spot = { zone, x: px, y, w: c.w, h: c.h, up: c.up };
        if (over < 1 && meets(spot, me, gap / 2)) continue;
        if (shore) { const to = crest(spot), edge = zone === 'open' ? 0 : h; spot.swell = { x: px, y: (to + edge) / 2, w: c.w + 0.8 * EASE * k, h: Math.abs(edge - to) }; } // where it raises its shore
        const p = { x: px, y: y - c.up }, gone = Math.hypot(p.x - you.x, p.y - you.y), turn = from ? Math.abs(wrap(angle(you, p) - last)) : 0;
        let cost = Math.hypot(p.x - want.x, p.y - want.y) + 0.12 * w * Math.max(0, turn - 1.4) + 0.4 * w * crosses(p) + 0.5 * Math.max(0, 0.12 * w - gone);
        if (zone === 'raid') cost += 1.5 * Math.abs(p.x - (c.left ? 0.16 : 0.84) * w); // deep in its holder's ground
        if (over && zone !== 'line' && !shore) cost += 3 * Math.max(0, c.left ? x + half - lo : hi - x + half);
        cost += 1.5 * deep + (over === 1 && meets(spot, me, 4) ? 2000 : 0) + (past ? 200 : 0);
        for (const q of row) if (Math.abs(q.x - px) < (q.w + c.w) / 2 + 2) cost += q.cost;
        spot.cost = cost;
        out.push(spot);
      }
    }
    return out.sort((a, b) => a.cost - b.cost);
  });
  // In every order there is, each takes its best spot clear of those before it; the order that costs least. Where no order
  // fits them all, each may take its highest or its lowest too, which packs them.
  let best = null, tries = TRIES;
  const clear = (a, b) => { tries -= 1; return !meets(a, b, gap) && (SHORES[a.zone] === SHORES[b.zone] || !((a.swell && meets(a.swell, b)) || (b.swell && meets(b.swell, a)))); };
  const go = (left, got, cost, pack) => {
    if (tries < 0 || (best && cost >= best.cost)) return;
    if (!left.length) { best = { cost, got: [...got] }; return; }
    for (const i of left) {
      const free = (s) => got.every((g) => !g || clear(s, g)), first = all[i].find(free);
      if (!first) return;
      const ends = pack ? all[i].filter(free).reduce(([a, b], s) => [s.y < a.y ? s : a, s.y > b.y ? s : b], [first, first]) : [];
      for (const spot of new Set([first, ...ends])) {
        got[i] = spot;
        go(left.filter((j) => j !== i), got, cost + spot.cost, pack);
        got[i] = undefined;
      }
    }
  };
  const every = choices.map((_, i) => i);
  go(every, [], 0, false);
  if (!best) { all.forEach((spots, i) => { all[i] = spots.filter((_, n) => n % Math.ceil(spots.length / 90) === 0); }); tries = TRIES; go(every, [], 0, true); } // a sample of them is enough to pack
  return best && best.got.map(({ x, y }) => ({ x, y }));
}

/** How far a dot of the way may move to stay on its own ground, of the map's width. */
const FAR = 0.25;
/**
 * Your way as it is drawn, round the `chosen`: the last SHOWN sectors before you as `dots` (`[{ x, y, n }]`, `n` the
 * sector's number on the way), `you`, and `start`, your home, while the way still shows from there and it is not covered.
 * A dot a choice, you, a home or another dot would cover moves to the nearest clear spot of its own ground or strip, or
 * of any ground where that has none.
 */
export function dotsOf(way, chosen, L, homes) {
  const { w, h, k, front, top, foot } = L, you = way.at(-1), n0 = Math.max(1, way.length - 1 - SHOWN), dots = [];
  const taken = [...chosen.map((c) => ({ c, gap: 9 * k })), { c: youAt(you, L), gap: 0 }], quiet = homes.map((p) => homeAt(p, L));
  const free = (p) => p.x > 8 * k && p.x < w - 8 * k && p.y > 6 * k && p.y < h - 6 * k && !taken.some(({ c, gap }) => meets(c, { ...p, w: 0, h: 0 }, gap)) && dots.every((d) => Math.hypot(d.x - p.x, d.y - p.y) >= 24 * k);
  for (let n = way.length - 2; n >= n0; n--) {
    const at = way[n], strip = at.y < top(at.x) ? 0 : at.y > foot(at.x) ? 1 : null, off = at.x - front(at.y);
    const own = (p) => (strip !== null || ((Math.abs(off) < 14 * k || (p.x - front(p.y)) * off > 0) && p.y > top(p.x) + 8 * k && p.y < foot(p.x) - 8 * k)) && !quiet.some((q) => meets(q, { ...p, w: 0, h: 0 }));
    const slid = [at], about = [at];
    for (let d = 8 * k; d < FAR * w; d += 8 * k) slid.push(inStrip(at.x + d, strip, L), inStrip(at.x - d, strip, L));
    for (let r = 10 * k; r < 0.5 * w; r += 10 * k) for (let i = 0; i < 16; i++) about.push({ x: at.x + r * Math.cos((i * Math.PI) / 8), y: at.y + r * Math.sin((i * Math.PI) / 8) });
    const spot = (strip === null ? about : slid).find((p) => Math.hypot(p.x - at.x, p.y - at.y) < FAR * w && free(p) && own(p)) ?? about.find(free);
    if (spot) dots.unshift({ x: spot.x, y: spot.y, n });
  }
  const start = n0 === 1 && way.length > 1 && !chosen.some((c) => meets(c, { ...way[0], w: 0, h: 0 }, 26 * k)) ? way[0] : null;
  return { start, dots, you };
}

/** The ways a leg may bow to keep out from under a choice: to either hand, shares of its length. */
const BOWS = [0, 0.15, -0.15, 0.3, -0.3];
/**
 * The legs of a smooth line through `points` on land `L`, `[[from, bend, bend, to]]` (a cubic each), each bowed the way
 * that keeps most of it out from under the `chosen` and off the `homes` with their names, and never off the map.
 */
export function legsOf(points, chosen, L, homes) {
  const { w, h, k } = L, quiet = homes.map((p) => homeAt(p, L));
  const on = ([x, y]) => [clamp(x, 6, w - 6), clamp(y, 6, h - 6)], T = 0.17;
  return points.slice(1).map((q, i) => {
    const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 2)], dx = q.x - p.x, dy = q.y - p.y;
    const legs = BOWS.map((bow) => {
      const ox = (-dy * bow * 4) / 3, oy = (dx * bow * 4) / 3;
      const leg = [[p.x, p.y], on([p.x + (q.x - a.x) * T + ox, p.y + (q.y - a.y) * T + oy]), on([q.x - (b.x - p.x) * T + ox, q.y - (b.y - p.y) * T + oy]), [q.x, q.y]];
      return { leg, cost: hidden(leg, chosen, 10 * k) + 0.6 * hidden(leg, quiet, 0) + 0.5 * Math.abs(bow) };
    });
    return legs.reduce((best, l) => (l.cost < best.cost - 1e-9 ? l : best)).leg;
  });
}
/** The point `t` (0 to 1) along cubic `leg`. */
export const along = ([a, b, c, d], t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
/** The share of `leg` within `gap` of the boxes `chosen`: of a choice, it is not drawn there. */
export const hidden = (leg, chosen, gap) => { let n = 0; for (let i = 0; i < 12; i++) { const [x, y] = along(leg, (i + 0.5) / 12); if (chosen.some((c) => meets(c, { x, y, w: 0, h: 0 }, gap))) n += 1; } return n / 12; };
