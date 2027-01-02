// The defences you have bought, at work over your base (the home-planet design's §2 "Defences" and §4 "Your guns"). They
// are the ground guns that enemies have, on your side; what differs is here: whom each is for (foeOf, twice a second,
// each in its turn), the four whose work is another (the field gun, the siege mortar, the smoke gun, point defence), and
// what a level is worth. Whose side they are on is handed in: your own, and UNALIGNED for a pilot of none. What any ship
// aims by is ai.js's (its HELM), which imports this file.
import { Vector3 } from 'three';
import { BASTION, LEVEL, OUTPOSTS, POST_FLOOR, POST_GUNS, SPOTS, offWall, onPost, sidesBy, standHigh } from '../gen/baseplan.js';
import { hostile } from './sides.js';
import { SCHOOL, levelLeft, postLeft } from './base.js';
import { FLAK_WALL, POPUP, SMOKE_GUN } from './groundguns.js';
import { ROCKETS } from './groundcrew.js';
import { ON_AIM, gunPoint, pivotPoint, reachLeft, turnPivot } from './pivots.js';
import { shipHit } from './boss.js';
import { hypot2 } from './hypot.js';
import { SMOKE_BOMB, SMOKE_TELL, inSmoke, mayBeSent, sendTo } from './smoke.js';
import { spotted } from './spotted.js';
import { meets } from './stops.js';

/** Your base's own shield generator, its hull and shield at level 1, and what its dome breaks at and leaks a second (domes.js): stouter than an enemy's. */
export const OWN_SHIELD = Object.freeze({ hull: 320, shield: 120, breakAt: 300, leak: 85 });
/** What a defence's level (I, II, III) makes of its hull, and of its fire. */
export const LEVEL_HULL = Object.freeze([1, 1.25, 1.5]);
export const LEVEL_FIRE = Object.freeze([1, 1.15, 1.3]);
/**
 * What a hit by a gun of your base's does to a dropship or a vehicle of the attack: this much of its damage, the one number for all of them
 * (their armour is made for it), times what the sector makes of their hulls, so that it is as strong at every sector: only a base with everything built
 * holds alone, about half the time without its ships (the owner's rule: the design's §4, tests/basebandsweak.test.js and basebandsships.test.js); and SPOTTED_FIRE for a while after you hit it: they lay on what you shoot (spotted.js). A flier takes it whole.
 */
export const BASE_FIRE = 0.0192;
export const SPOTTED_FIRE = 0.3;
/** …and what one does to the marker that a cruiser over the base lets down (cruiserabove.js): it hangs still and no shot at it misses, so that whole it would be down at once. How many of the cruiser's shots a base stops by itself. */
export const MARKER_FIRE = 0.028;
/** One you have hit counts as this much of its distance to a gun that picks a foe: they turn to it. */
const SPOTTED_NEAR = 0.25;
/** …as long as fewer than this many others are on it: the rest of a great base's guns stay on whatever is nearest to them (it, too, once it is that), and leave you more of your part. */
export const LAY_MOST = 4;
/** To a gun that hits the ground too, a dropship still in its shield is this many times as far off: nearly all of what is spent on that shield is lost as it lands (see lander.js shieldFails). */
const SHIELDED_FAR = 6;
/** …and to one that shoots straight, whoever stands behind a wall of light that is up between them: it goes for them when there is little else, and that opens it (see walls.js). */
const SHELTERED_FAR = 3;
/** To a gun that is for what flies first, what is on the ground is this much farther. */
const AFTER = 1e4;
/** A gun looks for a foe this often (s). */
export const LOOK = 0.5;
/** A gun stays on a foe you are shooting while it was hurt this lately (s). */
const YOURS_FOR = 1;

/** A field gun: one shot `every` so often (s) at what is on the ground, straight, or over what ground lies between by `clear`, leaving up over the straight line by `most` of the way there at the most. */
export const FIELD_GUN = Object.freeze({ reach: 380, every: 3, damage: 32, speed: 420, clear: 2, most: 0.5 });
/** A siege mortar on your side lobs a shell `every` so often (s), which flies at `speed` over the ground, for `least` seconds at least, up over the straight line by `lob` for each second of it, or, where the tower stands between, by `over` as it passes that. It is for a squad as it gathers, and reaches every landing ground from anywhere in the yard: it takes whom the most of theirs stand within its `blast` of. */
export const SIEGE = Object.freeze({ reach: 830, near: 60, every: 6, damage: 45, blast: 36, speed: 150, least: 2, lob: 28, over: 300 });
/** What is shelled asks for smoke for this long after a hit (s); its cloud's middle hangs this far over it. */
const SHELLED = 3, SMOKE_OVER = 16, SMOKE_FAR = SMOKE_BOMB.speed * SMOKE_BOMB.most;

