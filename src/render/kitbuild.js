// A kit ship's geometry from its plan: the hull of its design (gen/shipkit/ships.js), its weapons and their rounds
// (arsenal.js), its shield and modules (gen/hardware.js), the Bloom's growth and its kill bars; or a raider's, as its
// builder makes its role (gen/shipkit/raiders.js). Kept by all that shapes it, so ships alike share one; built at once, or a slice at a time (`want`, `buildSlices`) so that a ship arriving
// mid-fight does not hitch the frame.
import { cradleUnit, drawCradle } from '../gen/shipkit/wingman.js';
import { Sphere, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { DRAW, overgrow } from '../gen/shipkit/ships.js';
import { drawDeckDrone } from '../gen/shipkit/destroyers.js';
import { drawCommand, drawDrone, drawFlag } from '../gen/warships/swarm.js';
import { CARRIED, RAIDER_ROLES, altOf, buildersFor, drawRaider, mouthsOf, raiderSteps, layoutsOf } from '../gen/shipkit/raiders.js';
import { capturedSteps, forgetHulls } from '../gen/shipkit/captured.js';
import { lossesFor } from '../gen/fusion.js';
import { DROPSHIPS, UNIT } from '../gen/shipkit/dropships.js';
import { BOSS_DRAW, BOSS_PARTS, BOSS_WEAR, DRAWN, HOSTED, unitOf } from '../gen/shipkit/bosses.js';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { drawGun, fitGun } from '../gen/shipkit/guns.js';
import { burnerOf } from '../gen/shipkit/burners.js';
import { GROUND, drawGround, groundOf } from '../gen/shipkit/ground.js';
import { arm } from '../gen/shipkit/arsenal.js';
import { drawBolted } from '../gen/shipkit/boltplates.js';
import { placesOn, spotsOn } from '../gen/shipkit/spots.js';
import { KIT_DESIGNS } from '../gen/shipkit/fit.js';
import { hardwareParts } from '../gen/hardware.js';
import { LANDER_RADIUS, ROLE_RADIUS, planShip } from '../gen/shipplan.js';
import { mateShip } from '../sim/squadron.js';
import { kitLoadout } from '../sim/kits.js';
import { statsFor } from '../sim/arsenal.js';
import { SEAT } from '../sim/boss.js';
import { WIDEST_HALO, flameReach, flamesOf } from './kitflames.js';
import { shapeSteps } from './warshipshape.js';
import { wearSteps } from './worn.js';
import { partGeometries } from './partgeometry.js';
import { CHASE } from './camera.js';

const UNSIDED = 'hegemony'; // who builds a ship whose plan does not say, with no one to say it
/** Which gun of the family (gen/shipkit/guns.js) stands for the turret `plan`: a capital's point defence or terrace battery; else null. */
export function gunOf({ role, design, pivots }) {
  if (!pivots || (design !== 'twin' && design !== 'quad')) return null; // only a turret of the game's gun design: a Hive-ark's spitter is its own organ
  if (role === 'pdturret') return 'pd';
  if (role === 'terracegun') return 'heavy';
  return null;
}

/** What of a raider or a boss `plan` is drawn by, `{ role, side }`, or null for any other plan. Its design says who built it, but a dropship's and a part's on its host's mount: `builder` does; a part some bosses share is told by its `host`'s role (bosses.js HOSTED). */
export function raiderOf(plan, builder = null, host = null) {
  const { role: named, design } = plan;
  if (gunOf(plan)) return { role: named, side: builder === 'compact' ? 'compact' : UNSIDED }; // there is no rogue one
  const role = HOSTED[host]?.[named] ?? (design.endsWith('-lander') ? 'lander' : named);
  if (BOSS_DRAW[role]) return { role, side: 'alone' };
  if (!RAIDER_ROLES.includes(role)) return null;
  const sides = buildersFor(role), said = design.split('-')[0];
  return { role, side: sides.length === 1 ? sides[0] : sides.includes(said) ? said : builder ?? UNSIDED };
}

/** Whether `plan`'s ship is drawn from the kit. */
export const isKitPlan = (plan, host) => (KIT_DESIGNS.includes(plan.design) && Boolean(plan.fitted)) || raiderOf(plan, null, host) !== null || groundOf(plan) !== null;

const LANDER = LANDER_RADIUS / UNIT; // a base's attackers' dropship is drawn in units of its own
/** The least and the most of `role`'s radius, as it is drawn. */
const radiiOf = (role) => (role === 'lander' ? [LANDER, LANDER] : ROLE_RADIUS[role]);
export const middleOf = (role) => DRAWN[role] ?? (radiiOf(role)[0] + radiiOf(role)[1]) / 2;
/** How many units of the world one unit of `plan`'s kit ship is: each is drawn at the middle of its role's radius, a boss as its plan says (bosses.js unitOf). */
export function kitScale(plan, host) {
  if (gunOf(plan)) return 1; // a gun is drawn to its plan's own measures
  const defence = groundOf(plan);
  if (defence) return GROUND[defence].afloat ? plan.radius / GROUND[defence].reach : plan.foot / GROUND[defence].foot; // it stands on the ground its plan stands it on
  const role = raiderOf(plan, null, host)?.role ?? plan.design;
  return BOSS_DRAW[role] ? unitOf(role, plan) : plan.radius / middleOf(role);
}

const grown = (plan) => plan.parts.some((p) => p.material === 'flesh');

/** All that shapes a raider: its `role`, who built it, whether it has its role's other layout (raiders.js altOf) and, if the Bloom has captured it, what it lost (gen/fusion.js), else null. Its paint, its bounty's rings and its size are each ship's own. */
export const raiderSpec = (role, side, { alt = false, captured = null } = {}) => ({ raider: role, side, alt, captured });

/** All that shapes `plan`'s kit ship, as `{ id, primary, secondaries: [{ id, charges }], shield, modules, turrets, growth, bars, mounts, plated }`; or a raider's (raiderSpec), `builder`'s if its plan does not say, `host` the role of what carries it. */
export function specOf(plan, builder = null, host = null) {
  const raider = raiderOf(plan, builder, host), gun = gunOf(plan);
  if (gun) return { ...raiderSpec(raider.role, raider.side), gun: fitGun(plan, gun, plan.radius * SEAT[plan.role]) };
  if (raider) return raiderSpec(raider.role, raider.side, { alt: altOf(raider.role, plan), captured: plan.role === raider.role ? plan.captured : null });
  const ground = groundOf(plan);
  if (ground) return { ground };
  const { primary, secondaries, shield, modules, turrets, extra = 0 } = plan.fitted;
  return {
    id: plan.design, primary, shield, modules, turrets: plan.design === 'ironclad' ? turrets : 0,
    secondaries: secondaries.map((s) => s && { id: s.id, charges: Math.max(1, statsFor(s.id, s.level).charges + extra) }),
    // Grown over (a Bloom wing's, or a fusion): where is drawn from the hull, the same for every such ship of a design.
    growth: plan.design !== 'grafter' && grown(plan), // (a Grafter's is its own, drawn with it)
    bars: plan.parts.filter((p) => p.material === 'bar').length,
    // The Ironclad's turrets and the Grafter's knots stand at the plan's pivots, in the kit ship's own units.
    mounts: plan.pivots ? plan.pivots.map((p) => p.at.map((v) => Math.round((v / kitScale(plan)) * 50) / 50)) : null,
    ...(plan.plated && { plated: true }), // wearing the Bastion's plates, or what is left of them (sim/boltarmour.js)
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

const PAINT_OF = { glow: 'lamp' };

/** `spec`'s shield and modules drawn on the hardpoints of `made`, each slot's triangles told to `run`. A docked drone can leave its cradle. */
export function hardware(k, made, spec, run) {
  if (!spec.shield && spec.modules.length === 0) return;
  const { parts } = hardwareParts({ ...made.hardpoints, guns: [], secondary: [] }, { shield: spec.shield && { id: spec.shield }, modules: spec.modules.map((id) => id && { id }), moduleSlots: spec.modules.length });
  const draw = (p) => { for (const g of partGeometries(p)) { k.other(g, PAINT_OF[p.material] ?? p.material); g.dispose(); } };
  for (const slot of new Set(parts.map((p) => p.slot))) run(slot, () => {
    const mine = parts.filter((p) => p.slot === slot), plate = mine.find((p) => p.item === 'drone');
    mine.forEach(draw);
    if (!plate) return;
    const { at, dir = 1 } = made.hardpoints.module[Number(slot.split('-')[1]) - 1], [x, y, z] = plate.pos;
    k.place([x, y + (dir * plate.size[1]) / 2, z], cradleUnit(plate.size[2]), () => drawCradle(k, (craft) => k.move(at, () => ({}), craft, { name: 'drone' })), dir);
  });
}

const places = new Map(); // by hull, where it may be wounded (spots.js placesOn): told from the bare fine hull once, so near or far, and whatever it carries, a ship is wounded in the same places
/** Where `spec`'s hull may be wounded, a slice at a time; `bare`: it in a kit, fine and just drawn, its seats to be kept `clear`, asked for the first time. */
function* placesOf(spec, bare) {
  const key = JSON.stringify(spec.ground ? [spec.ground] : spec.raider ? [spec.raider, spec.side, spec.alt, spec.gun, spec.captured] : [spec.id, spec.turrets, spec.mounts]);
  if (!places.has(key)) {
    yield;
    const { k, clear } = yield* bare();
    yield;
    const sketch = k.sketch();
    yield;
    places.set(key, placesOn(sketch, createRng(5).fork(`wounds ${spec.raider ?? spec.ground ?? spec.id}`), { parts: k.parts, clear, unit: spec.ground ? groundUnit(spec.ground) : woundUnit(spec), eye: spec.raider || spec.ground ? null : BEHIND }));
    sketch.dispose();
  }
  return places.get(key);
}
const BEHIND = new Vector3(...CHASE), YOURS = middleOf('wayfarer');
/** How big `spec`'s ship is to the Wayfarer, which its wounds go by. */
const woundUnit = (spec) => middleOf(spec.raider ?? spec.id) / YOURS;
const TANK = 9; // a tank's reach
/** …and a thing of the ground's: a tank's hurts are one to one, a command crawler's as much larger as it is (as fine as a tank's they read as a camouflage). */
const groundUnit = (ground) => (GROUND[ground].parts ? GROUND[ground].reach / TANK : 1);
/** What stands on `made`'s seats, its guns by their middles. */
const seatsOf = (made) => [...made.guns.map(({ at: [x, y, z], u }) => ({ at: [x, y, z + u], u })), ...made.secondary];

/**
 * Builds `spec`'s ship, the fine one or the far one, a slice at a time; returns `{ geometry, flames, parts, ranges,
 * anchors, muzzles, act, mounts, flame, halo, band, night, wounds, woundUnit }`: `ranges` the triangles [from, to) of the hull and of each slot
 * (`primary`, `secondary-1`, `shield`, `module-1`…, `plates`, `bars`), `anchors` where each slot's labels point, `muzzles(act)` where
 * its shots leave with its own motion at `act`, `act` where that rests, `mounts` where a raider's turrets stand, `halo` the
 * widest its glow stands far off, `wounds` where its hull may be wounded and `woundUnit` how big they are to the
 * Wayfarer's. A raider has no `ranges`, `anchors`, `act`, `band` or `night`.
 */
function build(spec, fine) {
  if (spec.warship) return shapeSteps(spec.warship); // a boss drawn whole (warship.js), by its design (gen/warships): it has no far one
  if (spec.swarm) return buildSwarm(spec, fine);
  if (spec.ground) return buildGround(spec, fine);
  return spec.raider ? buildRaider(spec, fine) : buildFitted(spec, fine);
}

const SWARM = { drone: drawDrone, command: drawCommand, flag: drawFlag, deck: drawDeckDrone };
/** One of the Swarm's machines (`{ swarm: 'drone' }`, or 'command', or 'flag', or 'deck', which alone has a far one), which render/swarmlook.js paints and lights: its geometry alone. */
function* buildSwarm({ swarm }, fine) {
  const k = createKit({ fine: fine || swarm !== 'deck' });
  SWARM[swarm](k);
  yield;
  const geometry = yield* k.finishSteps();
  geometry.computeBoundingSphere();
  return { users: 0, geometry, flames: null, parts: [] };
}

const FULL_TURN = 1.75; // an attacker's vehicle's sweep, whose long gun goes all the way round
const SWEEP = 1.5;  // its guns, lids and jaws reach past where they are drawn as they turn and lift: its sphere allows that much

/** How high the shelled creature of `parts` stands, its head at `rest`: its beacon stands clear of that. */
function standingTop(parts, { attributes: { position, part } }, rest) {
  const moves = createMoves(parts), state = { ...restState(), charge: 0, dead: 0 }, v = new Vector3();
  state.turrets[0].pitch = rest;
  moves.set(state);
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) top = Math.max(top, moves.carry(v.fromBufferAttribute(position, i), part.getX(i)).y);
  return top;
}

/** `spec`'s defence (ground.js), as `build` gives it: no engines, its shots leaving where its plan says. */
function* buildGround({ ground }, fine) {
  const k = createKit({ fine });
  drawGround(k, ground);
  const wounds = yield* placesOf({ ground }, function* bare() {
    if (fine) return { k };
    const near = createKit();
    drawGround(near, ground);
    return { k: near };
  });
  yield;
  const geometry = yield* k.finishSteps();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= GROUND[ground].vehicle ? FULL_TURN : SWEEP;
  // What burns, burns as bright in a mouth as on a roof: it is not shaded as paint is.
  const { slot, lit } = geometry.attributes;
  for (let v = 0; v < slot.count; v++) if (slot.getX(v) === FIRE) lit.setX(v, WARNING_LIT);
  return { users: 0, geometry, flames: null, flame: 0, halo: 1, parts: k.parts, muzzles: () => [], mounts: null, wounds, woundUnit: groundUnit(ground), top: GROUND[ground].bloom ? standingTop(k.parts, geometry, GROUND[ground].rest) : geometry.boundingBox.max.y };
}
const FIRE = SLOTS.indexOf('fire'), WARNING_LIT = 0.82;

function* buildFitted(spec, fine) {
  const k = createKit({ fine }), made = DRAW[spec.id](k, { turrets: spec.turrets, mounts: spec.mounts }), ranges = {};
  const run = (slot, draw) => { const from = k.size(); draw(); (ranges[slot] ??= []).push([from, k.size()]); };
  ranges.hull = [[0, k.size()]];
  const wounds = yield* placesOf(spec, function* bare() {
    if (fine) return { k, clear: seatsOf(made) };
    const near = createKit();
    return { clear: seatsOf(DRAW[spec.id](near, { turrets: spec.turrets, mounts: spec.mounts })), k: near };
  });
  yield;
  if (spec.growth) {
    const rng = createRng(5).fork(`growth ${spec.id}`), bare = k.finish({ shade: false });
    const spots = spotsOn(bare, rng, { count: 7, apart: 0.8, faces: (n) => n.y > 0.5, clear: [...seatsOf(made), ...(made.clear ?? [])] });
    bare.dispose();
    run('hull', () => overgrow(k, spots, rng));
    yield;
  }
  arm(k, made, spec, run);
  yield;
  hardware(k, made, spec, run);
  if (spec.plated) {
    yield;
    const from = k.size();
    for (const draw of drawBolted(k, spec.id, made)) { // over all it carries, a plate and its clamps at a time
      draw();
      yield;
    }
    ranges.plates = [[from, k.size()]];
  }
  if (spec.bars > 0) run('bars', () => { for (let n = 0; n < spec.bars; n++) made.bar(n); });
  yield;
  const geometry = yield* k.finishSteps();
  // Round all of it wherever its parts stand (its sphere, at the scale it is drawn: kitScale), so a ship out of view is not drawn.
  const [least, most] = ROLE_RADIUS[spec.id], middle = (least + most) / 2;
  geometry.boundingSphere = new Sphere(new Vector3(), middle);
  // What it carries is told from its hull by a round of -1, where it is none: wounds do not tear it (kitship.js).
  const { round } = geometry.attributes;
  for (const [slot, runs] of Object.entries(ranges)) if (slot !== 'hull') for (const [from, to] of runs) for (let v = from * 3; v < to * 3; v++) if (round.getX(v) === 0) round.setX(v, -1);
  const flames = flamesOf(k.engines, { fine, reach: flameReach(k.engines, k.parts, { flame: made.flame, radius: most, scale: least / middle }) });
  const { hardpoints } = made;
  const [{ at: [x, y, z], u }] = made.guns;
  const anchors = { primary: [x, y, z + u] }; // along the gun, behind its mouth
  made.secondary.slice(0, spec.secondaries.length).forEach((seat, i) => { anchors[`secondary-${i + 1}`] = seat.at; });
  if (spec.shield) anchors.shield = hardpoints.shield.tip;
  spec.modules.forEach((_, i) => { anchors[`module-${i + 1}`] = hardpoints.module[i].at; });
  let mouths = mouthsOf(made.guns.map((g) => g.at)), stood = made.act; // as they stand at `stood`: worked out again only as that changes
  const muzzles = (act) => {
    if (made.mouthAt && act !== stood) [mouths, stood] = [mouthsOf([made.mouthAt(act)]), act];
    return mouths;
  };
  return { users: 0, geometry, flames, parts: k.parts, ranges, anchors, muzzles, act: made.act ?? 0, mounts: null, flame: made.flame, halo: WIDEST_HALO, band: made.band, night: made.night, wounds, woundUnit: woundUnit(spec) };
}

const RAIDER_FLAME = 0.35;  // a raider's engines' drawn size, a share of its radius
const RAIDER_LIGHT = 5;     // far off all its mouths' glow together is this strong for its size, whatever its bells are…
const RAIDER_REACH = 1.12; // …and it never reaches past its hit sphere by more than this, however its parts stand, but…
const REACHES = { lander: 1.25, buzzsaw: 1.2, launcher: 1.32, warden: 1.15 }; // …a buzzsaw's guard stands round a saw as wide as it is, a launcher runs out on its arm, and a warden's guns run far round
const LANDER_WORN = 0.85;    // how hard used a dropship that attacks your base is

/** `spec`'s raider (raiderSpec), as `build` gives it. */
function* buildRaider({ raider: role, side, alt, captured, gun }, fine) {
  const middle = middleOf(role);
  function* draw(kit) {
    if (captured) return yield* capturedSteps(kit, { role, side, alt }, captured, middle);
    if (!gun) return yield* raiderSteps(kit, { role, side, alt });
    drawGun(kit, side, gun); // its shots are seen where the sim has them: it draws its muzzles there
    return { guns: [], mounts: null };
  }
  const k = createKit({ fine }), made = yield* draw(k);
  const wounds = yield* placesOf({ raider: role, side, alt, captured, gun }, function* bare() {
    if (fine) return { k };
    const near = createKit();
    yield* draw(near);
    return { k: near };
  });
  yield;
  const geometry = yield* k.finishSteps();
  if (gun) geometry.computeBoundingSphere();
  else geometry.boundingSphere = new Sphere(new Vector3(), middle * (REACHES[role] ?? RAIDER_REACH));
  // A boss worn hard (worn.js), and a base's attackers' dropship, are worn close by: far off the marks are finer than a pixel.
  const wear = fine && (role === 'lander' ? { worn: LANDER_WORN, soot: DROPSHIPS[side].soot } : BOSS_WEAR[role]);
  const worn = wear ? { worn: wear.worn, sources: yield* wearSteps(geometry, { sources: wear.soot, engines: k.engines, unit: 1 }) } : null;
  const still = mouthsOf(made.guns), built = { users: 0, worn, geometry, parts: k.parts, muzzles: () => still, mounts: made.mounts, wounds, woundUnit: woundUnit({ raider: role }) };
  if (k.engines.length === 0) return { ...built, flames: null, flame: 0, halo: 1 };
  const [least, most] = radiiOf(role), flame = made.flame ?? middle * RAIDER_FLAME, mouths = k.engines.reduce((sum, [, , , w, h]) => sum + Math.max(w, h) ** 2, 0);
  const halo = Math.max(1, Math.cbrt((RAIDER_LIGHT * made.light * middle ** 2) / mouths)); // a glow's light goes by its mouth's area and by its halo's cube
  const flames = flamesOf(k.engines, { fine, reach: flameReach(k.engines, k.parts, { flame, radius: most, scale: least / middle, halo, back: middle }) });
  return { ...built, flames, flame, halo };
}

const KEPT = 64; // ships kept, near and far counted each: every raider of a war with both navies, your wing and yours (about half a megabyte each); more while more than that are drawn
const kept = new Map(); // by key, the least lately asked for first
const wanted = new Map(); // by key: `{ steps }`, a build under way or waiting

const isFar = (key) => key.startsWith('far');
const designs = new WeakMap(); // each warship design asked for, by a number of its own: it holds how it is drawn, which no key can tell
let asked = 0;
const numberOf = (design) => { if (!designs.has(design)) designs.set(design, ++asked); return designs.get(design); };
const keyOf = (spec, fine) => `${fine ? 'near' : 'far'} ${spec.warship ? `warship ${numberOf(spec.warship)}` : JSON.stringify(spec)}`;

function keep(key, built) {
  kept.set(key, built);
  trim(key);
  if (!wanted.size) forgetHulls(); // (all that was wanted shares one survey a ship; with none waiting, what is kept is their geometry alone)
}

/** Free the least lately asked for of those no ship draws (`users`: how many do), past KEPT; never `held`. */
function trim(held = null) {
  for (const [key, built] of kept) {
    if (kept.size <= KEPT) return;
    if (key === held || built.users > 0) continue;
    kept.delete(key);
    for (const g of [built.geometry, built.flames, ...(built.broken ?? []), ...(built.lots ?? []).flatMap(({ lost, rest }) => [lost, rest]), ...(built.thrown?.values() ?? [])]) g?.dispose();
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

/** Ask for `spec`'s ship to be built by and by (buildSlices), or kept if it is. */
export function want(spec, fine) {
  const key = keyOf(spec, fine);
  if (!peek(spec, fine) && !wanted.has(key)) wanted.set(key, { steps: build(spec, fine) });
}

/** Ask for named pilot `pilot`'s ship (campaign.js castFor's) ahead of its arrival. */
export function wantPilot(pilot) {
  const spec = specOf(planShip(createRng(1), mateShip(pilot), null, kitLoadout(pilot.kit))); // (the seed shapes nothing that is kept)
  want(spec, false);
  want(spec, true);
}

/** Ask for the ship of `plan` with the Bastion's plates on it (sim/boltarmour.js), ahead of the bay it is given them in. */
export const wantPlated = (plan) => want(specOf({ ...plan, plated: true }), true);

/** Ask for the raiders that `groups` (`{ role, side, host }`, or `{ vehicle, side }`, a kind that drives on your base, as sim/run.js planWaves gives them: `host` who built what the Bloom now flies) bring, built by `holder` where a group does not say, and the parts they carry; each in every layout its plan may have. */
export function wantRaiders(groups, holder) {
  for (const { vehicle, side } of groups) if (vehicle) for (const fine of [false, true]) want({ ground: `${side} ${vehicle}` }, fine);
  for (const { role, side } of groups) {
    const ground = role === 'burner' ? burnerOf(side) : role === 'relay' || role === 'station' ? `${side} ${role}` : role;
    if (role === 'burner' || GROUND[ground]?.afloat) for (const fine of [false, true]) want({ ground }, fine);
  }
  for (const { role: named, side, host } of groups) for (const role of [named, CARRIED[named]]) {
    if (!RAIDER_ROLES.includes(role)) continue;
    const sides = buildersFor(role), builder = sides.length === 1 ? sides[0] : host ?? side ?? holder, taken = Boolean(host) && role === named; // (a part is its builder's still)
    if (!sides.includes(builder)) continue;
    for (const alt of layoutsOf(role)) for (const captured of (taken && lossesFor(role, builder, alt)) || [null]) for (const fine of [false, true]) want(raiderSpec(role, builder, { alt, captured }), fine);
  }
}

/** Ask for the spore, which a jelly or a hive sends out at you with no warning. */
export const wantSpore = () => { for (const fine of [false, true]) want({ ground: 'spore' }, fine); };

/** Ask for boss `role`'s hull and all it carries, those that are drawn with the kit, ahead of its arrival. */
export function wantBoss(role) {
  for (const part of BOSS_PARTS[role] ?? []) for (const fine of [false, true]) want(raiderSpec(part, 'alone'), fine);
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
