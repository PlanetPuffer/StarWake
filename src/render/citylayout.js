// Where a city's life goes (docs/superpowers/specs/2026-12-07-city-look-design.md §6, §8): the traffic's lanes and the
// shuttles' ways up, every city light, the stacks that steam and the searchlights' roofs. Plain data, planned once from
// what the sim has built (its buildings' spheres, domes, targets, rail) and read only, on the stream
// `createRng(seed).fork('city life')`, so the same city always looks the same. citylife.js draws it.
import { createRng } from '../core/rng.js';
import { CITY_BLOCK, HEART, OUTSKIRTS, hoodAt, planCity } from '../gen/city.js';
import { shelterSpheres } from '../gen/convoys.js';
import { NECK } from '../gen/formations.js';

export const CLEAR = Object.freeze({ solid: 15, dome: 20, target: 80, plume: 100, beam: 200 });
export const COUNTS = Object.freeze({
  high: Object.freeze({ craft: 480, lights: 6000, stacks: 40, puffs: 16 }),
  low: Object.freeze({ craft: 160, lights: 3000, puffs: 6 }),
});
export const KINDS = Object.freeze({ lamp: 0, air: 1, strobe: 2, pad: 3, rail: 4, work: 5 });

const HALF = 1920;          // lanes run inside this each way, on the avenues at its multiples of CITY_BLOCK
const SHORTEST = 120, LONGEST = 1600;
const BEND = 8;             // a lane follows its ground to within this
const STEP = 4;             // how finely a lane is tried against what it must keep clear of
const SAFE = 0.2;           // …and how much further off than asked, for what falls between two tries
const LEVELS = [28, 45], OVER_RAIL = [25, 42], ACROSS = 3;
const SKY = [110, 160], DIAGONAL = [180, 220], DIAGONALS = 6;
// Downtown is where the fight starts and the eye rests, so it takes more than the spec's 3.
const WEIGHT = { downtown: 7, residential: 2, spaceport: 1, industrial: 0.5 };
// Every third avenue is a thoroughfare and takes most of its traffic: spread alike over them all it reads as empty.
const MAIN = 6, SIDE = 0.5;
const SPEED = { avenue: [26, 46], sky: [55, 80] };
export const SHUTTLE = Object.freeze({ most: 2, period: 30, top: 300 });
const LAMP = { every: 40, out: 18, up: 9, reach: 1760, keep: 40 };
const TALL = 100;
const PLUME = { rise: 120, drift: 54 }; // how far a plume climbs, and is carried down the wind at most
const BEAMS = [4, 6], BEAM_APART = 260;

const flat = (ax, az, bx, bz) => Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2); // hypot is slow, and this is asked a million times
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const at = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);

/** Every solid sphere the sim has over the city, `[x, y, z, radius]`. */
export function solidsOf(sim) {
  const spheres = [
    ...sim.props.flatMap((p) => p.spheres), ...(sim.stands ?? []).flatMap((p) => p.spheres), ...(sim.landmark?.spheres ?? []),
    ...(sim.structures ?? []).flatMap((s) => s.spheres), ...(sim.convoy ? shelterSpheres(sim.convoy.plan.shelter) : []),
  ];
  return spheres.map((s) => [...at(s.pos), s.radius]);
}

/** The places traffic, plumes and lamps keep their distance from: the required targets, the generators and a convoy's road. */
export function keepsOf(sim) {
  return [
    ...sim.enemies.filter((e) => e.required || e.role === 'generator').map((e) => at(e.flight.position)),
    ...(sim.convoy?.plan.points ?? []).map((p) => [p.x, p.y ?? sim.terrain.heightAt(p.x, p.z), p.z]),
  ];
}

