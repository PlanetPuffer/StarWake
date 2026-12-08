// Convoys: a surface's moving targets (the ground sites design, §3), planned from the seed on the ground as it is
// (before the pads level it), so the sim and the view always agree. From CONVOY_FROM about one surface in three sends a
// short column of vehicles along a road from one of its sites to shelter by another: armoured trucks on a dirt track,
// a train on a rail (a desert's, half the time, and a city's, along its avenues), or on the alien world a migrating
// brood of crawling sacs along a root-vein trail. The column stands in place of as many of the surface's fixed required
// targets (CONVOY_VEHICLES of its roles; a city's train, CITY_CARS cars, in place of one district's target and
// generator), so the objective counts as many. Where no road fits, the surface has no convoy and keeps its fixed targets.
//
// A road never leaves the arena (ROAD_EDGE), never runs on liquid (it may cross it on a bridge), keeps out of every site's clearing and every dome
// (DOME_GAP past it), so a vehicle on it is always in the open, under the sky, where your fire can reach it.
import { createRng } from '../core/rng.js';
import { CITY_BLOCK } from './city.js';
import { districtClear, districtCount, planDistricts } from './districts.js';
import { planSites } from './sites.js';

export const CONVOY_FROM = 5;        // a surface may have a convoy from this sector…
export const CONVOY_ODDS = 1 / 3;    // …this often (never two at once)
export const CONVOY_VEHICLES = 3;    // on open ground, its column in place of this many of the surface's roles
export const CITY_CARS = 2;          // a city's train, this many cars in place of one district (its target and generator)
const TRAIN_ODDS = 0.5;              // a desert's convoy is a train this often (trucks where no rail fits)

/**
 * The kinds of convoy: each vehicle's `role`, the `road` it keeps to and the `shelter` it makes for, its `top` speed on
 * the flat (it slows on slopes and bends, see sim/convoys.js), the steepest `grade` its road climbs, the `space`
 * between one vehicle's end and the next's, and whether its vehicles are `coupled` (a train's cars, keeping it).
 */
export const CONVOYS = Object.freeze({
  trucks: Object.freeze({ role: 'truck', road: 'track', shelter: 'hangar', top: 14, grade: 0.4, space: 12 }),
  train: Object.freeze({ role: 'railcar', road: 'rail', shelter: 'hangar', top: 18, grade: 0.3, space: 3, coupled: true }),
  brood: Object.freeze({ role: 'crawler', road: 'vein', shelter: 'burrow', top: 9, grade: 0.45, space: 10 }),
});
/** A shelter's size: half its width, its length back from its door, and its height. */
export const SHELTERS = Object.freeze({
  hangar: Object.freeze({ half: 16, length: 52, height: 20 }),
  burrow: Object.freeze({ half: 18, length: 40, height: 15 }),
});
export const INSIDE = 14;            // a vehicle is gone into its shelter this far past the door (the road's end)

const GRID = 40;                     // an open road is found on a grid this fine…
export const ROAD_EDGE = 1800;       // …inside this each way (the arena's half is 2000)
const ROAD_CLEAR = 20;               // its grid keeps this far out of every site's clearing…
const ROAD_SKIRT = 6;                // …and every point of it this far
const DOME_GAP = 40;                 // every point of a road keeps this far out of every dome
const DRY = 3;                       // and this over any liquid
export const ROAD_STEP = 5;          // a road's points stand this far apart along it
const ROUTE = [600, 2000];           // a road's length
const BRIDGE_STEPS = 3;              // a bridge spans up to this many of the grid's steps…
const BRIDGE_DIP = 15;               // …where the surface falls this far under its deck or more…
const BRIDGE_COST = 8;               // …costing this times its length (the road keeps to the ground where it can)
const BRIDGE_REACH = 120;            // a gap in a road's ground the grid missed is bridged across up to this…
const GAP_DIP = 20;                  // …where it falls this far under the deck
const BRIDGED = 0.4;                 // a road runs on bridges for at most this share of its length
const APART = 40;                    // a road keeps this far from itself (see apart)
const ROUGH = 2;                     // a road's ground climbs or falls at most this times its grade…
const EVEN_SPAN = 20;                // …over each this much of it
const START_COST = 2;                // a road starts by its first site: each step farther out costs this much more road
const LEAD = 40;                     // a road runs straight this far into its shelter's door
const ENDS = 40;                     // a shelter tries this many spots nearest its site
const NEAR = 520;                    // (within this of its middle)
const SHELTER_RELIEF = 35;           // the ground under a shelter varies at most this (its pad levels it)
const SHELTER_PAD = { rim: 14 };     // the ground levelled under a shelter, round it
export const ROAD_CLEARING = 14;     // the props, the landmark and the ruins keep this far off a road's middle
const CITY_EDGE = 1760;              // a city's train runs along its avenues inside this each way…
const CITY_GAP = 30;                 // …its middle this far out of every district's clearing
const CITY_TURN = 200;               // a turn costs as much as this much more avenue
const FILLET = 16;                   // a city's rail turns its corners on an arc this far back along each avenue
const TERMINAL = 20;                 // a city's shelter's door stands this far past its last crossing

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const unit = (a, b) => { const d = flat(a, b) || 1; return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }; };

