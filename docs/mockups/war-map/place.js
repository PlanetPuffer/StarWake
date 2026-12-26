// Where everything on the war map stands, apart from the page: the line, the shores of open space and the Bloom, the named
// places of a front, and a spot for each choice. Spots are kept as shares of the map (0 to 1 each way), so they hold at any
// size. The same card, seeds, line and size give the same map.
import { createRng, hashSeed } from '../../../src/core/rng.js';

const PLACES = ['Ostrel', 'Halvard', 'Myrrin', 'Cassen', 'Tolvane', 'Sennet', 'Aurel', 'Voskar', 'Ilith', 'Dremmon', 'Corrow', 'Ferran', 'Quillon', 'Varga', 'Teshen', 'Lorrick'];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** How far across a map `w` wide the line's middle is, of 1, at `line` (your side's view, -100 to 100): it moves less on a narrow one, so that either side keeps room for its choices. */
export const middle = (line, w) => 0.5 + (clamp(line, -100, 100) / 100) * clamp(0.08 + ((w - 340) / 560) * 0.1, 0.08, 0.18);
/** The land of a map `w` by `h` with the line at `line`: `front(y)`, the line there; `foot(x)` and `top(x)`, the plain shores. `k`: how large things are drawn. */
export function land(w, h, line, side) {
  const k = clamp(w / 960, 0.68, 1), deep = side === 'bloom' ? 0.2 * h : 46 * k; // a Bloom pilot's own ground is deeper: it is their home
  return {
    w, h, k, line,
    front: (y) => middle(line, w) * w + 0.046 * w * Math.sin((y / h) * 6.1 + 0.75) * (1 - 0.35 * (y / h)),
    foot: (x) => h - deep - 0.022 * h * Math.sin((x / w) * 7.2 + 0.6) - 0.008 * h * Math.sin((x / w) * 15),
    top: (x) => 40 * k + 0.012 * h * Math.sin((x / w) * 6.3 + 2) + 0.006 * h * Math.sin((x / w) * 14),
  };
}

/** Where the homes stand, as shares: yours (or the first side's) to the left, the rival's to the right, the Bloom's at the foot. */
export const HOMES = { near: [0.075, 0.3], far: [0.925, 0.43], bloom: [0.13, 0.87] };
/** Its six columns, a place in each, high and low in turn. */
const COLUMNS = [[0.2, 1], [0.32, 0], [0.44, 1], [0.56, 0], [0.69, 1], [0.8, 0]];
/** The named places of the front of a campaign of `seed` named `name`: `[{ name, x, y, r, look }]`, the same for the whole campaign. */
export function placesOf(seed, name) {
  const rng = createRng(seed).fork('places'), own = name.split(' ')[0], rest = PLACES.filter((p) => p !== own), flip = rng.int(0, 1);
  const names = COLUMNS.map((_, i) => (i === 2 ? own : rest.splice(rng.int(0, rest.length - 1), 1)[0])); // the front's own is near its middle
  return COLUMNS.map(([x, up], i) => ({ name: names[i], x: x + rng.range(-0.025, 0.025), y: ((up + flip) % 2 ? 0.2 : 0.7) + rng.range(-0.05, 0.05), r: rng.range(7.5, 11), look: rng.pick(['band', 'cap', 'plain']) }));
}

/** How the way you came goes on: a step this long (of the width), bearing this much (radians) to one hand; the last so many sectors are drawn. */
const STEP = 0.2, BEAR = 0.8;
export const SHOWN = 3;

