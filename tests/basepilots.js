// The attack on your base flown to its end by scripted hands (the home-planet design's §4 table of limits and §9): for
// tests/basebands.test.js and tests/tools/basefight.mjs. Not a test file itself.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { LEVEL, POST_FLOOR, POST_STRIP, onPost, outpostAt } from '../src/gen/baseplan.js';
import { QUARRY_ROLES, leadTarget, sideQuarry, targetable } from '../src/sim/ai.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { breaks, drawPosts, forceAt, groundGuard, guardOf } from '../src/sim/baseattack.js';
import { shipHit } from '../src/sim/boss.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { GLIDE_TIME } from '../src/sim/dropships.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { POD_TIME } from '../src/sim/podtime.js';
import { DOWN_TO, OVER as PLANET } from '../src/sim/basespace.js';
import { HEAVIES, MANY, ON_YOU } from '../src/sim/baseraiders.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { errandGun } from '../src/sim/cruiserwave.js';
import { PILOTS, baseSim, crossed } from './basefightkit.js';
import { DUEL_HANDS } from './duelkit.js';
import { sample } from './sample.js';
import { DT, controls } from './simkit.js';

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);
export const GROUND = { from: 420, off: 130, most: 6 }, AIR = { from: 150, off: 70, most: 1.4 }; // units: they dive at what is on the ground from this far and break off this near; and past what flies; never off it longer than `most` (s)
/** What they go for first: a foe counts as this many times as far off. What the attack stands on, as they are told, and first a tank at the tower's foot, whose bar they see fall; a flier only while it is NEAR. */
const WANT = Object.freeze({ marker: 0.35, tower: 0.3, loaded: 0.5, vehicle: 0.7, dropship: 1, near: 1.4, flier: 5 });
const NEAR = 250;          // units
export const CLOSING = 30;        // units a second: they fly on past only a flier they are closing on faster than this, so one that keeps by them is shot (as handskit.js's do)
export const EASE = Object.freeze({ within: 350, to: 38 }); // with a foe under their guns this near they tap the brake to about half their speed (units a second), as tools/switchblade.mjs's do: a longer pass, and a Switchblade's wings open
const KEEP = 0.6;          // they change to another only when it is this much nearer
export const JINK = 1.5, STRUCK = 0.3, HOLDS = 2.5; // s: with their shield down and just hit (this lately) they turn square off the line to whoever hit them and boost, this long, as fightkit.js's ace does off a gun's; then fight on this long at least
const SPIRE = 60, OVER = LEVEL + 250; // they go round the tower's spire this far out, below its top
const SHORT = 0.6;         // with a gun that reaches less than theirs does they come this much nearer
const LOW = 35, LOWEST = 15; // units over what is below them
const HIGH = LEVEL + 300;  // over this they pass what flies downward: the fight is below
const EARLY = 300; // s: as long as a fight may take: what the base destroys in it by itself is held to a limit
const STAYS = 420;         // units: one who stays by the base leaves whoever is further out from its middle than this to come on: past the wall's guns, before the landing grounds
const LEVEL_TURN = 80 * DEG;
const GUARDS = 0.25, SHORT_OF = 0.3; // one who guards an outpost counts whoever goes for it as this near; one who takes its shield sets out for the nearest that has one with this share of his own left
const ROUND = 330; // with nobody to fight they circle the town this far out

/** The two who do not fight: one hangs where they came in and is shot at; `away`, out of all reach and hurt by nothing: what the base does alone. */
export const SITTERS = Object.freeze(['idle', 'away']);
export const HANDS = Object.freeze({ ...DUEL_HANDS, shipward: Object.freeze({ ...DUEL_HANDS.average, only: true }),
  podward: Object.freeze({ ...DUEL_HANDS.average, goes: 'shellpod' }), bellward: Object.freeze({ ...DUEL_HANDS.average, goes: 'bell' }), gunsonly: Object.freeze({ ...DUEL_HANDS.average, missiles: false }) }); // (shipward: in space, an average hand that shoots at nothing but their cruiser from the moment it is there till it is broken; against the Bloom, average hands that shoot at nothing but its pods (in space till the last is settled: its ship must be broken too), on the ground at nothing but its soldiers, or fire no missile)