/** `blocked(x, y, z)`: whether that point is too near a solid sphere, in a dome or too near a target. */
export function obstructions(solids, domes, keeps) {
  const CELL = 80, cells = new Map();
  const add = (x, y, z, r) => {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const key = i * 4096 + j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(x, y, z, r);
      }
    }
  };
  for (const [x, y, z, r] of solids) add(x, y, z, r + CLEAR.solid + SAFE);
  for (const d of domes) add(d.center.x, d.center.y, d.center.z, d.radius + CLEAR.dome + SAFE);
  for (const [x, y, z] of keeps) add(x, y, z, CLEAR.target + SAFE);
  return (x, y, z) => {
    const list = cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (!list) return false;
    for (let k = 0; k < list.length; k += 4) {
      const dx = x - list[k], dy = y - list[k + 1], dz = z - list[k + 2];
      if (dx * dx + dy * dy + dz * dz < list[k + 3] * list[k + 3]) return true;
    }
    return false;
  };
}

/** The stretches of the straight run a → b clear of `blocked`, those under SHORTEST dropped, long ones cut in LONGEST. */
function clearRuns(a, b, blocked) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(long / STEP), out = [];
  const point = (k) => [0, 1, 2].map((i) => a[i] + ((b[i] - a[i]) * k) / n);
  let from = null;
  for (let k = 0; k <= n + 1; k++) {
    const open = k <= n && !blocked(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n);
    if (open && from === null) from = k;
    if (open || from === null) continue;
    const reach = ((k - 1 - from) * long) / n, parts = Math.ceil(reach / LONGEST);
    if (reach >= SHORTEST) {
      for (let i = 0; i < parts; i++) out.push([point(from + ((k - 1 - from) * i) / parts), point(from + ((k - 1 - from) * (i + 1)) / parts)]);
    }
    from = null;
  }
  return out;
}

/** The deck's top over (x, z), where a rail line runs within a few units; else null. */
function railUnder(rails) {
  const CELL = 80, NEAR = 10, cells = new Map();
  for (const { deck } of rails?.lines ?? []) {
    for (let n = 1; n < deck.length; n++) {
      const a = deck[n - 1], b = deck[n];
      for (let i = Math.floor((Math.min(a.x, b.x) - NEAR) / CELL); i <= Math.floor((Math.max(a.x, b.x) + NEAR) / CELL); i++) {
        for (let j = Math.floor((Math.min(a.z, b.z) - NEAR) / CELL); j <= Math.floor((Math.max(a.z, b.z) + NEAR) / CELL); j++) {
          const key = i * 4096 + j;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push([a, b]);
        }
      }
    }
  }
  return (x, z) => {
    let top = null;
    for (const [a, b] of cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []) {
      const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.abs(x - a.x - dx * t) < NEAR && Math.abs(z - a.z - dz * t) < NEAR) top = Math.max(top ?? -Infinity, a.y + (b.y - a.y) * t);
    }
    return top;
  };
}

/** The straight pieces that follow `points` ([x, y, z], evenly spaced) to within BEND. */
function chords(points) {
  const out = [];
  for (let i = 0; i < points.length - 1;) {
    let j = i + 1;
    for (let next = j + 1; next < points.length; next++) {
      let fits = true;
      for (let k = i + 1; k < next && fits; k++) fits = Math.abs(points[i][1] + ((points[next][1] - points[i][1]) * (k - i)) / (next - i) - points[k][1]) <= BEND;
      if (!fits || (next - i) * 16 > LONGEST) break;
      j = next;
    }
    out.push([points[i], points[j]]);
    i = j;
  }
  return out;
}

/** How busy the air is over (x, z): by the neighbourhood, thinning with the city. */
function busyness(plan) {
  const hoods = new Map(); // by block: the lanes ask of each many times
  return (x, z) => {
    const i = Math.floor(x / CITY_BLOCK), j = Math.floor(z / CITY_BLOCK), key = i * 4096 + j;
    if (!hoods.has(key)) hoods.set(key, hoodAt(plan, i, j, { chance: () => false }));
    const hood = hoods.get(key), built = hood === 'spaceport' ? 1 : 1 - smooth(HEART, OUTSKIRTS, Math.max(Math.abs(x), Math.abs(z)));
    return { hood, weight: WEIGHT[hood] * (0.03 + 0.97 * built) };
  };
}