/**
 * The kind of convoy a surface of `biome` at `sector` has for `seed`, or null: from CONVOY_FROM, CONVOY_ODDS of
 * surfaces but an ocean's (its own stream, `ground convoy`); trucks, a desert's train half the time, a city's train,
 * the alien world's brood.
 */
export function convoyKind(seed, sector, biome) {
  if (sector < CONVOY_FROM || biome === 'ocean') return null; // an ocean's sites stand on islands: no road joins them
  const r = createRng(seed).fork('ground convoy'); // (an escort's convoy draws from 'convoy')
  if (!r.chance(CONVOY_ODDS)) return null;
  if (biome === 'city') return 'train';
  if (biome === 'alien') return 'brood';
  if (biome === 'desert' && r.chance(TRAIN_ODDS)) return 'train';
  return 'trucks';
}

/**
 * A surface's sites (see gen/sites.js planSites) and its convoy: with a convoy, the sites hold `roles` but the last
 * CONVOY_VEHICLES (its vehicles take their place) and its road runs between two of them; where none fits (a desert's
 * rail trying a track before giving up), the sites hold every role and there is no convoy. `{ sites, convoy }`.
 */
export function planConvoySites(terrain, seed, { roles, sector, start }) {
  const kind = convoyKind(seed, sector, terrain.plan.biome);
  if (kind && roles.length > CONVOY_VEHICLES) {
    const sites = planSites(terrain, seed, { roles: roles.slice(0, roles.length - CONVOY_VEHICLES), sector, start });
    for (const k of kind === 'train' ? ['train', 'trucks'] : [kind]) {
      const convoy = sites.length >= 2 ? openRoad(terrain, seed, k, sites) : null;
      if (convoy) return { sites, convoy: { ...convoy, count: CONVOY_VEHICLES } };
    }
  }
  return { sites: planSites(terrain, seed, { roles, sector, start }), convoy: null };
}

/**
 * A city's districts (see gen/districts.js planDistricts) and its convoy: with one, a district fewer and a train of
 * CITY_CARS cars along the avenues from one district to a terminal by another; where none fits, every district and no
 * convoy. `{ districts, convoy }`.
 */
export function planConvoyDistricts(terrain, seed, { sector, start }) {
  const count = districtCount(sector);
  if (convoyKind(seed, sector, 'city') && count > 2) {
    const districts = planDistricts(terrain, seed, { sector, start, count: count - 1 });
    const convoy = districts.length >= 2 ? cityRail(terrain, seed, districts) : null;
    if (convoy) return { districts, convoy: { ...convoy, count: CITY_CARS } };
  }
  return { districts: planDistricts(terrain, seed, { sector, start }), convoy: null };
}

// ---- Open ground: a road on a grid, from one site to shelter by another ----

/**
 * The convoy of `kind` on open ground among `sites`: the first pair (in an order from the seed) a road joins, from the
 * first site to a shelter by the second, its length within ROUTE; or null.
 */
