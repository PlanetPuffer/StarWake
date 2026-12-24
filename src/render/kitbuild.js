// A kit ship's geometry from its plan: the hull of its design (gen/shipkit/ships.js), its weapons and their rounds
// (arsenal.js), its shield and modules (gen/hardware.js), the Bloom's growth and its kill bars. Kept by all that shapes
// it, so ships alike share one; built at once, or a slice at a time (`want`, `buildSlices`) so that a ship arriving
// mid-fight does not hitch the frame.
import { Sphere, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { DRAW, overgrow } from '../gen/shipkit/ships.js';
import { createKit } from '../gen/shipkit/kit.js';
import { arm } from '../gen/shipkit/arsenal.js';
import { spotsOn } from '../gen/shipkit/spots.js';
import { KIT_DESIGNS } from '../gen/shipkit/fit.js';
import { hardwareParts } from '../gen/hardware.js';
import { ROLE_RADIUS, planShip } from '../gen/shipplan.js';
import { mateShip } from '../sim/squadron.js';
import { kitLoadout } from '../sim/kits.js';
import { statsFor } from '../sim/arsenal.js';
import { flameReach, flamesOf } from './kitflames.js';
import { partGeometries } from './partgeometry.js';

/** Whether `plan`'s ship is drawn from the kit. */
export const isKitPlan = (plan) => KIT_DESIGNS.includes(plan.design) && Boolean(plan.fitted);

/** How many units of the world one unit of `plan`'s kit ship is: each is drawn at the middle of its role's radius. */
export const kitScale = (plan) => (2 * plan.radius) / (ROLE_RADIUS[plan.design][0] + ROLE_RADIUS[plan.design][1]);

/** All that shapes `plan`'s kit ship, as `{ id, primary, secondaries: [{ id, charges }], shield, modules, turrets, growth, bars, mounts }`. */
export function specOf(plan) {
  const { primary, secondaries, shield, modules, turrets, extra = 0 } = plan.fitted;
  return {
    id: plan.design, primary, shield, modules, turrets: plan.design === 'ironclad' ? turrets : 0,
    secondaries: secondaries.map((s) => s && { id: s.id, charges: Math.max(1, statsFor(s.id, s.level).charges + extra) }),
    // Grown over (a Bloom wing's, or a fusion): where is drawn from the hull, the same for every such ship of a design.
    growth: plan.design !== 'grafter' && plan.parts.some((p) => p.material === 'flesh'), // (a Grafter's is its own, drawn with it)
    bars: plan.parts.filter((p) => p.material === 'bar').length,
    // The Ironclad's turrets and the Grafter's knots stand at the plan's pivots, in the kit ship's own units.
    mounts: plan.pivots ? plan.pivots.map((p) => p.at.map((v) => Math.round((v / kitScale(plan)) * 50) / 50)) : null,
  };
}

/** Where each of `plan`'s kit ship's slots is, for its labels (`{ primary, 'secondary-1', shield, 'module-1'… }`), in the plan's units. */
export function anchorsOf(plan) {
  const scale = kitScale(plan);
  return Object.fromEntries(Object.entries(get(specOf(plan), true).anchors).map(([slot, at]) => [slot, at.map((v) => v * scale)]));
}

/** Where a marking's bands go on `plan`'s kit ship, as the shader reads them (kitship.js uBand): [z, half width, z, half width]. */
export function bandsOf(plan, band) {
  const hull = plan.parts.find((p) => p.kind === 'hull');
  const at = plan.parts.filter((p) => p.material === 'mark').map((p) => [band.z + ((p.pos[2] - hull.pos[2]) / hull.size[2]) * band.len * 1.5, 0.07]);
  return [...(at[0] ?? [0, 0]), ...(at[1] ?? [0, 0])];
}

const PAINT_OF = { glow: 'lamp', droneHull: 'body', droneGlow: 'lamp' };
const DRONE = new Set(['droneHull', 'droneGlow']);

/** `spec`'s shield and modules drawn on the hardpoints of `made`, each slot's triangles told to `run`. A docked drone can leave its cradle. */
function hardware(k, made, spec, run) {
  if (!spec.shield && spec.modules.length === 0) return;
  const { parts } = hardwareParts({ ...made.hardpoints, guns: [], secondary: [] }, { shield: spec.shield && { id: spec.shield }, modules: spec.modules.map((id) => id && { id }), moduleSlots: spec.modules.length });
  const draw = (p) => { for (const g of partGeometries(p)) { k.other(g, PAINT_OF[p.material] ?? p.material); g.dispose(); } };
  for (const slot of new Set(parts.map((p) => p.slot))) run(slot, () => {
    const mine = parts.filter((p) => p.slot === slot), drone = mine.filter((p) => DRONE.has(p.material));
    mine.filter((p) => !DRONE.has(p.material)).forEach(draw);
    if (drone.length > 0) k.move(made.hardpoints.module[0].at, () => ({}), () => drone.forEach(draw), { name: 'drone' });
  });
}

/** The mouths of `made`'s guns with its own motion at `act`, in the ship's own units. */
const mouthsOf = (made, act) => made.guns.map(({ at }) => made.mouthAt?.(act) ?? at).flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]));

/**
 * Builds `spec`'s ship, the fine one or the far one, a slice at a time; returns `{ geometry, flames, parts, engines,
 * ranges, anchors, muzzles, act, flame, band, night }`: `ranges` the triangles [from, to) of the hull and of each slot (`primary`,
 * `secondary-1`, `shield`, `module-1`…, `bars`), `anchors` where each slot's labels point,
 * `muzzles(act)` where its shots leave, `act` where its own motion rests.
 */