/** A lane from `a` to `b`, weighted by what lies under it. */
function lane(busyAt, r, kind, a, b, main = 1) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(long / 80);
  let weight = 0, works = 0;
  for (let k = 0; k <= n; k++) {
    const busy = busyAt(a[0] + ((b[0] - a[0]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n);
    weight += busy.weight;
    if (busy.hood === 'industrial' || busy.hood === 'spaceport') works++;
  }
  return { kind, a, b, long, weight: (main * long * weight) / (n + 1), works: works / (n + 1), speed: r.range(...SPEED[kind === 'avenue' ? 'avenue' : 'sky']) };
}

/** The traffic's lanes: along the avenues at two heights each way, over every third one high up, and across downtown. */
export function planLanes(sim, plan, blocked, r) {
  const { terrain } = sim, rail = railUnder(sim.rails), busyAt = busyness(plan), lanes = [];
  const last = Math.floor(HALF / CITY_BLOCK);
  const add = (kind, a, b, dir, main) => {
    for (const [p, q] of clearRuns(a, b, blocked)) lanes.push(lane(busyAt, r, kind, dir > 0 ? p : q, dir > 0 ? q : p, main));
  };
  for (const alongX of [false, true]) {
    for (let k = -last; k <= last; k++) {
      const line = k * CITY_BLOCK;
      // The ground (or the deck) along the avenue's middle, the same under all four of its lanes.
      const under = [];
      for (let t = -HALF; t <= HALF; t += 16) {
        const x = alongX ? t : line, z = alongX ? line : t, deck = rail(x, z);
        under.push({ t, y: deck ?? terrain.heightAt(x, z), up: deck === null ? LEVELS : OVER_RAIL });
      }
      for (const dir of [1, -1]) {
        const off = line + dir * ACROSS;
        for (const level of [0, 1]) {
          const points = under.map(({ t, y, up }) => [alongX ? t : off, y + up[level], alongX ? off : t]);
          for (const [a, b] of chords(points)) add('avenue', a, b, dir, k % 3 === 0 ? MAIN : SIDE);
        }
      }
      if (k % 3 !== 0) continue;
      const y = terrain.mean + r.range(...SKY);
      for (const dir of [1, -1]) {
        const off = line + dir * 8, end = (t) => [alongX ? t : off, y + dir * 4, alongX ? off : t];
        add('sky', end(-HALF), end(HALF), dir);
      }
    }
  }
  const { downtown } = plan;
  for (let n = 0; n < DIAGONALS; n++) {
    const yaw = (n % 2 ? 1 : 3) * (Math.PI / 4) + r.range(-0.2, 0.2), y = terrain.mean + r.range(...DIAGONAL);
    const x = downtown.x + r.range(-0.5, 0.5) * downtown.radius, z = downtown.z + r.range(-0.5, 0.5) * downtown.radius;
    const dx = Math.cos(yaw) * downtown.radius, dz = Math.sin(yaw) * downtown.radius;
    add('diagonal', [x - dx, y, z - dz], [x + dx, y, z + dz], r.chance(0.5) ? 1 : -1);
  }
  return lanes;
}

/**
 * Where a shuttle is `u` (0 to 1) along its way from `a`, a pad, to `b`: up, then out. citylife.js's shader flies the
 * same curve.
 */
export function shuttleAt(a, b, u) {
  const rise = smooth(0, 0.45, u), out = Math.max(0, (u - 0.3) / 0.7) ** 1.5;
  return [a[0] + (b[0] - a[0]) * out, a[1] + (b[1] - a[1]) * rise, a[2] + (b[2] - a[2]) * out];
}

/** One or two ways up from empty pads of the spaceport and out, clear of everything solid. */
function planShuttles(sim, blocked, r) {
  const ships = new Set(sim.props.filter((p) => p.kind === 'parked ship').map((p) => `${p.x},${p.z}`));
  const pads = sim.props.filter((p) => p.kind === 'landing pad');
  const empty = [...pads.filter((p) => !ships.has(`${p.x},${p.z}`)), ...pads.filter((p) => ships.has(`${p.x},${p.z}`))];
  const out = [];
  for (const pad of empty) {
    if (out.length === SHUTTLE.most) break;
    // Off the pad's middle where a ship stands on it.
    const side = ships.has(`${pad.x},${pad.z}`) ? pad.size * 0.6 : 0;
    const turn = r.range(0, Math.PI * 2);
    for (let k = 0; k < 16; k++) {
      const yaw = turn + (k * Math.PI) / 8;
      const a = [pad.x + Math.cos(turn) * side, pad.y + pad.height + 20, pad.z + Math.sin(turn) * side];
      const b = [a[0] + Math.cos(yaw) * 900, sim.terrain.mean + SHUTTLE.top, a[2] + Math.sin(yaw) * 900];
      let open = true;
      for (let i = 0; i <= 300 && open; i++) open = !blocked(...shuttleAt(a, b, i / 300));
      if (!open) continue;
      out.push({ a, b });
      break;
    }
  }
  return out;
}

/** Every city light `{ pos, kind, phase }`: those on both qualities first, and `low`, how many of them low quality draws. */
function planLights(sim, plan, keeps, r) {
  const fixed = [];
  const add = (kind, x, y, z, phase = r.next()) => fixed.push({ kind: KINDS[kind], pos: [x, y, z], phase });
  for (const p of sim.props) {
    const top = p.y + p.height;
    if (p.kind === 'smokestack') add('strobe', p.x, top + 1.5, p.z);
    else if (p.shape === 'spire') add('strobe', p.x, top + 1, p.z);
    else if (p.kind === 'control tower' || (p.height > TALL && p.kind !== 'pier' && (p.shape === 'tower' || p.shape === 'stepped'))) add('air', p.x, top + 1.6, p.z);
    else if (p.shape === 'wedge' && p.height > TALL) { // at the high end of its roof
      const u = p.size - p.depth / 2;
      add('air', p.x + Math.cos(p.yaw) * u, top + 1.6, p.z + Math.sin(p.yaw) * u);
    } else if (p.kind === 'tank') add('work', p.x, top + 1, p.z);
    else if (p.kind === 'hangar') {
      for (const u of [-0.6, 0, 0.6]) add('work', p.x + Math.cos(p.yaw) * p.size * u, p.y + NECK * (p.depth / 2) + 1, p.z + Math.sin(p.yaw) * p.size * u);
    } else if (p.kind === 'landing pad') {
      const ring = p.size * 0.82, lift = Math.sqrt(p.round ** 2 - ring ** 2) - (p.round - p.height);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2; // over citydetail.js's housings
        add('pad', p.x + Math.cos(a) * ring, p.y + lift + 1.4, p.z + Math.sin(a) * ring, i / 12);
      }
    }
  }
  if (sim.landmark) {
    const [x, y, z, radius] = sim.landmark.spheres.map((s) => [...at(s.pos), s.radius]).reduce((a, b) => (b[1] + b[3] > a[1] + a[3] ? b : a));
    add('strobe', x, y + radius + 1, z);
  }
  for (const line of sim.rails?.lines ?? []) {
    let since = 0;
    for (let i = 1; i < line.deck.length; i++) {
      const a = line.deck[i - 1], b = line.deck[i], long = flat(a.x, a.z, b.x, b.z);
      for (let d = 30 - since; d <= long; d += 30) {
        const t = d / long;
        add('rail', a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 0.8, a.z + (b.z - a.z) * t);
      }
      since = (since + long) % 30;
    }
  }
  // Lamp heads down both edges of every built avenue, off the plots the streets stop at (see grounddetail.js).
  const plots = [...sim.terrain.pads.map((p) => [p.x, p.z, p.radius + p.rim / 2]), ...(sim.landmark ? [[sim.landmark.x, sim.landmark.z, sim.landmark.reach]] : [])];
  const lamps = [[], []], last = Math.floor(LAMP.reach / CITY_BLOCK);
  for (const alongX of [false, true]) {
    for (let k = -last; k <= last; k++) {
      for (const side of [-LAMP.out, LAMP.out]) {
        const off = k * CITY_BLOCK + side;
        for (let n = Math.ceil(-LAMP.reach / LAMP.every); n * LAMP.every + LAMP.every / 2 <= LAMP.reach; n++) {
          const t = n * LAMP.every + LAMP.every / 2, x = alongX ? t : off, z = alongX ? off : t;
          // At a corner the two avenues' lamps would stand side by side: only the one along z stays.
          if (alongX && Math.abs(t - Math.round(t / CITY_BLOCK) * CITY_BLOCK) <= LAMP.every / 2) continue;
          if (plots.some(([px, pz, pr]) => flat(x, z, px, pz) < pr) || keeps.some(([kx, , kz]) => flat(x, z, kx, kz) < LAMP.keep)) continue;
          lamps[n & 1].push({ kind: KINDS.lamp, pos: [x, sim.terrain.heightAt(x, z) + LAMP.up, z], phase: 0 });
        }
      }
    }
  }
  // Past the budget, the lamps kept are those round downtown, the works and the spaceport.
  const hubs = [[plan.downtown, 0], ...plan.centres.filter((c) => c.kind !== 'residential').map((c) => [c, 400])];
  const from = (l) => {
    let least = Infinity;
    for (const [h, penalty] of hubs) least = Math.min(least, Math.sqrt((l.pos[0] - h.x) ** 2 + (l.pos[2] - h.z) ** 2) + penalty);
    return least;
  };
  for (const list of lamps) list.splice(0, list.length, ...list.map((l) => [from(l), l]).sort((a, b) => a[0] - b[0]).map(([, l]) => l));
  // Low quality: every light but lamps, and lamps every 80. High: every 40.
  const sparse = lamps[0].slice(0, Math.max(0, COUNTS.low.lights - fixed.length));
  const rest = lamps[1].slice(0, Math.max(0, COUNTS.high.lights - fixed.length - sparse.length));
  return { list: [...fixed, ...sparse, ...rest].slice(0, COUNTS.high.lights), low: Math.min(COUNTS.low.lights, fixed.length + sparse.length) };
}

