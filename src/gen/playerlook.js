// The player's ship as it looks: one plan and one livery from the ship's seed, with what it is armed with. The sim
// flies it and the dock shows it, so the two can never disagree. A side's Colonel (see sim/ranks.js) flies in the
// side's dress paint with a personal marking: a look, nothing more. Flying for the Bloom, it wears the fusion look
// over its own hull (the creature expansion, §5; see fusion.js overgrow), from a draw of its own. Any of them carries a
// painted bar for each nemesis you have finished (sim/story.js).
import { createRng } from '../core/rng.js';
import { halfAt, planShip, topAt } from './shipplan.js';
import { part } from './parts.js';
import { markPaint, starwakePalette, wornPalette } from './palettes.js';
import { overgrow } from './fusion.js';

/**
 * A personal marking on `plan`'s hull, drawn by `rng` (the ship seed's own fork, so no other draw shifts): one or two
 * bands round the hull in the marking paint, each a little way either side of its middle and of its own width, so
 * every pilot's reads as theirs (a Colonel's, and each squadron mate's: see world.js addWingman). The plan is changed;
 * its size is not (the bands sit on the hull).
 */
export function markHull(plan, rng) {
  const hull = plan.parts.find((p) => p.kind === 'hull');
  const [, y, z] = hull.pos, L = hull.size[2];
  const bands = rng.int(1, 2), at = z + L * rng.range(-0.08, 0.08), gap = L * rng.range(0.05, 0.08), width = rng.range(0.12, 0.22);
  for (let k = 0; k < bands; k++) {
    const bz = at + k * gap, [hw, hh] = halfAt(hull, bz), t = Math.min(hw, hh) * width;
    plan.parts.push(part('stripe', 'ring', [2 * hw + t, 2 * hh + t, t], [0, y, bz], { material: 'mark' }));
  }
}

/** A bar's size, how far each is from the next, and the most there is room for. */
const BAR = Object.freeze({ wide: 0.44, tall: 0.05, deep: 0.09, apart: 0.2, most: 6 });
/** A wing with this much of it clear, front to back, takes them all at a size that reads. */
const ROOM = 0.8;

/** Where part `p` begins and ends along the ship at `x`: a plate's outline there, else its length as far as it is that wide. */
function chordAt(p, x) {
  const zs = [];
  if (p.outline) {
    p.outline.forEach(([ax, az], i) => {
      const [bx, bz] = p.outline[(i + 1) % p.outline.length], t = (x - p.pos[0] - ax) / (bx - ax);
      if (t >= 0 && t <= 1) zs.push(p.pos[2] + az + t * (bz - az));
    });
  } else {
    const [taper] = p.taper ?? [1], share = (2 * Math.abs(x - p.pos[0])) / p.size[0]; // of its width at the stern, where it is widest
    const from = share > taper ? (share - taper) / (1 - taper) : 0;
    zs.push(p.pos[2] + (from - 0.5) * p.size[2], p.pos[2] + p.size[2] / 2);
  }
  return [Math.min(...zs), Math.max(...zs)];
}

/** The longest stretch along part `on` of `plan`, `{ on, x, from, to }`, with room for a bar and nothing standing on it. */
function clearRow(plan, on) {
  const over = plan.parts.filter((p) => p !== on && p.kind !== 'greeble' && p.kind !== 'patch' && p.pos[1] + p.size[1] / 2 > on.pos[1] + on.size[1] / 2 + 0.03);
  let row = { on, x: 0, from: 0, to: 0 };
  const [inner, outer] = on.mirror ? [on.pos[0] - on.size[0] / 2 + BAR.wide / 2, on.pos[0] + on.size[0] / 2 - BAR.wide / 2] : [0, 0];
  for (let x = inner; x <= outer + 1e-9; x += 0.05) {
    const [a, b] = [x - BAR.wide / 2, x, x + BAR.wide / 2].map((at) => chordAt(on, at)).reduce(([a, b], [c, d]) => [Math.max(a, c), Math.min(b, d)]);
    const here = over.filter((p) => Math.abs(Math.abs(p.pos[0]) - x) < (p.size[0] + BAR.wide) / 2).map((p) => [p.pos[2] - p.size[2] / 2, p.pos[2] + p.size[2] / 2]).sort((p, q) => p[0] - q[0]);
    let from = a;
    for (const [near, far] of [...here, [b, b]]) {
      if (Math.min(near, b) - from > row.to - row.from) row = { on, x, from, to: Math.min(near, b) };
      from = Math.max(from, far);
    }
  }
  return row;
}

/**
 * `n` painted bars on `plan`, a row of them back along the left wing; where that has no ROOM clear (none, or the
 * Bloom's growth over it), wherever is longest clear, the top of the hull and its plates too. Nothing is drawn for
 * them, and the ship's size is as it was.
 */
function tally(plan, n) {
  const rows = (...kinds) => plan.parts.filter((p) => kinds.includes(p.kind)).map((p) => clearRow(plan, p));
  const longest = (list) => list.reduce((best, r) => (r.to - r.from > best.to - best.from ? r : best));
  const wings = rows('wing').filter((r) => r.to - r.from >= ROOM);
  const { on, x, from, to } = longest(wings.length > 0 ? wings : rows('wing', 'hull', 'armour', 'deck'));
  const apart = Math.min(BAR.apart, (to - from) / (BAR.most + 0.5)), deep = Math.min(BAR.deep, apart * 0.5);
  for (let k = 0; k < Math.min(n, BAR.most); k++) {
    const z = from + apart * (k + 0.75), top = on.outline ? on.pos[1] + on.size[1] / 2 : topAt(on, x, z);
    plan.parts.push(part('stripe', 'box', [BAR.wide, BAR.tall, deep], [-x, top + BAR.tall / 2 - 0.01, z], { material: 'bar' }));
  }
}

/**
 * `ship` as shipStats gives it (its `id`, `seed`, `side`, rank `perks` and `bars` are read: the livery is its side's)
 * carrying `loadout` (armed): `{ plan, palette }`.
 */
export function playerLook(ship, loadout) {
  const rng = createRng(ship.seed).fork('ship'); // the same ship in every sector: the plan's draws, then the livery's
  const built = planShip(rng, ship.id, null, ship.turrets || ship.rack ? { ...loadout, turrets: ship.turrets, rack: ship.rack } : loadout); // the Ironclad's mounts are its turrets', the Grafter's its stolen guns'
  const { dress } = ship.perks;
  if (dress) markHull(built, createRng(ship.seed).fork('marking'));
  if (built.fitted) built.fitted.extra = ship.secondaries?.charges ?? 0; // Deep racks' rounds, or the fewer of Spare parts
  const plan = ship.side === 'bloom' && ship.id !== 'grafter' && ship.id !== 'starwake' ? overgrow(built, createRng(ship.seed).fork('overgrowth')) : built;
  if (ship.bars > 0) tally(plan, ship.bars);
  if (ship.id === 'starwake') return { plan, palette: { ...starwakePalette(ship.side), mark: markPaint(ship.side) } }; // there is one, in one paint a side, and what is grown on it is its own
  return { plan, palette: wornPalette(rng, ship.side, false, dress) };
}