/** Whether `e` is a vehicle at the end of its way, by the tower. */
const atTower = (sim, e) => sim.baseFight.vehicles.some((v) => v.ship === e && (v.pack ? v.pack.there : !v.lane.points[v.next]));
/**
 * The controls of a shooting hand (duelkit.js HANDS: weak, average or good) over your base, a step at a time: it goes for the dropships,
 * the vehicles and whoever flies near, dives at what is on the ground, breaks off and comes round, over the wall and round the tower.
 * Its shield down, it jinks off whoever hits it; it dodges nothing else. `stays`: it goes for nobody past STAYS, and never hunts at the landing grounds.
 * `guards`: it goes for the raiders of an outpost first; `takes`: it fetches the full shields of the outposts.
 */
export function defender({ wander, lag, cone, reach, goes = null, missiles = true }, seed, stays = false, { guards = false, takes = false } = {}) {
  const rng = createRng(seed).fork('base hands'), phase = [0, 1, 2, 3].map(() => rng.range(0, 2 * Math.PI));
  const want = new Vector3(), aim = new Vector3(), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3(), clean = new Vector3();
  const square = new Vector3();
  let foe = null, away = 0, started = false, jink = 0, fetch = null;
  const strip = new Vector3(), overStrip = ({ id }) => { const o = outpostAt(id), [x, z] = onPost(o, 0, POST_STRIP.off); return strip.set(x, o.top + POST_FLOOR + 25, z); };
  return (sim) => {
    const p = sim.player, f = p.flight, t = sim.time, { fliers, landings } = sim.baseFight, dist = (e) => e.flight.position.distanceTo(f.position);
    const worth = (e) => dist(e) * (e.role === 'marker' ? WANT.marker : guards && e.raid?.far ? GUARDS : landings.some((k) => k.ship === e) ? (landings.some((k) => k.ship === e && !k.out) ? WANT.loaded : WANT.dropship) : !fliers.includes(e) ? (atTower(sim, e) ? WANT.tower : WANT.vehicle) : dist(e) < NEAR ? WANT.near : WANT.flier);
    const near = (e) => !stays || Math.hypot(e.flight.position.x, e.flight.position.z) < STAYS;
    if (foe && (!foe.alive || !targetable(foe) || !near(foe))) [foe, away] = [null, 0];
    if (!away || !foe) for (const e of sim.enemies) if (e.alive && !e.friendly && targetable(e) && near(e) && (!goes || e.role === goes) && (!foe || worth(e) < KEEP * worth(foe))) foe = e;
    const ridden = sim.enemies.some((e) => e.alive && e.latch?.host === p);
    let d = Infinity, low = false;
    if (foe) {
      const pass = foe.grounded || foe.flight.position.y - sim.terrain.air.surfaceAt(foe.flight.position.x, foe.flight.position.z) < 40 ? GROUND : AIR;
      d = dist(foe);
      if (d < pass.off * (reach < 450 ? SHORT : 1) && (pass === GROUND || rel.copy(foe.flight.position).sub(f.position).normalize().dot(f.velocity) - rel.dot(foe.flight.velocity) > CLOSING)) {
        if (!away) out.copy(f.velocity).setY(0).normalize().applyAxisAngle(UP, rng.range(-0.8, 0.8)).setY(foe.grounded ? 0.45 : f.position.y > HIGH ? -0.3 : 0.1).normalize();
        away ||= pass.most;
      }
      away = d > pass.from ? 0 : Math.max(0, away - DT);
      if (p.hasLead && p.target === foe) want.copy(p.lead);
      else if (!leadTarget(f.position, foe.flight.position, rel.copy(foe.flight.velocity).sub(f.velocity), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
    } else { // round the town till they come
      const out = Math.hypot(f.position.x, f.position.z) || 1, back = (out - ROUND) / ROUND;
      want.set(-f.position.z / out - (back * f.position.x) / out, (LEVEL + 180 - f.position.y) / 400, f.position.x / out - (back * f.position.z) / out).normalize();
    }
    if (away) want.copy(out);
    if (takes && !(fetch && sim.baseFight.posts.lit(fetch))) fetch = p.dmg.shield < SHORT_OF * p.dmg.shieldMax ? Object.keys(sim.baseFight.base.posts ?? {}).filter(sim.baseFight.posts.lit).sort((a, b) => overStrip({ id: a }).distanceTo(f.position) - overStrip({ id: b }).distanceTo(f.position))[0] ?? null : null;
    if (fetch) { want.copy(overStrip({ id: fetch })).sub(f.position).normalize(); away = 0; }
    if (!fetch && jink <= -HOLDS && p.dmg.shield <= 0 && t - sim.hurtYou.at < STRUCK) {
      const by = sim.enemies.find((e) => e.id === sim.hurtYou.by);
      if (by) {
        rel.copy(by.flight.position).sub(f.position).normalize();
        square.copy(f.velocity).addScaledVector(rel, -f.velocity.dot(rel)).setY(0.2 * f.velocity.length()).normalize();
        jink = JINK;
      }
    }
    jink -= DT;
    if (jink > 0) want.copy(square);
    const flat = Math.hypot(f.velocity.x, f.velocity.z), turn = Math.atan2(f.velocity.x * want.z - f.velocity.z * want.x, f.velocity.x * want.x + f.velocity.z * want.z);
    if (flat > 1 && Math.abs(turn) > LEVEL_TURN && f.position.y < HIGH) { // to what is behind them they come round level: the short way is nose down, into the cliff
      rel.set(f.velocity.x / flat, 0, f.velocity.z / flat);
      want.copy(rel).multiplyScalar(Math.cos(LEVEL_TURN)).addScaledVector(side.set(-rel.z, 0, rel.x), Math.sign(turn) * Math.sin(LEVEL_TURN));
    }
    clean.copy(want);
    side.crossVectors(want, UP).normalize();
    const wave = (a, b, k) => (Math.sin(a * t + phase[k]) + Math.sin(b * t + phase[k + 1])) / 2;
    if (!away && jink <= 0) want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    let least = Infinity;
    for (const s of [0, 0.4, 0.8, 1.3, 1.9, 2.5]) {
      const x = f.position.x + f.velocity.x * s, y = f.position.y + f.velocity.y * s, z = f.position.z + f.velocity.z * s;
      least = Math.min(least, y - sim.terrain.air.surfaceAt(x, z));
      if (s < 1.5 && Math.hypot(x, z) < SPIRE && y < OVER) low = true;
    }
    if (low) { // round it, on the side they are already going by
      rel.set(-f.position.x, 0, -f.position.z).normalize();
      const turn = Math.sign(rel.x * f.velocity.z - rel.z * f.velocity.x) || 1;
      want.set(-rel.z * turn, Math.max(0.2, want.y), rel.x * turn).normalize();
    } else if (least < LOW && !(fetch && overStrip({ id: fetch }).distanceTo(f.position) < 300)) want.setY(Math.max(want.y, least < LOWEST ? 1.5 : 0.5)).normalize();
    if (!started) forwardOf(f.quaternion, aim);
    started = true;
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(clean), s = p.secondaries[p.selected], on = foe && !away && jink <= 0 && d < reach;
    return controls(sim, { aimDir: aim.clone(), aimUp: UP, throttle: 1, brake: Boolean(on && jink <= 0 && d < EASE.within && off < cone * DEG && f.velocity.length() > EASE.to), boost: ridden || jink > 0 || fetch !== null || (foe !== null && d > 700), fire: Boolean(on && off < cone * DEG), secondary: Boolean(on && missiles && s?.phase !== 'locked') });
  };
}

/** In space: what they go for first, as WANT; the cruiser's gun once its lane is lit, whose six seconds they are told of; and how they pass its hull. */
const WANT_UP = Object.freeze({ charging: 0.25, dropship: 0.5, gun: 0.8, cruiser: 1.1, near: 1.2, flier: 4 }), SHIP = { from: 480, off: 230, most: 2.5 }, HULL = { clear: 45, look: 1.6, late: 0.1, off: 2 };
const HIGH_UP = 700; // units over the way down: where one who is out of it all is kept
const AIR_OVER = 90; // units over the planet's surface they turn up at, and higher where a dive lets them through to the ground
const DOWN = 260;    // …and with a foe lower than this over it they dive at it from above and climb out again, as at what is on the ground
const CIRCLE = Object.freeze({ within: 260, off: 4, most: 4, out: 5, far: 480 }); // a near foe whose lead keeps so many degrees off their nose for `most` s they leave be, boosting straight on for `out` s or till it is `far` off, and come at anew
/** The controls of a shooting hand in the fight over your base: it goes for the dropships, the cruiser's gun as it charges, the cruiser and whoever flies near, breaks off and comes round, and jinks as `defender` does. `only`: at nothing but the cruiser, from the moment it is there till it is broken; `goes`: at nothing but that role (the Bloom's pods) till the last of the force is settled; `missiles`: whether it fires any. */
export function skyDefender({ wander, lag, cone, reach, only = false, goes = null, missiles = true }, seed) {
  const rng = createRng(seed).fork('base hands'), phase = [0, 1, 2, 3].map(() => rng.range(0, 2 * Math.PI)), middle = new Vector3(...PLANET.middle);
  const want = new Vector3(), aim = new Vector3(), rel = new Vector3(), side = new Vector3(), over = new Vector3(), nose = new Vector3(), out = new Vector3(), clean = new Vector3(), square = new Vector3();
  let foe = null, away = 0, circled = 0, round = false, started = false, jink = 0;
  return (sim) => {
    const p = sim.player, f = p.flight, t = sim.time, fight = sim.baseFight, c = fight.cruiser, gun = c?.alive ? errandGun(c) : null, dist = (e) => e.flight.position.distanceTo(f.position);
    const worth = (e) => dist(e) * (e === gun ? (c.volley ? WANT_UP.charging : WANT_UP.gun) : e.ofLanding ? WANT_UP.dropship : e.mount ? WANT_UP.cruiser : dist(e) < NEAR ? WANT_UP.near : WANT_UP.flier);
    if (foe && (!foe.alive || !targetable(foe))) [foe, away] = [null, 0];
    if (!away || !foe) for (const e of sim.enemies) if (e.alive && !e.friendly && targetable(e) && (!only || !c?.alive || e.mount?.host === c) && (!goes || e.role === goes || !fight.dropsLeft()) && (!foe || worth(e) < KEEP * worth(foe))) foe = e;
    let d = Infinity;
    if (foe) {
      const low = foe.flight.position.distanceTo(middle) < PLANET.radius + DOWN, onShip = foe.mount || foe.seatedOn, pass = onShip ? SHIP : low ? GROUND : AIR;
      d = dist(foe);
      if (d < pass.off * (reach < 450 ? SHORT : 1) && rel.copy(foe.flight.position).sub(f.position).normalize().dot(f.velocity) - rel.dot(foe.flight.velocity) > CLOSING) {
        if (!away) out.copy(f.velocity).normalize().addScaledVector(square.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)), onShip ? 1.3 : 0.7).normalize();
        away ||= pass.most;
        if (low) out.copy(f.position).sub(middle).normalize().addScaledVector(square.copy(f.velocity).normalize(), 0.6).normalize();
      }
      if (circled > CIRCLE.most) {
        out.copy(f.velocity).normalize();
        [away, circled, round] = [CIRCLE.out, 0, true];
      }
      away = d > (round ? CIRCLE.far : Math.max(pass.from, CIRCLE.within)) ? 0 : Math.max(0, away - DT);
      if (!away) round = false;
      if (p.hasLead && p.target === foe) want.copy(p.lead);
      else if (!leadTarget(f.position, foe.flight.position, rel.copy(foe.flight.velocity).sub(f.velocity), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
      circled = !away && d < CIRCLE.within && forwardOf(f.quaternion, nose).angleTo(want) > CIRCLE.off * DEG ? circled + DT : 0;
    } else want.copy(fight.way).multiplyScalar(300).sub(f.position).normalize();
    // The Crescent stands across their way as no navy's cruiser does, and what they go for is on it: they turn off it in time, as in its own fights (tools/crescentfight.mjs clearOf).
    if (c?.laden && c.alive && shipHit(c, f.position, rel.copy(f.position).addScaledVector(f.velocity, HULL.look * Math.min(1, HULL.late / lag)), HULL.clear, 1) !== null) {
      away = HULL.off;
      out.copy(f.position).sub(c.flight.position).normalize().addScaledVector(rightOf(f.quaternion, square), 0.8).normalize();
    }
    if (away) want.copy(out);
    if (jink <= -HOLDS && p.dmg.shield <= 0 && t - sim.hurtYou.at < STRUCK) {
      const by = sim.enemies.find((e) => e.id === sim.hurtYou.by);
      if (by) {
        rel.copy(by.flight.position).sub(f.position).normalize();
        square.copy(f.velocity).addScaledVector(rel, -f.velocity.dot(rel)).normalize();
        jink = JINK;
      }
    }
    jink -= DT;
    if (jink > 0) want.copy(square);
    clean.copy(want);
    side.crossVectors(want, Math.abs(want.y) < 0.95 ? UP : nose.set(1, 0, 0)).normalize();
    over.crossVectors(side, want);
    const wave = (a, b, k) => (Math.sin(a * t + phase[k]) + Math.sin(b * t + phase[k + 1])) / 2;
    if (!away && jink <= 0) want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(over, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    rel.copy(f.position).addScaledVector(f.velocity, 1.5).sub(middle);
    if (rel.length() < (fight.whereabouts ? PLANET.radius + DOWN_TO.under + 40 : PLANET.radius + AIR_OVER)) want.addScaledVector(rel.normalize(), 1.2).normalize();
    if (!started) forwardOf(f.quaternion, aim);
    started = true;
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(clean), s = p.secondaries[p.selected], on = foe && !away && jink <= 0 && d < reach;
    return controls(sim, {
      aimDir: aim.clone(), aimUp: UP, throttle: 1, brake: Boolean(on && d < EASE.within && off < cone * DEG && f.velocity.length() > EASE.to), boost: jink > 0 || (away > 0 && round) || (foe !== null && d > Math.min(700, reach)),
      fire: Boolean(on && off < cone * DEG), secondary: Boolean(on && missiles && s?.phase !== 'locked'),
    });
  };
}

/** The outposts of `base` the attack of `seed` goes for, as its card has them; null at a base with none. */
function drawnFor(base, seed, always) {
  if (!Object.keys(base.posts ?? {}).length) return null;
  for (let rng = createRng(seed).fork('which outposts'); ;) { const posts = drawPosts(rng); if (posts || !always) return posts; }
}

/** Whose blow brought `ship` down in a step with `kills`: a kill of your side's is told of, one of the base's is not. */
function killerOf(sim, ship, kills) {
  const yours = kills.find((k) => k.pos.distanceTo(ship.flight.position) < 1e-6), last = sim.hurtSide[ship.side];
  if (yours) return yours.by === 'player' ? 'you' : 'wing';
  return last?.of === ship.id && sim.baseFight.ships.has(last.by) ? 'ships' : 'guns';
}

/** A step of the fight counted into `up`: of its steps (`of`), their raiders that are up, those with `none`, those with a heavy one (`heavy`; their destroyer is one: it stands in the heavies' place, see baseraiders.js send), the raiders that go for you (`onYou`), the base's ships within 350 of you (`near`), and which `kinds` came. In space too the steps with fewer than MANY of the base's ships up (`few`), and those of them, and of the rest, with more raiders that have no choice but you than may go for you (`fewPast`, `manyPast`: baseraiders.js ON_YOU). */
function countUp(up, sim) {
  const { fliers, ships, inSpace } = sim.baseFight;
  let n = 0, heavy = 0, bound = 0;
  up.of++;
  for (const e of fliers) {
    if (!e.alive) continue;
    n++;
    if (HEAVIES[e.role] || isDestroyer(e.role)) heavy = 1;
    if (!sideQuarry(e, sim)) up.onYou++;
    if (!QUARRY_ROLES.includes(e.role)) bound++;
    if (up.kinds.at(-1) !== e.role) up.kinds.push(e.role);
  }
  up.all += n;
  up.heavy += heavy;
  if (n === 0) up.none++;
  if (inSpace) {
    const few = ships.up() < MANY;
    if (few) up.few++;
    if (bound > (few ? ON_YOU.few : ON_YOU.many)) up[few ? 'fewPast' : 'manyPast']++;
  }
  for (const w of ships.ships) if (w.alive && w.flight.position.distanceTo(sim.player.flight.position) < 350) up.near++;
}

/** The attack flyBaseFight flies (by the other navy, or `comes`), before its first step: `sim`, who comes (`by`), and `fly(sim)`, the controls of its `hands`. */
export function pilotIn({ base, hands = 'average', sector = 8, seed = 1, hull = 'wayfarer', gun = 'pulse', level = HANDS[hands]?.level ?? 3, size = 'assault', kind = 'ground', stays = false, raided = false, guards = false, takes = false, destroyers = true, invincible = false, above = false, comes = null }) {
  const pilots = PILOTS.filter(([s]) => s === null || s !== comes), [side, navy] = pilots[seed % pilots.length], by = comes ?? navy, item = (id) => ({ id, level }), start = startingProgress(seed), h = HANDS[hands];
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks: Object.fromEntries(trackIds(hull).map((t) => [t, level])) } } }, hull);
  const loadout = mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [] });
  const o = { seed, sector, side, by, base, size, kind, destroyers, posts: drawnFor(base, seed, raided), ship, loadout, invincible }, sim = baseSim({ ...o, above }), hand = h && { ...h, reach: Math.min(h.reach, ITEMS[gun].base.longRange ?? ITEMS[gun].base.range ?? Infinity) }, below = h ? defender(hand, seed, stays, { guards, takes }) : controls, up = h ? skyDefender(hand, seed) : controls;
  return { sim, by, o, fly: (s) => (s.baseFight.inSpace ? up : below)(s) };
}