function openRoad(terrain, seed, kind, sites) {
  const r = createRng(seed).fork(`convoy road ${kind}`);
  const spec = CONVOYS[kind], liquid = terrain.plan.liquid;
  const clear = sites.flatMap((s) => s.clear), domes = sites.flatMap((s) => (s.dome ? [s.dome] : []));
  const N = Math.floor(ROAD_EDGE / GRID), W = 2 * N + 1;
  // The ground's height on the grid and halfway between its nodes (i and j in half steps), as it is asked for.
  const H = 4 * N + 1, heights = new Float64Array(H * H).fill(NaN), open = new Int8Array(W * W).fill(-1);
  const idx = (i, j) => (i + N) * W + (j + N);
  const halfH = (i2, j2) => {
    const k = (i2 + 2 * N) * H + (j2 + 2 * N);
    if (Number.isNaN(heights[k])) heights[k] = terrain.heightAt((i2 * GRID) / 2, (j2 * GRID) / 2);
    return heights[k];
  };
  const nodeH = (i, j) => halfH(2 * i, 2 * j);
  const dry = (h) => !liquid || h >= liquid.level + DRY;
  /** Whether a road (or a bridge) may cross (x, z): in the arena, `gap` out of every site's clearing and DOME_GAP out of every dome. */
  const crosses = (x, z, gap) => Math.max(Math.abs(x), Math.abs(z)) <= ROAD_EDGE
    && clear.every((c) => Math.hypot(x - c.x, z - c.z) >= c.r + gap) && domes.every((d) => Math.hypot(x - d.x, z - d.z) >= d.radius + DOME_GAP);
  /** Whether a road may run on the ground at (x, z): it crosses there, and the ground is dry. */
  const passes = (x, z, gap, h = terrain.heightAt(x, z)) => dry(h) && crosses(x, z, gap);
  /** The surface (the ground, or the liquid over it) at half steps (i2, j2): what a bridge must clear. */
  const halfSurface = (i2, j2) => Math.max(halfH(i2, j2), liquid ? liquid.level : -Infinity);
  /** Whether a bridge may stand over half step (i2, j2). */
  const spanned = new Int8Array(H * H).fill(-1);
  const spans = (i2, j2) => {
    const k = (i2 + 2 * N) * H + (j2 + 2 * N);
    if (spanned[k] < 0) spanned[k] = crosses((i2 * GRID) / 2, (j2 * GRID) / 2, ROAD_CLEAR) ? 1 : 0;
    return spanned[k] === 1;
  };
  const nodeOpen = (i, j) => {
    if (Math.abs(i) > N || Math.abs(j) > N) return false;
    const k = idx(i, j);
    if (open[k] < 0) open[k] = passes(i * GRID, j * GRID, ROAD_CLEAR, nodeH(i, j)) ? 1 : 0;
    return open[k] === 1;
  };
  const near = (p) => {
    const out = [];
    for (let i = Math.round((p.x - NEAR) / GRID); i <= Math.round((p.x + NEAR) / GRID); i++) {
      for (let j = Math.round((p.z - NEAR) / GRID); j <= Math.round((p.z + NEAR) / GRID); j++) {
        if (Math.abs(i) <= N && Math.abs(j) <= N && Math.hypot(i * GRID - p.x, j * GRID - p.z) <= NEAR) out.push({ i, j, x: i * GRID, z: j * GRID });
      }
    }
    return out.sort((a, b) => flat(a, p) - flat(b, p));
  };

  const pairs = [];
  for (let a = 0; a < sites.length; a++) for (let b = 0; b < sites.length; b++) if (a !== b) pairs.push([a, b]);
  for (let k = pairs.length - 1; k > 0; k--) {
    const j = r.int(0, k);
    [pairs[k], pairs[j]] = [pairs[j], pairs[k]];
  }
  for (const [a, b] of pairs) {
    // It may start from any open node near the first site, the nearer the cheaper.
    const from = near(sites[a]).filter((n) => nodeOpen(n.i, n.j)).map((n) => ({ ...n, g: START_COST * flat(n, sites[a]) }));
    if (!from.length) continue;
    let tried = 0;
    for (const c of near(sites[b])) {
      if (tried >= ENDS) break;
      if (!nodeOpen(c.i, c.j) || from.some((f) => f.i === c.i && f.j === c.j) || flat(sites[a], c) > ROUTE[1] + NEAR) continue; // too far for a road from by the first site
      tried++;
      const dir = unit(sites[a], c), shelter = shelterAt(terrain, spec.shelter, c, dir, passes);
      if (!shelter) continue;
      const lead = { x: c.x - dir.x * LEAD, z: c.z - dir.z * LEAD };
      const goal = { i: Math.round(lead.x / GRID), j: Math.round(lead.z / GRID) };
      if (!passes(lead.x, lead.z, ROAD_CLEAR) || !nodeOpen(goal.i, goal.j)) continue;
      const nodes = gridPath(from, goal, { nodeOpen, halfH, halfSurface, spans }, spec.grade, N);
      if (!nodes) continue;
      const line = smoothed(nodes, lead, nodeH);
      const end = { x: c.x + dir.x * INSIDE, z: c.z + dir.z * INSIDE };
      const points = bridged(terrain, intoShelter(line, { x: c.x, z: c.z }, end), spec.grade);
      const length = roadLength(points);
      if (length < ROUTE[0] || length > ROUTE[1]) continue;
      const door = points.length - 1 - Math.ceil(INSIDE / ROAD_STEP);
      if (!points.every((p, i) => i >= door || (p.y === undefined ? passes(p.x, p.z, ROAD_SKIRT) : crosses(p.x, p.z, ROAD_SKIRT)))) continue;
      if (!even(terrain, points, spec.grade) || points.filter((p) => p.y !== undefined).length > BRIDGED * points.length || !apart(points)) continue;
      return finishRoad(kind, a, b, points, length, shelter, ROAD_CLEARING);
    }
  }
  return null;
}