/**
 * A flak gun's shell at what is on the ground: one `every` so often (s), that bursts beside them. It leaves up over the straight line to them by `over`
 * of the way there at least, and by as much as it takes to pass `clear` over your wall, to `most`. `damage` is before GUNS.flak.fire and BASE_FIRE.
 */
export const FLAK_GROUND = Object.freeze({ reach: 380, every: 1.2, damage: 6.3, blast: 14, fuse: 5, speed: 200, over: 0.12, clear: 5, most: 1.4 });

const OVERHEAD = Math.cos((70 * Math.PI) / 180);
/** Whom each defence is for: what flies (`air`), what is on the ground (`ground`), within `reach`, and `up`: only what is this near straight over it; `straight`: its shots would meet the tower if it stood between; `fire`: what its shots are worth, 1 unless given; `fliers`: a flier counts as this many times as far off: it keeps them off you before it helps with a dropship. The rest have no foe of their own. */
export const GUNS = Object.freeze({
  flak: { air: true, ground: true, reach: 650, low: FLAK_GROUND.reach, airFirst: true, fire: 8, fliers: 0.35, up: OVERHEAD, straight: true },
  fieldgun: { air: false, ground: true, reach: FIELD_GUN.reach, straight: true, fire: 14 },
  popup: { air: true, ground: true, reach: POPUP.reach, straight: true, fire: 12, fliers: 0.35 },
  mortar: { air: false, ground: true, reach: SIEGE.reach, near: SIEGE.near, fire: 6 },
  rocketcarrier: { air: false, ground: true, reach: ROCKETS.reach, straight: true, fire: 20 },
  battery: { air: true, ground: false, reach: 600, fire: 1.5 },
  flakbattery: { air: true, ground: false, reach: FLAK_WALL.reach, straight: true, fire: 3 },
  beamtower: { air: true, ground: true, reach: 650, straight: true, fire: 5 },
});
/** What a gun is at while it stays on whom it is on. */
const HOLDS = new Set(['rise', 'aim', 'light', 'set', 'fire']);

const WALL_STEP = 6; // units between the places a shell's way is looked at for the wall

const _rel = new Vector3(), _from = new Vector3(), _way = new Vector3(), _to = new Vector3();
const _sides = []; // the wall's sides by a shell's way (riseOver)

/** Whether gun `ship` may take `e`: a foe of its kind (of an outpost's, only what flies), showing, that its fire can hurt, where it can reach it. */
function mayTake(ship, e) {
  const g = GUNS[ship.role];
  if (!e.alive || e.fenced || e.mount || e.hidden || e.arrival > 0 || !(e.grounded ? g.ground && !ship.ofPost : g.air) || !hostile(ship.side, e.side)) return false;
  _rel.copy(e.flight.position).sub(ship.flight.position);
  const d = _rel.length();
  if (e.grounded) return d <= (g.low ?? g.reach) && !(d < g.near);
  return d <= g.reach && (g.up === undefined || _rel.dot(ship.up) > g.up * d);
}

/** How many of theirs on the ground a siege mortar's shell at `e` would reach. */
const crowd = (e, sim) => sim.enemies.reduce((n, o) => n + (o.alive && o.ofLanding && o.grounded && o.flight.position.distanceTo(e.flight.position) < SIEGE.blast ? 1 : 0), 0) || 1;

/** Whether one of `walls` of theirs is up between gun `ship` and `e`. */
function sheltered(ship, e, walls) {
  for (let i = 0; i < walls.length; i++) if (!walls[i].yours && meets(walls[i], ship.flight.position, e.flight.position) !== null) return true;
  return false;
}

/** How many of `guns` but `ship` are on `e`. */
const laid = (e, ship, guns) => guns.reduce((n, g) => n + (g.ship !== ship && g.ship.alive && g.ship.ai.quarry === e ? 1 : 0), 0);