/**
 * When a pilot of `way` crosses, in an attack fought in both places: 'ground' and 'above' stay where they begin; 'up' begins above and comes down once nothing of theirs is on its way there, or left, but what is on the ground;
 * 'once' goes up as the cruiser is there and comes back when it is done with; 'between' crosses every BETWEEN s.
 */
export const WAYS_FLOWN = Object.freeze(['ground', 'above', 'up', 'once', 'between']), BETWEEN = 40;
function crossesNow(way, { baseFight: fight }, { since, trips }) {
  const { above, ground } = fight.whereabouts(), left = ground.drops + ground.vehicles > 0;
  if (way === 'between') return since >= BETWEEN;
  if (way === 'ground' || way === 'above') return since > 3 && Boolean(fight.inSpace) !== (way === 'above'); // (carried over by a turn in the fight: he goes back)
  if (way === 'up') return fight.inSpace && !above.cruiser && above.drops === 0 && left;
  if (way !== 'once') return false;
  return trips === 0 ? Boolean((fight.above ?? fight.overhead)?.here) : trips === 1 && !above.cruiser && (left || above.drops > 0);
}
const CEILING = new Vector3(0, 1, 0);
/** The controls that take a pilot to the other place, whoever he is: straight up, or straight at the planet. */
function goesOver(sim) {
  const { flight } = sim.player, aim = sim.baseFight.inSpace ? new Vector3(...PLANET.middle).sub(flight.position).normalize() : CEILING;
  return controls(sim, { aimDir: aim, aimUp: Math.abs(aim.y) > 0.9 ? new Vector3(0, 0, 1) : UP, throttle: 1, boost: true });
}

