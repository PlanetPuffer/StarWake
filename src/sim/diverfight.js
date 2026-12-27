// The diving warship on an ocean planet (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving warship"): never an
// objective. It sails its loop (gen/diverloop.js) about its own war, by a round of ROUND: under the water, up in a boil with every
// gun, its lids open on its glowing vents, and down again. Its two gun houses and its vents, its core, are ships of the sim's (roles
// `divergun`, `divercore`), stood here each step; the rest of it is one hull ships are pushed out of and shots stop on.
//
// Hit, or come too close to while it is up, it turns on you (sim/diverattacks.js). Nothing reaches it under the water; its core is
// open to you while its lids are, whatever else of it stands. The world makes it, steps it and pays for it, as a walker.
import { Euler, Quaternion, Vector3 } from 'three';
import { onLoop } from '../gen/diverloop.js';
import { DIVER } from '../gen/diverplan.js';
import { hullOf } from './boss.js';
import { ATTACKS, createAttacks } from './diverattacks.js';
import { WAKES, walkerHits, walkerPay } from './walkerfight.js';

/** Its round, in seconds: `under` the water, the last `rises` of them coming up in a boil; `guns`, everything firing; `open`, its lids off its vents. It is `sinks` going down. */
export const ROUND = Object.freeze({ under: 8, rises: 2.5, sinks: 1.8, guns: 5, open: 9 });
const WHOLE = ROUND.under + ROUND.guns + ROUND.open;
/** It sails so fast. */
export const SAILS = 14;
/** Its vents hurt by `share` of their whole hull in one opening, it shuts them there and then, with its whole warning, and dives; and lies under `sooner` seconds less for it. */
export const FLINCH = { share: 0.15, sooner: 2.5 };
const LIDS = 0.8;            // they take so long to open, or shut
const HIDDEN = 0.6;          // it is under once it is this much of the way down
const TIPS = 0.09;           // it goes down, and comes up, this much by the bow (radians)
const HOUSES = 0.4;          // its gun houses pay this share of the whole between them
const TOLD = 5;              // seconds after you arrive that you are told of it
/** At its work it fires over the horizon as it lies up, each house so long after the lids… and never with you within `aside` of its line. */
const HORIZON = Object.freeze({ at: Object.freeze([2.2, 3.4]), high: 0.5, aside: 60 * Math.PI / 180 });
/** Sunk, it takes so long to go under, and lies so deep. */
export const SINKS = Object.freeze({ lasts: 11, deep: 54 });
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _e = new Euler(0, 0, 0, 'YXZ'), _v = new Vector3(), _way = new Vector3();

/**
 * The warship of `loop` (gen/diverloop.js planLoop) on `side`. `world` as walkerfight.js createWalker's, and `wet(x, z)`, whether there is water there. `beat` is its
 * loop, by the walkers' name; `houses` and `core` its parts, `aim` and `turrets` how its houses and its small guns are laid ({ yaw, pitch }), `place` where on its loop it is, and which way ({ x, z, yaw }), `clock` where it is in its
 * round, `stage` that by name (`under`, `guns`, `open`), `depth` how far down it is, 0 to 1, `under` that nothing reaches it, `lids` how far open, 0 to 1. `mode`: at `work`, in a `fight`, or `dead`.
 */