/**
 * Whom gun `ship` is on: the nearest foe it may take, one you have hit first (a siege mortar: where the most of them are), but the one it is on while it is about to fire at them or while you
 * are shooting them. Null with none. `guns`: all of the base's, `[{ ship }]`; `tower`: what hides whoever is behind it from a straight shot, if it still stands.
 */
export function foeOf(ship, sim, { guns, tower }) {
  const now = ship.ai.quarry, p = sim.player;
  const { ground, straight, fliers, airFirst } = GUNS[ship.role], between = straight ? tower : null;
  if (now && !(airFirst && now.grounded) && mayTake(ship, now) && (HOLDS.has(ship.ai.mode) || (p.alive && p.target === now && sim.time - now.hurtAt <= YOURS_FOR))) return now;
  let best = null, bestD = Infinity;
  for (const e of sim.enemies) {
    if (!mayTake(ship, e)) continue;
    const d = (_rel.length() * (straight && e.grounded && sheltered(ship, e, sim.walls) ? SHELTERED_FAR : 1) * (ground && !airFirst && e.lander?.shielded ? SHIELDED_FAR : 1) * (spotted(e, sim.time) && laid(e, ship, guns) < LAY_MOST ? SPOTTED_NEAR : e.ofLanding || !fliers ? 1 : fliers)) / (ship.role === 'mortar' ? crowd(e, sim) ** 2 : 1) + (airFirst && e.grounded ? AFTER : 0);
    if (d < bestD && !(between && shipHit(between, ship.flight.position, e.flight.position, 0, 1) !== null)) [best, bestD] = [e, d];
  }
  return best;
}

// ---------- what four of them do on your side ----------

/** Where gun `ship`'s shot leaves from (`_from`), and where at `speed` it will meet foe `q` on the ground (`_to`). */
function reckon(ship, q, speed) {
  pivotPoint(ship, 0, _from);
  _to.copy(q.flight.velocity).multiplyScalar(_from.distanceTo(q.flight.position) / speed).add(q.flight.position);
}
/** Lays gun `ship`'s barrel from there up over the straight line to that, by `rise` of the way there; returns how far it is off that. */
function layOver(ship, rise, dt) {
  _way.copy(_to).sub(_from);
  _way.y += hypot2(_way.x, _way.z) * rise;
  turnPivot(ship, 0, _way.normalize(), dt);
  return reachLeft(ship, 0, _way);
}

/** A field gun lays its barrel on a foe on the ground and fires when it is on them; up over them where the ground lies between (`ai.rise`), and its shot falls to them (see fallTo). */
export function fieldgun(ship, sim, dt, helm) {
  const ai = ship.ai, q = ai.quarry;
  if (!q?.alive || !helm.visible(sim, ship)) return helm.HOLD;
  if (ai.over !== q || sim.time >= ai.overAt) { // (looked at as it looks for a foe, not every step)
    Object.assign(ai, { over: q, overAt: sim.time + LOOK });
    ai.rise = groundRise(pivotPoint(ship, 0, _from), q.flight.position, sim.terrain);
  }
  if (!(ai.rise > 0)) return helm.track(ship, sim, dt, q.flight) < helm.ON_AIM ? helm.FIRE : helm.HOLD;
  reckon(ship, q, FIELD_GUN.speed);
  return layOver(ship, ai.rise, dt) < helm.ON_AIM ? helm.FIRE : helm.HOLD;
}
/** How far up over the straight line from `from` to `to` a field gun's shot leaves, a share of the way there, to pass over the ground between; 0 where that is clear of it. */
function groundRise(from, to, terrain) {
  const far = hypot2(to.x - from.x, to.z - from.z), n = Math.ceil(far / WALL_STEP);
  let rise = 0;
  for (let i = 1; i < n; i++) {
    const t = i / n, top = terrain.surfaceAt(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t);
    rise = Math.max(rise, riseAt(from, to, far, t, top + FIELD_GUN.clear * Math.min(1, 4 * t, 4 * (1 - t)))); // (at either end the line comes down to the ground itself)
  }
  return Math.min(FIELD_GUN.most, rise);
}
/** How far up over that line, a share of the way there, it takes to pass `top` at `t` of the way: below 0 where the line itself does. */
const riseAt = (from, to, far, t, top) => (top - from.y - (to.y - from.y) * t) / (far * t * (1 - t));

