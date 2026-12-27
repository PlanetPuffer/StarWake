// A city's traffic (docs/superpowers/specs/2026-12-07-city-look-design.md §6 and "Built: traffic you can shoot down"): the lanes and the
// craft on them, the shuttles' ways up and the rounds of the freight liners and airships. Where each of them is follows from the
// seed and the time alone (src/sim/citytraffic.js says where, and what has become of it); the drawing reads the same plan.
import { createRng } from '../core/rng.js';
import { CITY_BLOCK, HEART, OUTSKIRTS, hoodAt, planCity } from './city.js';
import { shelterSpheres } from './convoys.js';

export const CLEAR = Object.freeze({ solid: 15, dome: 20, target: 80, plume: 100, beam: 200 });
export const CRAFT = 480; // on the lanes and off the pads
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

export const smooth = (a, b, x) => {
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
function obstructions(solids, domes, keeps) {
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
  for (const d of domes) add(d.x, d.y, d.z, d.radius + CLEAR.dome + SAFE);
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
function planLanes(sim, plan, blocked, r) {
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
  for (let i = 0; out.length < CRAFT; i++) {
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

/** The freight liners and airships: how many go round; how high over the city's mean ground; how many blocks a side of its round is; how fast; how far it keeps from all that is solid, beyond its own size; how far from a target's ground. */
export const ROUNDS = Object.freeze({
  liners: { of: 5, high: [95, 210], blocks: [3, 8], speed: 11, clear: 5, off: 60 },
  airships: { of: 3, high: [70, 150], blocks: [2, 4], speed: 5, clear: 5, off: 60 },
});
/** Half a liner's and an airship's length and width, its height over its middle and depth under it, as it is drawn (render/planetlife/worldbodies.js). */
export const LINER = Object.freeze({ long: 31, wide: 9.5, up: 8.5, down: 6 }), AIRSHIP = Object.freeze({ long: 17, wide: 6.6, up: 7, down: 8 });
const TURN = 70, ARC = (Math.PI / 2) * TURN, LOOK = 12, MIDDLE = 900, TRIES = 120; // a round's corners; how finely it is looked along; how far out its middle may be; how many are tried for all of them

/** Where `s` along the round `{ x, z, w, d, way }` is (half its sides, 1 or -1 round it), and which way it goes there, in `out`. */
export function along(round, s, out) {
  const { x, z, w, d, way } = round, long = lengthOf(round);
  let q = ((s % long) + long) % long;
  for (let k = 0; k < 4; k++) {
    const c = k === 0 ? 1 : k === 2 ? -1 : 0, e = k === 1 ? 1 : k === 3 ? -1 : 0, straight = 2 * ((k % 2 ? w : d) - TURN); // out from the middle on this side; it runs a quarter turn on from there
    if (q <= straight) { const t = q - straight / 2; out.x = x + c * w - e * t; out.z = z + e * d + c * t; out.fx = -e * way; out.fz = c * way; break; }
    q -= straight;
    if (q <= ARC || k === 3) { const u = Math.min(q, ARC) / TURN, co = Math.cos(u), si = Math.sin(u), ox = c * co - e * si, oz = e * co + c * si; out.x = x + (c - e) * (w - TURN) + ox * TURN; out.z = z + (c + e) * (d - TURN) + oz * TURN; out.fx = -oz * way; out.fz = ox * way; break; }
    q -= ARC;
  }
  return out;
}
export const lengthOf = ({ w, d }) => 4 * (w + d) - 8 * TURN + 2 * Math.PI * TURN;

/**
 * The rounds the liners and airships go on for good, `{ kind, x, z, w, d, way, y, speed, from, hue }` each: closed ways over the avenues, each looked
 * along whole first, clear of every building and dome, of the targets' ground and of one another.
 */
function planRounds({ seed, terrain, clearings, domes }, solids) {
  const rng = createRng(seed).fork('over the city'), rounds = [], p = {}, inSolid = nearSolids(solids);
  const fought = (x, z, off) => terrain.pads.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + off) || clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + off / 2);
  const share = (kind) => rounds.filter((o) => o.kind === kind).length / ROUNDS[kind].of;
  for (let t = 0; t < TRIES; t++) {
    const kind = share('airships') < share('liners') ? 'airships' : 'liners', spec = ROUNDS[kind], size = kind === 'liners' ? LINER : AIRSHIP;
    if (share(kind) === 1) break;
    const [w, d] = [0, 1].map(() => (rng.int(...spec.blocks) * CITY_BLOCK) / 2), line = (half) => Math.round(rng.range(-MIDDLE, MIDDLE) / CITY_BLOCK) * CITY_BLOCK + half; // (its sides over the avenues)
    const round = { x: line(w), z: line(d), w, d, way: rng.next() < 0.5 ? 1 : -1, y: terrain.mean + rng.range(...spec.high), speed: spec.speed * rng.range(0.85, 1.15), kind };
    const wide = Math.max(size.wide, size.up, size.down) + spec.clear, long = lengthOf(round);
    let clear = rounds.every((o) => Math.abs(o.y - round.y) > 22 || Math.abs(o.x - round.x) > o.w + w + 30 || Math.abs(o.z - round.z) > o.d + d + 30);
    for (let s = 0; clear && s < long; s += LOOK) {
      along(round, s, p);
      clear = !fought(p.x, p.z, spec.off) && !inSolid(p.x, round.y, p.z, wide) && !domes.some((o) => Math.hypot(o.x - p.x, o.y - round.y, o.z - p.z) < o.radius + wide);
    }
    if (!clear) continue;
    rounds.push(Object.assign(round, { from: rng.range(0, long), hue: rounds.length }));
  }
  return rounds;
}

/** `(x, y, z, pad)`: whether that point is within `pad` (24 at most) of a solid sphere, as roughly as a building is drawn. */
function nearSolids(solids) {
  const CELL = 80, MOST = 24, cells = new Map(), rough = (r) => r * 1.15 + 2;
  for (const s of solids) {
    const r = rough(s[3]) + MOST;
    for (let i = Math.floor((s[0] - r) / CELL); i <= Math.floor((s[0] + r) / CELL); i++) for (let j = Math.floor((s[2] - r) / CELL); j <= Math.floor((s[2] + r) / CELL); j++) {
      const key = i * 4096 + j;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(s);
    }
  }
  return (x, y, z, pad) => (cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []).some(([sx, sy, sz, r]) => {
    const dx = x - sx, dy = y - sy, dz = z - sz, far = rough(r) + pad;
    return dx * dx + dy * dy + dz * dz < far * far;
  });
}

/**
 * What the plan is made from, as `sim`'s city stands when it is built: the plan is the same whenever it is asked for, whatever
 * has been shot down or driven off by then.
 */
export const trafficGround = (sim) => ({
  seed: sim.seed, terrain: sim.terrain, props: sim.props, rails: sim.rails, landmark: sim.landmark, keeps: keepsOf(sim), clearings: [...sim.clearings],
  domes: (sim.domes ?? []).map(({ center: { x, y, z }, radius }) => ({ x, y, z, radius })), solids: () => solidsOf(sim),
});

/** The traffic over a city's `ground` (trafficGround): `lanes`, `shuttles`, `craft` (CRAFT of them, the shuttles first, any first part of them spread over the city alike) and `rounds`. */
export function planTraffic(ground) {
  const { terrain, landmark: l, domes, keeps } = ground, solids = ground.solids(), r = createRng(ground.seed).fork('city life');
  const blocked = obstructions(solids, domes, keeps);
  // No lane inside a landmark, solid or not: the bowl is open over a crossing.
  const top = l && terrain.surfaceAt(l.x, l.z) + l.height;
  const lanes = planLanes(ground, planCity(ground.seed), (x, y, z) => (l && y < top && Math.hypot(x - l.x, z - l.z) < l.reach) || blocked(x, y, z), r.fork('lanes'));
  const shuttles = planShuttles(ground, blocked, r.fork('shuttles'));
  return { lanes, shuttles, craft: planCraft(lanes, shuttles, r.fork('craft')), rounds: planRounds(ground, solids) };
}