/**
 * One attack of `size` on `base` at `sector` to its end, by the four kinds of pilot in turn (`seed` picks: both navies come), flown by `hands` (HANDS, or a
 * sitter) in ship `hull` with first gun `gun`, all of it at `level` (the hands' own by default), alone and with nothing mended. What came of it:
 * `won`, `died` and to whom (`killer`, a role), `fell` (the tower, in the fight or as they are lost: see basefight.js settle), `seconds`, `tower`
 * (its share left), `broken` (keys), `skipped` (what skipping it breaks on average), the shares of the dropships and vehicles, those aboard one
 * shot down with it, destroyed by `yours` and `base` (`early`: in the first EARLY seconds), the same of the fliers that came (`fliers`: `{ came, yours, base }`), and `taken`, hull and shield lost a minute.
 * `drops`, each dropship that came: `opened` (its load set down), or `at`, how far down it was when shot down with it aboard (0 to 1), `side`,
 * and `by` whom: 'you', 'wing', 'guns' (the base's), 'ships' (the base's) or 'deck' (its deck shot off). `wing`: a beacon's wing flies with you all through; `stays`: he never goes out to where they land. With outposts at `base` the attack goes for
 * one of them as often as one does, or with `raided` always; `kind`: fought on the 'ground' or in 'space' (basespace.js; `cruiser`: its shots, those spoiled, whether it is left) or 'both' (on the ground, their cruiser over it: cruiserabove.js; `marks`: its markers that `came`, its shots that `landed` or that `domes` took, and who shot the others' markers down); `way`: where he is through one of those (WAYS_FLOWN), `legs`: what broke in each stay before the last; `guards`, `takes`: as for `defender`. `post`: `{ raid, hit, shields }`, whether one was gone for and broke, and the full shields taken.
 */