/**
 * A shelter of `kind` whose door stands at `door`, facing back along `dir` (the way its road comes in), its body
 * running on along `dir`: `{ kind, x, z, yaw, door, level, ...SHELTERS[kind] }` with its centre and the level of the
 * pad under it, or null where its ground will not take it (out of the arena, wet, near a site or a dome, or uneven).
 */
function shelterAt(terrain, kind, door, dir, passes) {
  const { half, length } = SHELTERS[kind], across = { x: -dir.z, z: dir.x };
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let d = 0; d <= length; d += 8) {
    for (const s of [-half, 0, half]) {
      const x = door.x + dir.x * d + across.x * s, z = door.z + dir.z * d + across.z * s, h = terrain.heightAt(x, z);
      if (!passes(x, z, 4, h)) return null;
      lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; n++;
    }
  }
  if (hi - lo > SHELTER_RELIEF) return null;
  const liquid = terrain.plan.liquid, level = Math.max(sum / n, liquid ? liquid.level + DRY : -Infinity);
  return {
    kind, x: door.x + (dir.x * length) / 2, z: door.z + (dir.z * length) / 2, yaw: Math.atan2(dir.z, dir.x),
    door: { x: door.x, z: door.z }, level, ...SHELTERS[kind],
  };
}

/**
 * The cheapest way over the grid from one of `sources` (nodes, each `g` its cost to start from) to node `to` (A*): from
 * each open node to the next of the eight round it, its ground (`halfH`, in half steps) climbing or falling no more than
 * `grade` of its length to the half step between and from there on, a step costing its length more the steeper it is;
 * or straight on up to BRIDGE_STEPS steps on a bridge, level within `grade`, where the surface under it (`halfSurface`) falls
 * BRIDGE_DIP or more under its deck and nowhere rises over it, and it `spans` every half step on the way, costing
 * BRIDGE_COST its length. The nodes in order, each with `bridge` where it is reached over one; or null.
 */