/** The tops of the stacks that steam, at most COUNTS.high.stacks, their plumes clear of every dome and generator. */
function planStacks(sim, keeps) {
  const carry = [Math.cos(sim.terrain.plan.wind) * PLUME.drift, Math.sin(sim.terrain.plan.wind) * PLUME.drift];
  const clear = (p) => [0, 0.25, 0.5, 0.75, 1].every((u) => {
    const x = p.x + carry[0] * u, z = p.z + carry[1] * u;
    return (sim.domes ?? []).every((d) => flat(x, z, d.center.x, d.center.z) >= d.radius + CLEAR.plume)
      && keeps.every(([kx, , kz]) => flat(x, z, kx, kz) >= CLEAR.plume);
  });
  return sim.props.filter((p) => p.kind === 'smokestack' && clear(p))
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, COUNTS.high.stacks)
    .map((p) => [p.x, p.y + p.height, p.z]);
}

/** Searchlights' feet: the tallest downtown roofs, well apart, and the spaceport's control tower, all far from the domes. */
function planBeams(sim, r) {
  const far = (p) => (sim.domes ?? []).every((d) => flat(p.x, p.z, d.center.x, d.center.z) >= d.radius + CLEAR.beam);
  const roof = (p) => p.shape === 'tower' || p.shape === 'stepped';
  const control = sim.props.filter((p) => p.kind === 'control tower' && far(p));
  const tall = sim.props.filter((p) => p.hood === 'downtown' && roof(p) && far(p)).sort((a, b) => b.height - a.height);
  const out = control.slice(0, 1), want = r.int(...BEAMS);
  for (const apart of [BEAM_APART, 80]) { // closer together where a city has not room for BEAMS[0]
    for (const p of tall) {
      if (out.length >= (apart === BEAM_APART ? want : BEAMS[0])) break;
      if (!out.includes(p) && out.every((o) => flat(o.x, o.z, p.x, p.z) >= apart)) out.push(p);
    }
  }
  return out.map((p) => ({ pos: [p.x, p.y + p.height + 1, p.z], bearing: r.range(0, Math.PI * 2), period: r.range(8, 14), phase: r.next() }));
}