/** How far up over the straight line from `from` to `to` a flak gun's shell leaves, a share of the way there: over your wall, if it stands between. */
function riseOver(from, to) {
  if (sidesBy(from.x, from.z, to.x, to.z, WALL_STEP + 1, _sides).length === 0) return FLAK_GROUND.over; // (1: more than rounding can move a point off the line)
  const far = hypot2(to.x - from.x, to.z - from.z), top = LEVEL + BASTION + FLAK_GROUND.clear, n = Math.ceil(far / WALL_STEP);
  let rise = FLAK_GROUND.over, off = false; // (`off`: past the wall it stands on itself)
  for (let i = 1; i < n; i++) {
    const t = i / n, by = offWall(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, _sides) < WALL_STEP;
    if (by && off) rise = Math.max(rise, riseAt(from, to, far, t, top));
    off ||= !by;
  }
  return Math.min(FLAK_GROUND.most, rise);
}
/** A flak gun with its foe on the ground lays its barrels up over them, and sends a shell that falls to them (see fallTo). */
export function flakLow(ship, sim, dt, helm) {
  const ai = ship.ai, q = ai.quarry;
  ai.timer = Math.max(0, (ai.timer ?? 0) - dt);
  if (!q.alive || !helm.visible(sim, ship)) return helm.HOLD;
  reckon(ship, q, FLAK_GROUND.speed);
  const left = layOver(ship, riseOver(_from, _to), dt);
  if (ai.timer > 0 || left > ON_AIM) return helm.HOLD;
  ai.timer = FLAK_GROUND.every;
  return { ...helm.HOLD, act: 'flakLow' };
}

/** A siege mortar lays its tube round after a foe on the ground, and lobs a shell to where they will be. */
export function siege(ship, sim, dt, helm) {
  const ai = ship.ai, q = ai.quarry;
  ai.flash = Math.max(0, ai.flash - dt);
  ai.timer = Math.max(0, ai.timer - dt);
  if (!q?.alive || !helm.visible(sim, ship)) return helm.HOLD;
  turnPivot(ship, 0, _way.copy(q.flight.position).sub(pivotPoint(ship, 0, _from)).normalize(), dt);
  if (ai.timer > 0 || sim.ordnance.activeCount === sim.ordnance.max) return helm.HOLD;
  ai.timer = SIEGE.every;
  return { ...helm.HOLD, act: 'siege' };
}
/** Where the shell of siege mortar `ship` for its foe comes down, into `out`: `{ flies (s), high (how far it rises over the straight line) }`. */
export function siegeSpot(ship, from, out, tower) {
  const t = ship.ai.quarry.flight, flies = Math.max(SIEGE.least, t.position.distanceTo(from) / SIEGE.speed);
  out.copy(t.velocity).multiplyScalar(flies).add(t.position);
  if (shipHit(tower, from, out, 0, 1) === null) return { flies, high: SIEGE.lob * flies };
  const { x, z } = tower.flight.position, part = Math.min(0.75, Math.max(0.25, hypot2(x - from.x, z - from.z) / hypot2(out.x - from.x, out.z - from.z)));
  return { flies, high: SIEGE.over / (4 * part * (1 - part)) }; // (so high where the tower stands, not at the middle of its way; for one at its foot, as high as three quarters on)
}

/** A smoke gun lays a cloud over what of yours is being shelled (`ai.over`, see createBaseGuns), one cloud for the whole base at a time. */
export function screen(ship, sim, dt, helm) {
  const ai = ship.ai, from = gunPoint(ship, 0, _from);
  ai.timer = Math.max(0, ai.timer - dt);
  ai.load = Math.min(1, ai.load + dt / SMOKE_GUN.loads);
  if (ai.mode === 'marked') {
    turnPivot(ship, 0, _way.copy(ai.place.at).sub(from).normalize(), dt);
    ai.charge = Math.min(1, ai.charge + dt / SMOKE_TELL);
    if (ai.charge < 1) return helm.HOLD;
    Object.assign(ai, { mode: 'rest', charge: 0, load: 0, timer: SMOKE_GUN.rest / ai.quick });
    return { ...helm.HOLD, act: 'smokeShot' };
  }
  const { over } = ai;
  if (!over?.alive) return helm.HOLD;
  _to.copy(over.flight.position).y += SMOKE_OVER;
  turnPivot(ship, 0, _way.copy(_to).sub(from).normalize(), dt);
  if (ai.timer > 0 || ai.load < 1 || !mayBeSent(sim, 'base') || reachLeft(ship, 0, _way) > (10 * Math.PI) / 180 || sim.ordnance.activeCount === sim.ordnance.max) return helm.HOLD;
  sendTo(sim, 'base', _to);
  Object.assign(ai, { mode: 'marked', place: { at: _to.clone(), flies: Math.max(SMOKE_BOMB.least, _to.distanceTo(from) / SMOKE_BOMB.speed), by: 'base', bomb: null } });
  return { ...helm.HOLD, act: 'smokeMark' };
}