function gridPath(sources, to, { nodeOpen, halfH, halfSurface, spans }, grade, N) {
  const W = 2 * N + 1, key = (i, j) => (i + N) * W + (j + N);
  const g = new Float64Array(W * W).fill(Infinity), came = new Int32Array(W * W).fill(-1), done = new Uint8Array(W * W), bridged = new Uint8Array(W * W);
  const heap = [];
  const push = (f, k) => {
    heap.push([f, k]);
    for (let c = heap.length - 1; c > 0;) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let c = 0; ;) {
        const l = 2 * c + 1, r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  const h = (i, j) => Math.hypot(i - to.i, j - to.j) * GRID;
  const goal = key(to.i, to.j);
  for (const n of sources) {
    g[key(n.i, n.j)] = n.g;
    push(n.g + h(n.i, n.j), key(n.i, n.j));
  }
  const reach = (k, i, j, ni, nj, cost, bridge) => {
    const nk = key(ni, nj);
    if (cost >= g[nk]) return;
    g[nk] = cost;
    came[nk] = k;
    bridged[nk] = bridge ? 1 : 0;
    push(cost + h(ni, nj), nk);
  };
  while (heap.length) {
    const [, k] = pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === goal) break;
    const i = Math.floor(k / W) - N, j = (k % W) - N, here = halfH(2 * i, 2 * j);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const step = Math.hypot(di, dj) * GRID;
        if (nodeOpen(i + di, j + dj)) {
          const mid = halfH(2 * i + di, 2 * j + dj), there = halfH(2 * (i + di), 2 * (j + dj));
          const rise = Math.max(Math.abs(mid - here), Math.abs(there - mid)) / (step / 2);
          if (rise <= grade) reach(k, i, j, i + di, j + dj, g[k] + step * (1 + 6 * (rise / grade) ** 2), false);
        }
        for (let m = 1; m <= BRIDGE_STEPS; m++) {
          const ni = i + di * m, nj = j + dj * m;
          if (!nodeOpen(ni, nj)) continue;
          const there = halfH(2 * ni, 2 * nj), len = step * m;
          if (Math.abs(there - here) > grade * len) continue;
          let dip = 0, fits = true;
          for (let q = 1; q < 2 * m && fits; q++) {
            const deck = here + ((there - here) * q) / (2 * m), under = halfSurface(2 * i + di * q, 2 * j + dj * q);
            fits = under <= deck && spans(2 * i + di * q, 2 * j + dj * q);
            dip = Math.max(dip, deck - under);
          }
          if (fits && dip >= BRIDGE_DIP) reach(k, i, j, ni, nj, g[k] + len * BRIDGE_COST, true);
        }
      }
    }
  }
  if (!done[goal]) return null;
  const out = [];
  for (let k = goal; k >= 0; k = came[k]) out.unshift({ i: Math.floor(k / W) - N, j: (k % W) - N, bridge: bridged[k] === 1 });
  return out;
}

/**
 * The road along `nodes` (the grid's, each `bridge` where it is reached over one) to `lead`: each run on the ground
 * smoothed (see chaikin), each bridge kept straight. A bridge's first end carries `deck` and its last `y`, the ground's
 * heights there (`nodeH`), so resample can lay its deck between them.
 */
function smoothed(nodes, lead, nodeH) {
  const at = (n) => ({ x: n.i * GRID, z: n.j * GRID });
  const out = [];
  let run = [at(nodes[0])];
  const flush = () => {
    const line = chaikin(chaikin(run));
    out.push(...(out.length ? line.slice(1) : line)); // a run starts where the bridge before it ended
  };
  for (let k = 1; k < nodes.length; k++) {
    if (!nodes[k].bridge) { run.push(at(nodes[k])); continue; }
    flush();
    out[out.length - 1] = { ...out[out.length - 1], deck: nodeH(nodes[k - 1].i, nodes[k - 1].j) };
    out.push({ ...at(nodes[k]), y: nodeH(nodes[k].i, nodes[k].j) });
    run = [at(nodes[k])];
  }
  run.push(lead);
  flush();
  return out;
}

/**
 * `points` (a road's, see resample) with its gaps bridged: from each point on the ground, the nearest point on the
 * ground within BRIDGE_REACH that a straight deck reaches, level within `grade`, over ground (or liquid) that falls
 * GAP_DIP or more under it and nowhere rises over it, and the points between on that deck (their `y`). It catches
 * what the grid cannot see: a crevasse or a gully narrower than its half step.
 */