function* build(spec, fine) {
  const k = createKit({ fine }), made = DRAW[spec.id](k, { turrets: spec.turrets, mounts: spec.mounts }), ranges = {};
  const run = (slot, draw) => { const from = k.size(); draw(); (ranges[slot] ??= []).push([from, k.size()]); };
  ranges.hull = [[0, k.size()]];
  yield;
  if (spec.growth) {
    const rng = createRng(5).fork(`growth ${spec.id}`), bare = k.finish({ shade: false });
    const spots = spotsOn(bare, rng, { count: 7, apart: 0.8, faces: (n) => n.y > 0.5, clear: [...made.guns.map(({ at: [x, y, z], u }) => ({ at: [x, y, z + u], u })), ...made.secondary, ...(made.clear ?? [])] });
    bare.dispose();
    run('hull', () => overgrow(k, spots, rng));
    yield;
  }
  arm(k, made, spec, run);
  yield;
  hardware(k, made, spec, run);
  if (spec.bars > 0) run('bars', () => { for (let n = 0; n < spec.bars; n++) made.bar(n); });
  yield;
  const geometry = yield* k.finishSteps();
  // Round all of it wherever its parts stand (its sphere, at the scale it is drawn: kitScale), so a ship out of view is not drawn.
  const [least, most] = ROLE_RADIUS[spec.id], middle = (least + most) / 2;
  geometry.boundingSphere = new Sphere(new Vector3(), middle);
  const flames = flamesOf(k.engines, { fine, reach: flameReach(k.engines, k.parts, { flame: made.flame, radius: most, scale: least / middle }) });
  const { hardpoints } = made;
  const [{ at: [x, y, z], u }] = made.guns;
  const anchors = { primary: [x, y, z + u] }; // along the gun, behind its mouth
  made.secondary.slice(0, spec.secondaries.length).forEach((seat, i) => { anchors[`secondary-${i + 1}`] = seat.at; });
  if (spec.shield) anchors.shield = hardpoints.shield.tip;
  spec.modules.forEach((_, i) => { anchors[`module-${i + 1}`] = hardpoints.module[i].at; });
  return { users: 0, geometry, flames, parts: k.parts, ranges, anchors, muzzles: made.mouthAt ? (act) => mouthsOf(made, act) : ((still) => () => still)(mouthsOf(made)), act: made.act ?? 0, flame: made.flame, band: made.band, night: made.night };
}

const KEPT = 24; // ships kept, near and far counted each; more while more than that are drawn
const kept = new Map(); // by key, the least lately asked for first
const wanted = new Map(); // by key: `{ steps }`, a build under way or waiting

const isFar = (key) => key.startsWith('far');
const keyOf = (spec, fine) => `${fine ? 'near' : 'far'} ${JSON.stringify(spec)}`;

function keep(key, built) {
  kept.set(key, built);
  trim(key);
}

/** Free the least lately asked for of those no ship draws (`users`: how many do), past KEPT; never `held`. */
function trim(held = null) {
  for (const [key, built] of kept) {
    if (kept.size <= KEPT) return;
    if (key === held || built.users > 0) continue;
    kept.delete(key);
    built.geometry.dispose();
    built.flames.dispose();
  }
}

/** A ship takes `built` up to draw it, or (`by` -1) lets it go: one drawn is never freed. */
export function use(built, by = 1) {
  built.users += by;
  if (by < 0) trim();
}

/** `spec`'s ship if it is built (`fine`: the near one), else null. */
export function peek(spec, fine) {
  const key = keyOf(spec, fine), built = kept.get(key);
  if (!built) return null;
  kept.delete(key);
  kept.set(key, built);
  return built;
}

/** `spec`'s ship, built now if it is not. */
export function get(spec, fine) {
  const held = peek(spec, fine);
  if (held) return held;
  const key = keyOf(spec, fine), steps = wanted.get(key)?.steps ?? build(spec, fine);
  for (;;) {
    const { done, value } = steps.next();
    if (!done) continue;
    wanted.delete(key);
    keep(key, value);
    return value;
  }
}

/** Ask for `spec`'s ship to be built by and by (buildSlices). */
export function want(spec, fine) {
  const key = keyOf(spec, fine);
  if (!kept.has(key) && !wanted.has(key)) wanted.set(key, { steps: build(spec, fine) });
}

/** Ask for named pilot `pilot`'s ship (campaign.js castFor's) ahead of its arrival. */
export function wantPilot(pilot) {
  const spec = specOf(planShip(createRng(1), mateShip(pilot), null, kitLoadout(pilot.kit))); // (the seed shapes nothing that is kept)
  want(spec, false);
  want(spec, true);
}

/** How many builds are wanted and not yet done; `far`: of far versions alone, all that a ship needs to be seen. */
export const pending = (far = false) => (far ? [...wanted.keys()].filter(isFar).length : wanted.size);

/** Get on with the ships wanted for about `budget` ms: whole slices, at least one while any is left. */
export function buildSlices(budget) {
  const until = performance.now() + budget;
  const farFirst = [...wanted].sort(([a], [b]) => Number(isFar(b)) - Number(isFar(a))); // a ship is seen once its far one is built
  for (const [key, { steps }] of farFirst) {
    for (;;) {
      const { done, value } = steps.next();
      if (done) {
        wanted.delete(key);
        keep(key, value);
      }
      if (performance.now() >= until) return;
      if (done) break;
    }
  }
}