export function flyBaseFight({ base, hands = 'average', sector = 8, seed = 1, hull = 'wayfarer', gun = 'pulse', level = HANDS[hands]?.level ?? 3, seconds = 720, wing = false, size = 'assault', kind = 'ground', stays = false, raided = false, guards = false, takes = false, destroyers = true, way = 'ground', comes = null, watch = null, ...others }) {
  assert.deepEqual(others, {}, 'no such thing to fly by'); // (`by` for `comes`: a navy flew three files of the Bloom's bands)
  const made = pilotIn({ base, hands, sector, seed, hull, gun, level, size, kind, stays, raided, guards, takes, destroyers, invincible: hands === 'away', above: way === 'above' || way === 'up', comes }), { by, fly, o } = made, trip = { since: 0, trips: 0, going: false };
  let { sim } = made, { baseFight: fight, player: p } = sim;
  const broke = [], out = { seed, legs: [], won: false, died: false, killer: null, seconds: 0, yours: 0, base: 0, beams: { at: 0, struck: 0 }, early: 0, fliers: { came: 0, yours: 0, base: 0 }, taken: 0, drops: [], up: { of: 0, all: 0, none: 0, heavy: 0, onYou: 0, near: 0, few: 0, fewPast: 0, manyPast: 0, kinds: [] }, garage: { of: fight.garage?.of ?? 0, lost: 0, quick: 0, timed: 0 }, post: { raid: false, hit: false, shields: 0 }, marks: { came: 0, landed: 0, domes: 0, you: 0, wing: 0, guns: 0, ships: 0 } }, alive = new Set(), down = new Map();
  if (wing) {
    sim.callWing();
    sim.beacon.left = seconds;
  }
  const asideOf = () => (fight.inSpace ? new Vector3(...PLANET.middle).normalize().multiplyScalar(-HIGH_UP) : new Vector3(0, LEVEL + 640, 0));
  let aside = asideOf();
  for (; out.seconds < seconds && p.alive && !fight.over; out.seconds += DT) {
    trip.going ||= kind === 'both' && crossesNow(way, sim, trip);
    trip.since += DT;
    if (hands === 'away' && !trip.going) p.flight.position.copy(aside);
    const had = p.dmg.hull + p.dmg.shield;
    sim.step(DT, trip.going ? goesOver(sim) : fly(sim));
    out.taken += Math.max(0, had - p.dmg.hull - p.dmg.shield);
    const events = sim.drainEvents(), kills = events.filter((e) => e.type === 'kill');
    for (const e of events) {
      if (e.type === 'crescentFires' && e.sat) out.beams.at++; // (the Crescent's at your satellite; those that reached it)
      if (e.type === 'yourSat' && (e.what === 'struck' || e.what === 'broken')) out.beams.struck++;
      if (e.type === 'cruiserAbove' && e.what === 'marks') out.marks.came++;
      if (e.type === 'cruiserAbove' && e.what === 'lands') out.marks[e.dome ? 'domes' : 'landed']++;
      if (e.type === 'garage' && e.what in out.garage) out.garage[e.what]++;
      if (e.type === 'postRaid') out.post.raid = true;
      if (e.type === 'postShield') out.post.shields++;
      if (e.type === 'baseBroken' && e.thing === 'post') out.post.hit = true;
    }
    for (const e of alive) {
      if (e.alive) continue;
      if (fight.landings.some((k) => k.ship === e && (k.phase === 'past' || k.phase === 'shell' || k.phase === 'gone'))) { alive.delete(e); continue; } // (through to the planet, or an empty shell: nobody's)
      const who = kills.some((k) => k.pos.distanceTo(e.flight.position) < 1e-6) ? 'yours' : 'base', share = fight.worth(e);
      if (share) {
        out[who] += share;
        if (who === 'base' && out.seconds < EARLY) out.early += share;
      }
      else if (e.role === 'marker') { if (e.dmg.hull <= 0) out.marks[killerOf(sim, e, kills)]++; }
      else if (!e.mount) out.fliers[who]++; // (nor a part of their cruiser)
      alive.delete(e);
    }
    for (const k of fight.landings) {
      if (!k.ship || (fight.inSpace && k.phase === 'free' && !k.long)) continue; // (a pod still in its ship's seat; one that came up after you with nothing left to land: basespace.js followed)
      const key = k.drop?.n ?? k;
      if (!down.has(key)) { down.set(key, { side: by, opened: false, at: 0, by: null }); out.drops.push(down.get(key)); }
      const d = down.get(key);
      if (d.opened || d.by) continue;
      if (fight.inSpace) { // down through the way: `opened`, as one that has set its load down
        d.at = Math.min(1, k.gone / k.long);
        if (k.phase === 'past') d.opened = true;
        else if (k.phase === 'free') d.by = 'deck';
        else if (!k.ship.alive) d.by = killerOf(sim, k.ship, kills);
        continue;
      }
      if (by === 'bloom') { // a pod: `opened` once the first of its load may climb out
        if (k.pack) d.opened = true;
        else if (k.ship.alive) d.at = k.phase === 'far' ? 0 : k.phase === 'falls' ? 0.5 * (k.t / POD_TIME.falls) : k.phase === 'drills' ? 0.5 + 0.4 * (k.t / POD_TIME.drills) : 0.9;
        else d.by = killerOf(sim, k.ship, kills);
        continue;
      }
      if (k.ship.alive && k.phase === 'lift') d.by = 'deck';
      else if (k.ship.alive) [d.opened, d.at] = [k.phase === 'shut' || (k.out && k.phase === 'unload'), k.phase === 'glide' ? 0.8 * (k.t / GLIDE_TIME) : 0.8 + 0.2 * Math.min(1, k.t / 5)];
      else d.by = killerOf(sim, k.ship, kills);
    }
    for (const e of sim.enemies) if (e.alive && !e.friendly && !alive.has(e)) { alive.add(e); if (fight.fliers.includes(e)) out.fliers.came++; }
    if (!fight.over) countUp(out.up, sim);
    watch?.(sim, out);
    if (sim.phase !== 'leaving' || !p.alive) continue;
    out.legs.push(fight.broken.length);
    broke.push(...fight.broken);
    sim = crossed(sim, o);
    ({ baseFight: fight, player: p } = sim);
    aside = asideOf();
    alive.clear();
    Object.assign(trip, { since: 0, trips: trip.trips + 1, going: false });
  }
  const died = !p.alive, end = fight.settle();
  out.garage.wrecks = (end.base.vehicles ?? []).filter((v, i) => v.broken && !base.vehicles[i].broken).length; // (with what the tower's fall breaks)
  if (died) out.killer = sim.enemies.find((e) => e.id === sim.hurtYou.by)?.role ?? 'crash';
  return { ...out, won: fight.over === 'won', died, fell: end.fell, tower: fight.towerShare(), cruiser: fight.inSpace && fight.cruiser ? { ...(comes === 'bloom' ? { shots: out.beams.struck, spoilt: out.beams.at - out.beams.struck } : { shots: fight.cruiser.shots, spoilt: fight.cruiser.spoilt }), left: fight.cruiser.alive } : null, broken: [...broke, ...fight.broken], score: sim.score, up: { ...out.up, kinds: [...new Set(out.up.kinds)] }, skipped: breaks(forceAt(sector, size), (kind === 'space' ? guardOf : groundGuard)(base)), taken: (60 * out.taken) / out.seconds };
}

