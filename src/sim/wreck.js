// How a destroyed ship breaks up. Its hull splits into cells of its own model: seed points spread along its longest
// extent, each cell everything nearer its seed than any other. The sim measures each cell from the plan's parts (its
// centre and reach) and keeps a big wreck's largest cells as drifting hulks (see world.js); the view cuts the ship's
// drawn hull by the same seeds, so every chunk is a piece of that ship (see render/wreckage.js).
import { Euler, Quaternion, Vector3 } from 'three';
import { ROLE_RADIUS } from '../gen/shipplan.js';
import { BOSS_PHASES } from './boss.js';

export const BIG_WRECK = 4;      // a kind of ship never smaller than this (missile frigates and up) leaves hulks; a boss more, longer
export const WRECK_CHUNKS = Object.freeze({ small: 3, big: 4, capital: 6 }); // the cells a wreck breaks into…
export const WRECK_HULKS = Object.freeze({ small: 0, big: 2, capital: 3 });  // …the largest this many kept as hulks…
export const HULK_LIFE = Object.freeze({ big: 20, capital: 40 });           // …this long (s)…
export const HULK_FADE = 2;      // …shrinking away over their last this-long
export const MAX_WRECK_HULKS = 12; // past this many the oldest starts its fade
export const HULK_FILL = 0.8;    // a hulk's sphere is this share of its cell's reach (the chunk's tips stick out past it)
export const HULK_MOMENTUM = 0.5; // a hulk keeps this share of its ship's velocity…
export const HULK_KICK = 3;      // …plus this (u/s) outward from the ship's middle…
export const HULK_DRAG = 0.35;   // …slowing by this (per second)
const JITTER = 0.25;             // a seed sits this share of the ship's breadth off its long axis, either way

/**
 * How far something at `speed` slowing by `drag` (per second) may yet drift, over at most `life` seconds more: what a
 * wreck still drifting may reach past where it is (the gate keeps clear of a downed capital's, see world.js gateRoom).
 */
export const driftLeft = (speed, drag, life = Infinity) => (speed / drag) * (1 - Math.exp(-drag * life));

/**
 * A wreck hulk: a drifting, unbreakable sphere at `pos` moving at `vel`, of `radius` (its `base`), for `life` seconds,
 * left by a ship of `side`. `left` is the share of it not yet taken apart (a Reaver strips it, see the world's
 * stepStrips): its sphere is its base times that, and shrinks over its last HULK_FADE (see the world's stepWrecks).
 * `stripped` is set once a Reaver has stripped it: it is used up, so nothing may claim it after (the creature
 * expansion's waking wrecks read it).
 */
export const createHulk = ({ pos, vel, radius, life, side = null }) => ({
  pos, vel, radius, base: radius, life, hp: Infinity, hpMax: Infinity, alive: true, side, stripped: false, left: 1,
});

/** What a hulk's sphere is now: its base times what is left of it, shrinking over its last HULK_FADE. */
export const hulkRadius = (h) => h.base * h.left * Math.min(1, h.life / HULK_FADE);

/**
 * How `ship` breaks: `small` (visual chunks only), `big` or `capital` (some of them hulks). It goes by the kind
 * of ship it is, never its own size, so every ship of a kind breaks alike: `capital` for a boss, `big` for a kind
 * never smaller than BIG_WRECK. Only a ship in space (`inSpace`) leaves hulks, and never the player or a boss's part
 * (its parts break with it, as chunks).
 */
export function wreckClass(ship, inSpace) {
  const { role } = ship.plan;
  if (!inSpace || ship.role === 'player' || ship.mount) return 'small';
  if (role in BOSS_PHASES) return 'capital';
  return ROLE_RADIUS[role][0] >= BIG_WRECK ? 'big' : 'small';
}

const _e = new Euler();
const _q = new Quaternion();

/** The points a part is measured by, in the ship's frame: its centre and its box's corners, and its mirror image's. */
function partSamples(part) {
  const out = [];
  const [w, h, d] = part.size;
  for (const mirrored of part.mirror ? [false, true] : [false]) {
    const [rx, ry, rz] = part.rot;
    _q.setFromEuler(_e.set(rx, mirrored ? -ry : ry, mirrored ? -rz : rz));
    const at = new Vector3(mirrored ? -part.pos[0] : part.pos[0], part.pos[1], part.pos[2]);
    out.push(at);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      out.push(new Vector3((sx * w) / 2, (sy * h) / 2, (sz * d) / 2).applyQuaternion(_q).add(at));
    }
  }
  return out;
}

/** The index of the seed nearest `p` (the first of a tie). */
export function nearestSeed(seeds, p) {
  let best = 0, bestD = Infinity;
  for (let k = 0; k < seeds.length; k++) {
    const d = seeds[k].distanceToSquared(p);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

/**
 * The `count` seed points a ship of bounds `lo`–`hi` (its own frame) breaks along, from `rng`: spread evenly along its
 * longest extent, each off it by up to JITTER of its breadth either way.
 */
export function cutSeeds(lo, hi, rng, count) {
  const size = hi.clone().sub(lo), mid = lo.clone().add(hi).multiplyScalar(0.5);
  const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  return Array.from({ length: count }, (_, k) => {
    const s = mid.clone();
    for (const a of ['x', 'y', 'z']) {
      s[a] = a === axis ? lo[a] + ((k + 0.5) / count) * size[a] : mid[a] + rng.range(-JITTER, JITTER) * size[a];
    }
    return s;
  });
}

/**
 * `plan` cut into `count` cells, from `rng` (or into three where its own two `cuts`, along it, say): each `{ seed, center, reach }` in the ship's frame, the seed its cell's
 * point, the centre and reach the mean and the farthest of the plan's part samples nearest that seed (an empty cell's
 * centre is its seed, its reach 0).
 */
export function cutPlan(plan, rng, count) {
  const samples = plan.parts.flatMap(partSamples);
  const lo = new Vector3(), hi = new Vector3();
  if (samples.length) {
    lo.set(Infinity, Infinity, Infinity);
    hi.set(-Infinity, -Infinity, -Infinity);
    for (const p of samples) { lo.min(p); hi.max(p); }
  }
  const { cuts } = plan, mid = cuts && (cuts[0] + cuts[1]) / 2;
  const seeds = cuts ? [2 * cuts[0] - mid, mid, 2 * cuts[1] - mid].map((z) => new Vector3(0, 0, z)) : cutSeeds(lo, hi, rng, count);
  const cells = seeds.map((seed) => ({ seed, center: new Vector3(), reach: 0, n: 0 }));
  const owner = samples.map((p) => nearestSeed(seeds, p));
  samples.forEach((p, i) => { cells[owner[i]].center.add(p); cells[owner[i]].n++; });
  for (const c of cells) if (c.n) c.center.divideScalar(c.n); else c.center.copy(c.seed);
  samples.forEach((p, i) => { const c = cells[owner[i]]; c.reach = Math.max(c.reach, c.center.distanceTo(p)); });
  return cells.map(({ seed, center, reach }) => ({ seed, center, reach }));
}