function bridged(terrain, points, grade) {
  const liquid = terrain.plan.liquid, n = points.length, most = Math.round(BRIDGE_REACH / ROAD_STEP);
  const under = points.map((p) => p.y ?? terrain.surfaceAt(p.x, p.z)), ground = points.map((p) => p.y ?? Math.max(terrain.heightAt(p.x, p.z), liquid ? liquid.level + DRY : -Infinity));
  const out = points.map((p) => ({ ...p }));
  for (let i = 0; i < n - 1;) {
    let best = -1;
    if (out[i].y === undefined) {
      for (let j = i + 2; j <= Math.min(n - 1, i + most); j++) {
        if (out[j].y !== undefined || Math.abs(ground[j] - ground[i]) > grade * (j - i) * ROAD_STEP) continue;
        let dip = 0, fits = true;
        for (let k = i + 1; k < j && fits; k++) {
          const deck = ground[i] + ((ground[j] - ground[i]) * (k - i)) / (j - i);
          fits = under[k] <= deck;
          dip = Math.max(dip, deck - under[k]);
        }
        if (fits && dip >= GAP_DIP) { best = j; break; }
      }
    }
    if (best < 0) { i++; continue; }
    for (let k = i + 1; k < best; k++) out[k].y = ground[i] + ((ground[best] - ground[i]) * (k - i)) / (best - i);
    i = best;
  }
  return out;
}

/**
 * Whether a road through `points` (on the ground, or a bridge's deck) climbs or falls no more than ROUGH × `grade` over
 * each EVEN_SPAN of it: the grid judges the ground only at its nodes and half steps, so a crevasse or a gully narrower
 * than that would go unseen.
 */
function even(terrain, points, grade) {
  const h = points.map((p) => p.y ?? terrain.heightAt(p.x, p.z)), span = Math.round(EVEN_SPAN / ROAD_STEP);
  for (let i = 0; i + 1 < points.length; i++) {
    const j = Math.min(points.length - 1, i + span);
    if (Math.abs(h[j] - h[i]) > ROUGH * grade * (j - i) * ROAD_STEP) return false;
  }
  return true;
}

/**
 * Whether a road through `points` keeps APART from itself: no two of its points further apart along it than that come
 * nearer across (a road that doubled back or crossed itself would run its vehicles into each other).
 */
function apart(points) {
  const skip = Math.ceil((APART * 2) / ROAD_STEP);
  for (let i = 0; i < points.length; i++) for (let j = i + skip; j < points.length; j++) if (flat(points[i], points[j]) < APART) return false;
  return true;
}

/** A line's corners cut a quarter of the way along each side (Chaikin's), its ends kept. */
function chaikin(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (i > 0) out.push({ x: 0.75 * a.x + 0.25 * b.x, z: 0.75 * a.z + 0.25 * b.z });
    if (i < pts.length - 2) out.push({ x: 0.25 * a.x + 0.75 * b.x, z: 0.25 * a.z + 0.75 * b.z });
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** How long a road through `points` is, point to point. */
export const roadLength = (points) => points.reduce((sum, p, i) => (i ? sum + flat(points[i - 1], p) : 0), 0);

/**
 * The line through `pts` as points `{ x, z }` ROAD_STEP apart along it, from its first to its last (the last nearer);
 * a point on a bridge (a segment from a point with a `deck` to one with a `y`) has its deck's height `y` there.
 */
function resample(pts) {
  const out = [{ x: pts[0].x, z: pts[0].z }];
  let carry = 0; // how far along the current segment the next point is
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = flat(a, b);
    let d = ROAD_STEP - carry;
    for (; d <= len; d += ROAD_STEP) {
      const p = { x: a.x + ((b.x - a.x) * d) / len, z: a.z + ((b.z - a.z) * d) / len };
      if (a.deck !== undefined) p.y = a.deck + ((b.y - a.deck) * d) / len;
      out.push(p);
    }
    carry = len - (d - ROAD_STEP);
  }
  const last = pts[pts.length - 1];
  if (flat(out[out.length - 1], last) > 1e-6) out.push({ x: last.x, z: last.z });
  return out;
}

/** A road along `line` to a shelter's `door` and on to its `end` inside, its points ROAD_STEP apart, the door one of them. */
const intoShelter = (line, door, end) => [...resample([...line, door]), ...resample([door, end]).slice(1)];