/**
 * The fall that brings a shot leaving `from` along unit vector `way` at `speed` down at `to` (units a second, each second),
 * 0 where it would have to climb: a gun behind your wall, or whose barrel does not come down so far, fires over it.
 */
export function fallTo(from, way, speed, to) {
  const flat = hypot2(way.x, way.z) * speed, t = hypot2(to.x - from.x, to.z - from.z) / flat;
  return Math.max(0, (2 * (way.y * speed * t - (to.y - from.y))) / t ** 2);
}

// ---------- all of them ----------

/**
 * The defences of `base` (as the save has it, sim/base.js) that stand whole, each at its spot, for `side`. `world`: `{ sim,
 * stand(role, x, y, z, yaw) (one of them made, its feet at that height), hull(ship, times) (its hull and shield grown so),
 * dome(ship, times) (a shield dome over it), growth (what the sector makes of their `hull` and `damage`: a wingman's half
 * rate, see wing.js wingGrowth) }`. `tower()`: what no straight shot of theirs passes (see foeOf). `guns`, `[{ at, ship }]`, by their spot in the save; the spots of those lost go
 * onto `broken`.
 */
export function createBaseGuns({ sim, stand, hull, dome, growth }, { base, broken, tower }) {
  const guns = [];
  for (const spot of SPOTS) {
    const thing = base.spots[spot.id], section = spot.zone === 'wall' ? base.walls[spot.id.slice(1)] : null;
    if (!thing || thing.broken || (spot.zone === 'wall' && (!section || section.broken))) continue;
    const ship = stand(thing.id, spot.x, standHigh(spot, section?.level), spot.z, Math.atan2(spot.x, spot.z) + Math.PI), i = thing.level - 1;
    hull(ship, LEVEL_HULL[i] * growth.hull);
    Object.assign(ship.ai, { quarry: null, power: LEVEL_FIRE[i] * (GUNS[thing.id]?.fire ?? 1) * growth.damage, quick: LEVEL_FIRE[i] });
    if (thing.id === 'generator') dome(ship, LEVEL_HULL[i] * growth.hull);
    guns.push({ at: spot.id, ship });
  }
  let due = 0, turn = 0, down = 0;
  /** The Gunnery school makes them all fire so much faster (`haste`: the world runs their minds and barrels so), till it breaks. */
  function drill() {
    const haste = SCHOOL[levelLeft(base, 'gunnery', broken)];
    for (const { ship } of guns) if (ship.role !== 'repairrig' && ship.role !== 'generator') ship.ai.haste = haste;
  }
  drill();

  /** The thing of yours nearest smoke gun `ship` that is being shelled and has no smoke over it. */
  function shelled(ship) {
    let best = null, bestD = SMOKE_FAR;
    for (const list of [sim.enemies, sim.standing]) for (const e of list) {
      if (!e.friendly || !e.grounded || !e.alive || e.stand?.kind === 'tower' || sim.time - e.hurtAt > SHELLED || inSmoke(sim.smoke, e.flight.position)) continue;
      const d = e.flight.position.distanceTo(ship.flight.position);
      if (d < bestD) [best, bestD] = [e, d];
    }
    return best;
  }

  return {
    guns,
    /** Those destroyed since the last step are let go of. */
    count() { for (let i = guns.length - 1; i >= 0; i--) if (!guns[i].ship.alive) broken.push(guns.splice(i, 1)[0].at); },
    step(dt) {
      this.count();
      if (broken.length !== down) drill();
      down = broken.length;
      for (due = Math.min(guns.length, due + (guns.length * dt) / LOOK); due >= 1; due--) {
        turn = (turn + 1) % guns.length;
        const { ship } = guns[turn];
        if (GUNS[ship.role]) ship.ai.quarry = foeOf(ship, sim, { guns, tower: tower() });
        else if (ship.role === 'smokegun') ship.ai.over = shelled(ship);
      }
    },
  };
}