const near = (a, b, gap = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/** The two shores, and the zones that lie on them. A shore swells a little under a choice of its own, so far up its picture, and eases away over `EASE` (times `k`). */
export const SHORES = { open: 'open', bloom: 'bloom', border: 'bloom' };
const EASE = 150;
/** How far down the map the shore comes to for choice `s`: through its picture, a little higher for one wholly in it. */
const crest = (s) => s.y - s.up + (s.zone === 'open' ? 0.2 : s.zone === 'bloom' ? -0.2 : 0) * (s.h - 2 * s.up);
/** Where shore choice `s` raises its shore, for a choice that is not on it to keep off. */
const swell = (s, { h, k }) => { const y = crest(s), edge = SHORES[s.zone] === 'open' ? 0 : h; return { x: s.x, y: (y + edge) / 2, w: s.w + 0.8 * EASE * k, h: Math.abs(edge - y) }; };
const clear = (a, b, gap, L) => !near(a, b, gap) && (SHORES[a.zone] === SHORES[b.zone] || ((!SHORES[a.zone] || !near(swell(a, L), b)) && (!SHORES[b.zone] || !near(swell(b, L), a))));

/** Where the sector flown at choice `c` is on your way, as shares: its picture's middle, or in open space or the Bloom, 0 or 1 down: the middle of that shore's strip. */
export const markOf = (c, { w, h }) => [c.x / w, c.zone === 'open' ? 0 : c.zone === 'bloom' ? 1 : (c.y - c.up) / h];
/** Your way over land `L` (`trail`, as markOf says) in pixels, its last point you: at the sector you left, or a little on from it where that is outside the middle half of the map's height. */
export function wayOver(trail, { w, h, top, foot }) {
  const way = trail.map(([a, b]) => { const x = a * w; return { x, y: b === 0 ? top(x) / 2 : b === 1 ? (foot(x) + h) / 2 : b * h }; }), last = way.at(-1), y = clamp(last.y, 0.25 * h, 0.75 * h);
  if (y === last.y) return way;
  const on = last.x >= (way.at(-2) ?? last).x ? 0.1 * w : -0.1 * w, x = last.x + on;
  return [...way, { x: x > 0.92 * w || x < 0.08 * w ? last.x - on : x, y }];
}

/** The least room between two choices and between a choice and you, times `k`, where it can be had. */
export const APART = 26;
/**
 * A spot for each of `choices` (`[{ zone, home, w, h, up }]`: whose ground it is on, whether the near side holds it, and its size with its name; `up`, how far its
 * picture's middle is over its own) on land `L`: `[{ x, y }]`, their middles in pixels, or null where they do not fit. Each
 * wants to be a step on from where you are (`trail`, see wayOver): across its own ground, up or down
 * the front the way `seed` says. `over`: the share of its half that may
 * lie over the line, and `apart` of 1, how much of the room between them is kept, where there is no room else. None covers another, nor you but
 * where all else fails (`over` 1); they keep off the homes and the way you came as far as they can.
 */
export function spotsFor(choices, L, { trail, seed, homes = [], over = 0, apart = 1 }) {
  const { w, h, k, front, foot } = L, at = ([x, y]) => ({ x: x * w, y: y * h }), way = wayOver(trail, L), gap = Math.max(8, APART * apart) * k, you = way.at(-1), from = way.at(-2) ?? null;
  const me = { ...you, y: you.y + 8 * k, w: 62 * k, h: 76 * k };
  const path = way.slice(-SHOWN).flatMap((p, i, all) => { const q = all[i + 1], n = q ? Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (40 * k)) : 0; return Array.from({ length: n }, (_, j) => ({ x: p.x + ((q.x - p.x) * j) / n, y: p.y + ((q.y - p.y) * j) / n })); }); // along the way you came
  const quiet = [...homes.map((p) => ({ ...at(p), y: p[1] * h + 12 * k, w: 118 * k, h: 90 * k, cost: 500 })), ...path.map((p) => ({ ...p, w: 12, h: 12, cost: 110 }))];
  // The way goes round, never back: a step on along your heading, bearing always to the one hand (the seed's at first).
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hand = createRng(hashSeed(seed, 'spots')).chance(0.5) ? 1 : -1;
  const last = from ? angle(from, you) : 0, heading = last + (way.length > 2 ? BEAR : 0.2) * hand, step = STEP * w;
  const want = { x: clamp(you.x + step * Math.cos(heading), 0.12 * w, 0.88 * w), y: clamp(you.y + step * Math.sin(heading), 0.2 * h, 0.72 * h) };
  const old = way.slice(-SHOWN, -1).map((p, i, all) => [p, all[i + 1] ?? you]), side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const crosses = (p) => old.slice(0, -1).filter(([a, b]) => side(a, b, you) * side(a, b, p) < 0 && side(you, p, a) * side(you, p, b) < 0).length;
  const all = choices.map((c, i) => {
    const out = [], grid = Math.max(8, 12 * k), half = c.w / 2, tall = c.h / 2, zone = c.zone;
    for (let y = tall + 5; y <= h - tall - 5; y += grid) for (let x = half + 5; x <= w - half - 5; x += grid) {
      const ys = [y - tall, y, y + tall].map(front), lo = Math.min(...ys), hi = Math.max(...ys), dry = y + tall < foot(x) - 6 * k && y - tall > L.top(x) + 6 * k;
      let px = x, py = y, deep = 0;
      if (zone === 'yours' || zone === 'attack' || zone === 'rival' || zone === 'raid') { if (!dry || (zone === 'yours' ? x + half * (1 - over) > lo - 4 : x - half * (1 - over) < hi + 4)) continue; }
      else if (zone === 'line') { if (!dry || x > half + 5 + grid) continue; px = clamp(front(y - c.up), half + 5, w - half - 5); }
      else if (zone === 'open') { if (y - tall > (over ? 0.35 * h : 5 + grid * 2)) continue; deep = y - tall; }
      else { if (h - tall - y > (over ? 0.35 * h : 5 + grid * 2) || (zone === 'border' && !over && (c.home ? x > lo : x < hi))) continue; deep = h - tall - y; } // the Bloom's, or on its shore, on the side of whoever holds it
      const spot = { zone, x: px, y: py, w: c.w, h: c.h, up: c.up };
      if (over < 1 && near(spot, me, gap / 2)) continue;
      const p = { x: px, y: py - c.up }, gone = Math.hypot(p.x - you.x, p.y - you.y), turn = from ? Math.abs(wrap(angle(you, p) - last)) : 0;
      let cost = Math.hypot(p.x - want.x, p.y - want.y) + 0.12 * w * Math.max(0, turn - 1.4) + 0.4 * w * crosses(p) + 0.5 * Math.max(0, 0.12 * w - gone);
      if (zone === 'raid') cost += 1.5 * Math.abs(p.x - 0.84 * w); // deep in the rival's ground
      if (over && zone !== 'line' && !SHORES[zone]) cost += 3 * Math.max(0, zone === 'yours' ? x + half - lo : hi - x + half);
      cost += 1.5 * deep + (near(spot, me, 4) ? 2000 : 0) + (zone === 'border' && (c.home ? x > lo : x < hi) ? 200 : 0);
      for (const q of quiet) if (near(spot, q, 2)) cost += q.cost;
      out.push({ ...spot, cost });
    }
    return out.sort((a, b) => a.cost - b.cost);
  });
  // In every order there is, each takes its best spot clear of those before it; the order that costs least. Where no order
  // fits them all, each may take its highest or its lowest too, which packs them.
  let best = null;
  const go = (left, got, cost, pack) => {
    if (best && cost >= best.cost) return;
    if (!left.length) { best = { cost, got: [...got] }; return; }
    for (const i of left) {
      const free = (s) => got.every((g) => !g || clear(s, g, gap, L)), first = all[i].find(free);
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
  if (!best) { all.forEach((spots, i) => { all[i] = spots.filter((_, n) => n % Math.ceil(spots.length / 90) === 0); }); go(every, [], 0, true); } // a sample of them is enough to pack
  return best && best.got.map(({ x, y, w: a, h: b, up }) => ({ x, y, w: a, h: b, up }));
}

/** The shore `base(x)` of `zone`, `open` or `bloom`, with a soft swell of it under each of the `chosen` that lies on it. */
export const shoreOf = (zone, base, chosen, { k }) => (x) => chosen.filter((c) => SHORES[c.zone] === zone).reduce((y, c) => {
  const t = clamp(1 - Math.max(0, Math.abs(x - c.x) - 0.2 * c.w) / (0.3 * c.w + EASE * k), 0, 1), to = base(x) + (crest(c) - base(x)) * t * t * t * (10 - 15 * t + 6 * t * t);
  return zone === 'open' ? Math.max(y, to) : Math.min(y, to);
}, base(x));