/**
 * The convoy's plan: `{ kind, from, to, points, length, shelter, pads, clear }`: `points` its road ROAD_STEP apart from its
 * start (by site or district `from`) to its end INSIDE its shelter (by `to`), `length` along it, `pads` the ground
 * levelled under its shelter, and `clear` the circles the props, landmark and ruins keep out of (`reach` off its middle).
 */
function finishRoad(kind, from, to, points, length, shelter, reach) {
  const pad = { x: shelter.x, z: shelter.z, radius: shelter.length / 2 + 4, rim: SHELTER_PAD.rim, level: shelter.level };
  const clear = [
    ...points.filter((_, i) => i % 4 === 0).map((p) => ({ x: p.x, z: p.z, r: reach })),
    { x: shelter.x, z: shelter.z, r: Math.hypot(shelter.length / 2, shelter.half) + 6 },
  ];
  return { kind, from, to, points, length, shelter, pads: [pad], clear };
}

// ---- A city: a train along the avenues, from one district to a terminal by another ----

/**
 * The train of a city among `districts`: along the avenues' middles (every CITY_BLOCK each way) out of every
 * district's clearing, from the crossing nearest one district to a terminal on an avenue by another, its corners
 * turned on arcs; the first pair (in an order from the seed) that it joins, or null.
 */
function cityRail(terrain, seed, districts) {
  const r = createRng(seed).fork('convoy rail');
  const clear = districts.flatMap(districtClear), N = Math.floor(CITY_EDGE / CITY_BLOCK);
  const at = (i, j) => ({ x: i * CITY_BLOCK, z: j * CITY_BLOCK });
  const free = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= CITY_EDGE && clear.every((c) => Math.hypot(p.x - c.x, p.z - c.z) >= c.r + CITY_GAP);
  const nodeOpen = (i, j) => Math.abs(i) <= N && Math.abs(j) <= N && free(at(i, j));
  const edges = new Map();
  const edgeOpen = (i, j, di, dj) => {
    const k = `${i},${j},${di},${dj}`;
    if (!edges.has(k)) {
      edges.set(k, nodeOpen(i, j) && nodeOpen(i + di, j + dj)
        && Array.from({ length: 15 }, (_, n) => ({ x: (i + (di * (n + 1)) / 16) * CITY_BLOCK, z: (j + (dj * (n + 1)) / 16) * CITY_BLOCK })).every(free));
    }
    return edges.get(k);
  };
  const nearest = (p) => {
    const out = [];
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) if (nodeOpen(i, j)) out.push({ i, j, ...at(i, j) });
    return out.sort((a, b) => flat(a, p) - flat(b, p));
  };
  const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const pairs = [];
  for (let a = 0; a < districts.length; a++) for (let b = 0; b < districts.length; b++) if (a !== b) pairs.push([a, b]);
  for (let k = pairs.length - 1; k > 0; k--) {
    const j = r.int(0, k);
    [pairs[k], pairs[j]] = [pairs[j], pairs[k]];
  }
  for (const [a, b] of pairs) {
    const from = nearest(districts[a]).find((n) => WAYS.some(([di, dj]) => edgeOpen(n.i, n.j, di, dj)));
    if (!from) continue;
    for (const c of nearest(districts[b]).slice(0, ENDS)) {
      if ((c.i === from.i && c.j === from.j) || (Math.abs(c.i - from.i) + Math.abs(c.j - from.j)) * CITY_BLOCK > ROUTE[1]) continue;
      for (const [di, dj] of WAYS) {
        const p = { i: c.i - di, j: c.j - dj };
        if (!edgeOpen(c.i, c.j, di, dj) || !edgeOpen(p.i, p.j, di, dj)) continue;
        const blocked = new Set([`${c.i},${c.j}`, `${c.i + di},${c.j + dj}`]);
        const nodes = avenuePath(from, p, (i, j, si, sj) => !blocked.has(`${i + si},${j + sj}`) && edgeOpen(i, j, si, sj), WAYS, N);
        if (!nodes) continue;
        const dir = { x: di, z: dj }, door = { x: c.x + di * TERMINAL, z: c.z + dj * TERMINAL };
        const shelter = {
          kind: 'hangar', x: door.x + (di * SHELTERS.hangar.length) / 2, z: door.z + (dj * SHELTERS.hangar.length) / 2, yaw: Math.atan2(dj, di),
          door, level: terrain.heightAt(door.x + (di * SHELTERS.hangar.length) / 2, door.z + (dj * SHELTERS.hangar.length) / 2), ...SHELTERS.hangar,
        };
        const end = { x: door.x + dir.x * INSIDE, z: door.z + dir.z * INSIDE };
        const points = intoShelter(roundCorners([...nodes.map((n) => at(n.i, n.j)), at(c.i, c.j), door], FILLET), door, end);
        const length = roadLength(points);
        if (length < ROUTE[0] || length > ROUTE[1]) continue;
        return finishRoad('train', a, b, points, length, shelter, 12);
      }
    }
  }
  return null;
}