// ---------- the outposts' ----------

/** What a gun of an outpost's is worth of one of the base's own at level I; and how near what flies has to come for an outpost's to wake, looked for so often (s): beyond the reach of any of them. */
export const POST_FIRE = 1;
export const WAKES = Object.freeze({ within: 750, every: 1 });

/**
 * The guns of `base`'s outposts, as the base's own at level I but for what flies alone, by the level each works at (postLeft) with what has `broken`. They are no mark of the attackers' and nothing
 * hurts them (`ofPost`, the side theirs is on: see ai.js pickQuarry and the world's enemyFoe): they go with their level. An outpost sleeps till an enemy flies near it: its guns are none of `sim.enemies` meanwhile and take no step. `world` as for createBaseGuns, with `down(ship)`, one blown up.
 */
export function createPostGuns({ sim, stand, growth, down }, { base, broken, tower }) {
  const posts = OUTPOSTS.map((o) => ({ o, awake: false, guns: POST_GUNS.filter(({ from }) => postLeft(base, o.id) >= from).map(({ id, at, up, from }) => {
    const [x, z] = onPost(o, ...at), ship = stand(id, x, o.top + POST_FLOOR + up, z, Math.atan2(x - o.x, z - o.z) + Math.PI);
    ship.ofPost = o.id;
    Object.assign(ship.ai, { quarry: null, power: GUNS[id].fire * POST_FIRE * growth.damage, quick: 1 });
    return { ship, from };
  }) })).filter(({ guns }) => guns.length > 0);
  const all = new Set(posts.flatMap(({ guns }) => guns.map(({ ship }) => ship))), ids = new Set([...all].map((s) => s.id));
  if (all.size > 0) sim.enemies.splice(0, sim.enemies.length, ...sim.enemies.filter((e) => !all.has(e)));
  let due = 0, turn = 0, looks = 0, next = 0, up = []; // (up: the guns awake, each with those of its outpost)
  const roused = () => { up = posts.flatMap((p) => (p.awake ? p.guns.map(({ ship }) => ({ ship, p })) : [])); };

  function wake(p, yes) {
    if (p.awake === yes) return;
    p.awake = yes;
    for (const { ship } of p.guns) {
      ship.ai.quarry = null;
      if (yes) sim.enemies.push(ship);
      else sim.enemies.splice(sim.enemies.indexOf(ship), 1);
    }
    roused();
  }
  const near = ({ o }) => sim.enemies.some((e) => e.alive && !e.friendly && !e.grounded && Math.hypot(e.flight.position.x - o.x, e.flight.position.z - o.z) < WAKES.within);

  return {
    /** Those that are awake now, and all there are, `{ ship }` each. */
    get awake() { return posts.flatMap((p) => (p.awake ? p.guns : [])); },
    get all() { return posts.flatMap((p) => p.guns); },
    /** Whether the ship of this id is or was one of them. */
    has: (id) => ids.has(id),
    /** The outpost on `side` has lost a level: the guns that came with it go. */
    lose(side) {
      const p = posts.find(({ o }) => o.id === side), left = postLeft(base, side, broken);
      if (!p) return;
      wake(p, true);
      for (const { ship } of p.guns.filter(({ from }) => from > left)) down(ship);
      p.guns = p.guns.filter(({ from }) => from <= left);
      roused();
    },
    step(dt) {
      if (posts.length === 0) return;
      for (looks += (posts.length * dt) / WAKES.every; looks >= 1; looks--) {
        const p = posts[turn++ % posts.length];
        wake(p, near(p));
      }
      for (due = Math.min(up.length, due + (up.length * dt) / LOOK); due >= 1; due--) { // (each in its turn, as the base's own)
        const { ship, p } = up[next++ % up.length];
        ship.ai.quarry = foeOf(ship, sim, { guns: p.guns, tower: tower() });
      }
    },
  };
}