export function createDiver(world, loop, side) {
  const { sim, terrain } = world, water = terrain.plan.liquid.level, place = { x: 0, z: 0, yaw: 0, pace: 1 };
  const body = { id: world.id, role: 'diver', side, alive: true, friendly: false, arrival: 0, radius: DIVER.radius, plan: { radius: DIVER.radius }, hull: hullOf(DIVER), dmg: null, mount: null, flight: { position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() } };
  const w = {
    side, plan: DIVER, beat: loop, water, body, place, around: loop.from, clock: ROUND.under - ROUND.rises, stage: 'under', depth: 1, lids: 0, gone: 0,
    aim: DIVER.houses.map((g) => ({ yaw: g.rest, pitch: 0 })), turrets: DIVER.small.map((g) => ({ yaw: g.rest, pitch: 0 })), kicked: DIVER.houses.map(() => -Infinity),
    houses: DIVER.houses.map((g) => world.part('divergun', g.size)), core: world.part('divercore', DIVER.core.radius),
    attacks: null, step, has, takes, down, left: () => Math.max(0, w.core.dmg.hull) / w.core.dmg.hullMax,
    mode: 'work', get under() { return w.depth > HIDDEN; }, get open() { return w.stage === 'open' && w.lids > 0.5; },
    hits: walkerHits(sim.curve ?? 1), // what its attacks' damage goes by
    sunkAt: null, settled: false,
  };
  w.attacks = createAttacks(w, { ...world, now: () => sim.time });
  let away = 0, paid = 0, told = false, fell = 0, opened = 1, flinched = false, flinches = 0; // `opened`: what was left of its vents as the lids opened
  body.struck = (shot) => { if (shot.owner === 'player') wake(); }; // its hull hit
  sail(0);

  /** On round its loop, and everything of it where that is. */
  function sail(dt) {
    onLoop(loop, w.around, place);
    if (w.mode !== 'dead') w.around += (SAILS * dt) / place.pace;
    const { position, velocity, quaternion } = body.flight, transit = Math.sin(Math.PI * clamp(w.depth, 0, 1));
    const y = water - w.depth * DIVER.sink, was = position.y;
    position.set(place.x, y, place.z);
    velocity.set(-Math.sin(place.yaw) * SAILS, dt > 0 ? (y - was) / dt : 0, -Math.cos(place.yaw) * SAILS);
    if (w.mode === 'dead') velocity.set(0, 0, 0);
    quaternion.setFromEuler(_e.set(w.mode === 'dead' ? 0 : (rising() ? TIPS : -TIPS) * transit, place.yaw, 0));
    DIVER.houses.forEach((g, i) => stand(w.houses[i], g.at[0], g.at[1] + 5, g.at[2]));
    stand(w.core, ...DIVER.core.at);
    w.core.up.set(0, 1, 0).applyQuaternion(quaternion);
  }
  function stand(part, x, y, z) {
    part.flight.position.set(x, y, z).applyQuaternion(body.flight.quaternion).add(body.flight.position);
    part.flight.velocity.copy(body.flight.velocity);
  }
  /** Whether it is coming up, the sea boiling over it. */
  function rising() { return w.stage === 'under' && w.clock > ROUND.under - ROUND.rises; }

  /** Its round goes on. */
  function turn(dt) {
    const was = w.stage, boiled = rising();
    if (w.mode === 'fight' && w.stage === 'open' && w.lids >= 1 && !flinched && opened - w.left() >= FLINCH.share) flinch(dt);
    w.clock = (w.clock + dt) % WHOLE;
    if (flinched && w.stage === 'under' && w.clock >= ROUND.sinks) {
      flinched = false;
      w.clock += FLINCH.sooner;
    }
    const t = w.clock;
    w.stage = t < ROUND.under ? 'under' : t < ROUND.under + ROUND.guns ? 'guns' : 'open';
    // Sunk by the first `sinks` of it, and up by the last of the `rises`, the sea boiling over it before it stirs.
    w.depth = w.stage !== 'under' ? 0 : t < ROUND.sinks ? ease(t / ROUND.sinks) : 1 - ease((t - ROUND.under + ROUND.rises * 0.72) / (ROUND.rises * 0.72));
    w.lids = w.stage === 'open' ? Math.min(1, (t - ROUND.under - ROUND.guns) / LIDS) : Math.max(0, w.lids - dt / (LIDS / 2));
    if (rising() && !boiled) world.tell('boil', _v.set(place.x, water, place.z), null);
    if (w.stage === was) return;
    if (w.stage === 'open') opened = w.left();
    world.tell({ under: 'dives', guns: 'up', open: 'opens' }[w.stage], w.stage === 'open' ? w.core.flight.position : body.flight.position, null);
  }

  /** It shuts its lids early, once what its guns have begun is done, and dives: its clock goes on to there, by the end of this step. No sooner than it would have: nothing. */
  function flinch(dt) {
    const left = Math.max(ATTACKS.steam.warn, w.attacks.busy());
    if (WHOLE - w.clock - dt <= left) return;
    flinched = true;
    w.clock = WHOLE - left - dt;
    w.attacks.cover();
    world.tell('flinch', w.core.flight.position, null, { first: flinches++ === 0 });
  }

  /** Whether `ship` is one of its parts. */
  function has(ship) { return ship === w.core || w.houses.includes(ship); }

  /** You turn it on you, or hit it again. */
  function wake() {
    if (w.under || w.mode === 'dead') return;
    away = 0;
    if (w.mode !== 'work') return;
    w.mode = 'fight';
    w.attacks.begin();
    world.tell('woken', body.flight.position, null);
  }
  /** It goes back to its work, hurt as it is. */
  function calm() {
    w.mode = 'work';
    w.attacks.end();
    world.tell('calm', body.flight.position, null);
  }

  /** A hit by `by` on part `ship`: whether it hurts it. Your fire turns it on you; your wing's does nothing to it at its work; nothing reaches it under water, nor its core with the lids shut. */
  function takes(ship, by) {
    if (by === 'player') wake();
    return w.mode === 'fight' && !w.under && !(ship === w.core && !w.open);
  }

  /** Its part `ship` is gone, by `by`: a gun house, or its core and so the whole of it. Pays its share: with the core, all not paid yet. */
  function down(ship, by) {
    const whole = 10 * walkerPay(sim.sector), at = ship.flight.position;
    if (ship !== w.core) {
      w.gone++;
      const due = Math.round((whole * HOUSES * w.gone) / DIVER.houses.length);
      world.pay(due - paid, ship, by);
      paid = due;
      world.tell('gun', at, null, { gun: DIVER.houses[w.houses.indexOf(ship)].name });
      return;
    }
    w.mode = 'dead';
    w.attacks.end();
    w.sunkAt = sim.time;
    fell = w.depth;
    world.pay(whole - paid, ship, by);
    paid = whole;
    world.patch(_v.copy(at).setY(Math.max(at.y, water + 12)));
    for (const h of w.houses) if (h.alive) world.drop(h);
    world.tell('sunk', at, null);
  }

  /** At its work: up, it shells the horizon, never your way. */
  function works(dt) {
    const p = sim.player;
    if (!told && sim.time > TOLD) {
      told = true;
      world.say();
    }
    if (!w.under && world.seen() && p.flight.position.distanceTo(body.flight.position) < WAKES.near) return wake();
    const t = w.clock - ROUND.under;
    DIVER.houses.forEach((g, i) => {
      const aim = w.aim[i], fires = w.houses[i].alive && t > -1 && aside(p, i), high = fires && t < ROUND.guns ? HORIZON.high : 0;
      aim.pitch += clamp(high - aim.pitch, -0.6 * dt, 0.6 * dt);
      aim.yaw = wrap(aim.yaw + clamp(wrap(g.rest - aim.yaw), -dt, dt));
      const at = HORIZON.at[i];
      if (!(fires && t >= at && t - dt < at)) return;
      w.kicked[i] = sim.time;
      _way.set(0, Math.sin(aim.pitch), (i ? 1 : -1) * Math.cos(aim.pitch)).applyQuaternion(body.flight.quaternion);
      world.tell('horizon', _v.fromArray(g.at).applyQuaternion(body.flight.quaternion).add(body.flight.position).addScaledVector(_way, 31), null, { gun: 'shells', way: _way.clone() });
    });
  }
  const aside = ({ flight: { position: p } }, i) => Math.abs(wrap(Math.atan2(-(p.x - place.x), -(p.z - place.z)) - place.yaw - DIVER.houses[i].rest)) > HORIZON.aside;

  function fights(dt) {
    const p = sim.player;
    away = p.alive && p.flight.position.distanceTo(body.flight.position) < WAKES.far ? 0 : away + dt;
    if (away >= WAKES.forgets) return calm();
    w.attacks.step(dt, w.stage === 'under' && !rising() ? 0 : WHOLE - w.clock);
  }

  /** A step of `dt`: before the shots move, so they meet it where it is now. */
  function step(dt) {
    if (w.settled) return;
    if (w.mode === 'dead') {
      const t = (sim.time - w.sunkAt) / SINKS.lasts;
      w.depth = fell + (SINKS.deep / DIVER.sink - fell) * clamp(t, 0, 1) ** 2;
      w.settled = t >= 1;
    } else turn(dt);
    sail(dt);
    if (w.mode === 'fight') fights(dt);
    else if (w.mode === 'work') works(dt);
  }
  return w;
}