/**
 * The life of `sim`'s city: `lanes` and `shuttles` for the traffic, `craft` (COUNTS.high.craft of them, the shuttles first,
 * any first part of them spread over the city alike), `lights`, the steaming `stacks` and the searchlights' `beams`.
 */
export function planLife(sim) {
  const r = createRng(sim.seed).fork('city life'), plan = planCity(sim.seed), keeps = keepsOf(sim);
  const blocked = obstructions(solidsOf(sim), sim.domes ?? [], keeps);
  // No lane inside a landmark, solid or not: the bowl is open over a crossing.
  const l = sim.landmark, top = l && sim.terrain.surfaceAt(l.x, l.z) + l.height;
  const lanes = planLanes(sim, plan, (x, y, z) => (l && y < top && Math.hypot(x - l.x, z - l.z) < l.reach) || blocked(x, y, z), r.fork('lanes'));
  const shuttles = planShuttles(sim, blocked, r.fork('shuttles'));
  return {
    lanes, shuttles,
    craft: planCraft(lanes, shuttles, r.fork('craft')),
    lights: planLights(sim, plan, keeps, r.fork('lights')),
    stacks: planStacks(sim, keeps),
    beams: planBeams(sim, r.fork('beams')),
  };
}

/** The variants of craft: a car, a hauler, a shuttle. */
export const VARIANT = Object.freeze({ car: 0, hauler: 1, shuttle: 2 });