/**
 * The cheapest way along the avenues from crossing `from` to `to` (Dijkstra over crossing and heading, a turn costing
 * CITY_TURN), each step one block along an avenue `step(i, j, di, dj)` lets it take: the crossings in order, or null.
 */
function avenuePath(from, to, step, ways, N) {
  const W = 2 * N + 1, key = (i, j, w) => ((i + N) * W + (j + N)) * 5 + w; // heading 4: none yet (the start)
  const cost = new Map([[key(from.i, from.j, 4), 0]]), came = new Map(), done = new Set(), frontier = [[0, key(from.i, from.j, 4)]];
  for (;;) {
    if (!frontier.length) return null;
    let m = 0;
    for (let n = 1; n < frontier.length; n++) if (frontier[n][0] < frontier[m][0]) m = n;
    const [c, k] = frontier[m];
    frontier[m] = frontier[frontier.length - 1];
    frontier.pop();
    if (done.has(k)) continue;
    done.add(k);
    const w = k % 5, cell = (k - w) / 5, i = Math.floor(cell / W) - N, j = (cell % W) - N;
    if (i === to.i && j === to.j) {
      const out = [];
      for (let q = k; q !== undefined; q = came.get(q)) {
        const qc = (q - (q % 5)) / 5;
        out.unshift({ i: Math.floor(qc / W) - N, j: (qc % W) - N });
      }
      return out;
    }
    ways.forEach(([di, dj], nw) => {
      if (w !== 4 && (nw + 2) % 4 === w) return; // never back the way it came
      if (!step(i, j, di, dj)) return;
      const nk = key(i + di, j + dj, nw), nc = c + CITY_BLOCK + (w !== 4 && nw !== w ? CITY_TURN : 0);
      if (nc < (cost.get(nk) ?? Infinity)) { cost.set(nk, nc); came.set(nk, k); frontier.push([nc, nk]); }
    });
  }
}

/** A line along the avenues with each corner turned on a curve `back` along each side of it. */
function roundCorners(pts, back) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], v = pts[i], b = pts[i + 1], u1 = unit(v, a), u2 = unit(v, b);
    if (Math.abs(u1.x * u2.z - u1.z * u2.x) < 1e-6) { out.push(v); continue; } // straight on
    const p = { x: v.x + u1.x * back, z: v.z + u1.z * back }, q = { x: v.x + u2.x * back, z: v.z + u2.z * back };
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, s = 1 - t; // a quadratic curve from p to q, pulled toward the corner
      out.push({ x: s * s * p.x + 2 * s * t * v.x + t * t * q.x, z: s * s * p.z + 2 * s * t * v.z + t * t * q.z });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * The spheres a shelter (see shelterAt) is solid with, as [{ pos: [x, y, z], radius }], fitted to the shape
 * render/convoy.js draws for it: a row along its spine, from just behind its door to its back.
 */
export function shelterSpheres({ x, z, yaw, level, half, length, height }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), r = Math.min(half, height) * 0.9, out = [];
  for (let d = -length / 2 + r; d <= length / 2 - r * 0.5; d += r * 0.8) out.push({ pos: [x + c * d, level + r * 0.55, z + s * d], radius: r });
  return out;
}