// ---------- many of them, held to a limit ----------

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
/**
 * `n` fights of each of `sectors` by `hands` for `base` (one, or by sector), as a sample (sample.js), `name` its own in the file, that machines can share:
 * to be asked for as the file loads; returns a function that gives the fights.
 */
export const flownSample = (name, hands, base, sectors, n, more = {}) => sample(name, sectors.flatMap((sector) => Array.from({ length: n }, (_, i) => ({ sector, seed: 101 + i }))),
  (key) => flyBaseFight({ hands, base: typeof base === 'function' ? base(key.sector) : base, ...more, ...key }));
/** The middle length of those won of fights `all` (s). */
export const lengthOf = (all) => all.filter((r) => r.won).map((r) => r.seconds).sort((a, b) => a - b)[Math.floor(all.filter((r) => r.won).length / 2)];
/** The mean of `of` over fights `all`; and that held to a limit, every fight told where it is not. */
export const share = (all, of) => mean(all.map((r) => Number(of(r))));
const lines = (all) => all.map((r) => `${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : 'fell'} ${Math.round(r.seconds)} s, yours ${r.yours.toFixed(2)}, base ${r.base.toFixed(2)}, broken ${r.broken.length}`).join('\n');
export const atLeast = (all, of, least) => assert.ok(share(all, of) >= least, `${share(all, of).toFixed(2)} of ${least}\n${lines(all)}`);
export const atMost = (all, of, most) => assert.ok(share(all, of) <= most, `${share(all, of).toFixed(2)} of ${most} at most\n${lines(all)}`);