/**
 * The craft, `{ a, b, phase, speed, variant, tint }`: the shuttles (`speed` its ways a second), then the traffic, each
 * on a lane by its weight (the golden ratio's steps, so any first part of the list is spread alike), spaced along it.
 */
function planCraft(lanes, shuttles, r) {
  const out = shuttles.map(({ a, b }, i) => ({ a, b, phase: i / SHUTTLE.most, speed: 1 / SHUTTLE.period, variant: VARIANT.shuttle, tint: r.next() }));
  if (!lanes.length) return out;
  const upTo = [];
  let sum = 0;
  for (const l of lanes) upTo.push(sum += l.weight);
  const count = new Array(lanes.length).fill(0), start = lanes.map(() => r.next());
  for (let i = 0; out.length < COUNTS.high.craft; i++) {
    const want = ((i * 0.6180339887) % 1) * sum;
    let lo = 0, hi = lanes.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (upTo[mid] < want) lo = mid + 1; else hi = mid; }
    const l = lanes[lo], nth = count[lo]++;
    out.push({
      a: l.a, b: l.b, speed: l.speed, tint: r.next(),
      phase: ((start[lo] + nth * 0.6180339887 + r.range(-0.03, 0.03)) % 1) * l.long,
      variant: r.chance(0.18 + 0.5 * l.works) ? VARIANT.hauler : VARIANT.car,
    });
  }
  return out;
}
