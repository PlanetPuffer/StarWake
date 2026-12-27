// Where a city's life goes (docs/superpowers/specs/2026-12-07-city-look-design.md §6, §8): every city light, the stacks that
// steam and the searchlights' roofs, beside its traffic, whose places are the sim's (gen/citytraffic.js, sim/citytraffic.js).
// Plain data, planned once from what the sim has built (its buildings, domes, targets, rail) and read only, on the stream
// `createRng(seed).fork('city life')`, so the same city always looks the same. citylife.js draws it.
import { createRng } from '../core/rng.js';
import { CITY_BLOCK, planCity } from '../gen/city.js';
import { CLEAR, keepsOf } from '../gen/citytraffic.js';
import { NECK } from '../gen/formations.js';

/** What each quality draws. `craft`: the traffic Low draws however far off it is; what is near you (NEAR, citylife.js) is all drawn on both. */
export const COUNTS = Object.freeze({
  high: Object.freeze({ lights: 6000, stacks: 40, puffs: 16 }),
  low: Object.freeze({ craft: 160, lights: 3000, puffs: 6 }),
});
export const KINDS = Object.freeze({ lamp: 0, air: 1, strobe: 2, pad: 3, rail: 4, work: 5 });

const LAMP = { every: 40, out: 18, up: 9, reach: 1760, keep: 40 };
const TALL = 100;
const PLUME = { rise: 120, drift: 54 }; // how far a plume climbs, and is carried down the wind at most
const BEAMS = [4, 6], BEAM_APART = 260;

const flat = (ax, az, bx, bz) => Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2); // hypot is slow, and this is asked a million times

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
    const [x, y, z, radius] = sim.landmark.spheres.map((s) => [...(Array.isArray(s.pos) ? s.pos : [s.pos.x, s.pos.y, s.pos.z]), s.radius]).reduce((a, b) => (b[1] + b[3] > a[1] + a[3] ? b : a));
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

/** The life of `sim`'s city beside its traffic: `lights`, the steaming `stacks` and the searchlights' `beams`. */
export function planLife(sim) {
  const r = createRng(sim.seed).fork('city life'), keeps = keepsOf(sim);
  return { lights: planLights(sim, planCity(sim.seed), keeps, r.fork('lights')), stacks: planStacks(sim, keeps), beams: planBeams(sim, r.fork('beams')) };
}
