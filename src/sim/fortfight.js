// The sky fortress over a city, a lava world or a gas giant (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky
// fortress"): never an objective. It drifts round its loop (gen/fortloop.js) over everything that stands there. Its four fans, its
// guns and its core are ships of the sim's (roles `fortfan`, `fortgun`, `fortcore`), stood here each step; the rest of it is one
// hull ships are pushed out of and shots stop on. How it flies and lists is sim/fort.js's.
//
// Hit, or come too close to, it turns on you (sim/fortattacks.js) and launches; two of its fans gone, it lists, sinks, launches no
// more, and the plates under its keel fall open on its core; the core gone, it breaks up in the air. The world makes it, steps it and
// pays for it, as a walker.
import { Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';
import { hullOf } from './boss.js';
import { createFort } from './fort.js';
import { ANSWER, createAttacks } from './fortattacks.js';
import { LAUNCHES, kindsAt, launchesFrom } from './fortlaunch.js';
import { WAKES, walkerHits, walkerPay } from './walkerfight.js';

const FANS = 0.4;     // the fans that bring it down pay this share of the whole between them
const FALLEN = 15;    // its core is open to you once it has sunk so far: its plates are down
const TOLD = 5;       // seconds after you arrive that you are told of it
const OVER = 0.5;     // its guns are hit for so much of their size over their pivots…
const FLAK_OVER = 13; // …and its flak, sunk in its deck, for so much
const PLATES = FORT.solids.findIndex((s) => s.center[1] === FORT.core.at[1]); // the house round its core
const _v = new Vector3();

/**
 * The fortress of `loop` (gen/fortloop.js planFortLoop) on `side`, `navy`'s build. `world` as walkerfight.js createWalker's, `room()`, how many more ships may fly, and `launch(role, at, way, pays)`, one of its own made
 * there, or null while the sky is full. It is a fort (sim/fort.js), and `beat` its loop, by the walkers' name; `fans`, `guns` (its six turrets, then its flak) and `core` its parts; `open`,
 * its core bare to your fire. `mode`: at `work`, in a `fight`, or `dead`.
 */
export function createFortFight(world, loop, side, navy) {
  const { sim } = world, fort = createFort(sim, navy, loop), fly = fort.step, whole = hullOf(FORT), bared = hullOf({ solids: FORT.solids.filter((_, i) => i !== PLATES) });
  const body = Object.assign(fort.body, { id: world.id, role: 'fort', side, alive: true, friendly: false, arrival: 0, plan: { radius: FORT.radius }, hull: whole, dmg: null, mount: null });
  const states = [...fort.turrets, fort.flak], guns = [...FORT.turrets, FORT.flak];
  const sector = sim.curve ?? 1;
  const more = launchesFrom(world.fork('launches'), sector);
  let away = 0, paid = 0, told = false, gone = 0, stings = 1 - ANSWER.core; // …its core worn down to so much, it answers again
  Object.assign(fort, {
    side, plan: FORT, beat: loop, gone: 0, attacks: null,
    fans: FORT.fans.map((f) => world.part('fortfan', f.size)), guns: guns.map((g) => world.part('fortgun', g.size)), core: world.part('fortcore', FORT.core.size),
    hits: walkerHits(sector), // what its attacks' damage goes by
    loads: Array.from({ length: LAUNCHES }, more), more, brings: kindsAt(sector), // what its next launches bring (roles), what one after those does, and every kind that may come
    step, has, takes, down, remains, opensAt: FORT.core.hull / (FORT.core.hull + FORT.falls * FORT.fans[0].hull),
  });
  Object.defineProperty(fort, 'open', { get: () => fort.bare && fort.place.sunk >= FALLEN });
  body.struck = (shot) => { if (shot.owner === 'player') wake(); }; // its hull hit
  fort.attacks = createAttacks(fort, { ...world, sector, now: () => sim.time });
  stand();

  /** Everything of it where it hangs now. */
  function stand() {
    const { velocity, quaternion } = body.flight;
    const put = (part, [x, y, z], up = 0) => { fort.out([x, y + up, z], part.flight.position); part.flight.velocity.copy(velocity); part.up.set(0, 1, 0).applyQuaternion(quaternion); };
    FORT.fans.forEach((f, i) => put(fort.fans[i], f.at));
    guns.forEach((g, i) => put(fort.guns[i], g.at, g === FORT.flak ? FLAK_OVER : g.size * OVER));
    put(fort.core, FORT.core.at);
    fort.core.up.negate(); // (what is hit from below)
  }

  /** The share left to get through, for the bar: the fans nearest to going, as many as bring it down, then its core; `opensAt`, where on that its core is bare. */
  function remains() {
    const worn = fort.fans.map((f) => 1 - Math.max(0, f.dmg.hull) / f.dmg.hullMax).sort((a, b) => b - a).slice(0, FORT.falls).reduce((a, b) => a + b, 0) / FORT.falls;
    return (1 - fort.opensAt) * (1 - worn) + fort.opensAt * fort.left;
  }

  /** Whether `ship` is one of its parts. */
  function has(ship) { return ship === fort.core || fort.fans.includes(ship) || fort.guns.includes(ship); }

  /** You turn it on you, or hit it again. */
  function wake() {
    if (fort.mode === 'dead') return;
    away = 0;
    if (fort.mode !== 'work') return;
    fort.mode = 'fight';
    fort.attacks.begin();
    world.tell('woken', body.flight.position, null);
  }
  /** It goes back to its work, hurt as it is. */
  function calm() {
    fort.mode = 'work';
    fort.attacks.end();
    world.tell('calm', body.flight.position, null);
  }

  /** A hit by `by` on part `ship`: whether it hurts it. Your fire turns it on you; your wing's does nothing to it at its work; nothing reaches its core till its plates are down. */
  function takes(ship, by) {
    if (by === 'player') wake();
    return fort.mode === 'fight' && !(ship === fort.core && !fort.open);
  }

  /** Its part `ship` is gone, by `by`: a gun, a fan, or its core and so the whole of it. Pays its share: with the core, all not paid yet. */
  function down(ship, by) {
    const whole_ = 10 * walkerPay(sim.sector), at = ship.flight.position, fan = fort.fans.indexOf(ship);
    if (fan >= 0) {
      const was = fort.bare;
      fort.lose(fan);
      gone++;
      fort.gone = Math.min(gone, FORT.falls);
      const due = Math.round((whole_ * FANS * fort.gone) / FORT.falls);
      world.pay(due - paid, ship, by);
      paid = due;
      world.tell(fort.bare && !was ? 'falls' : 'fan', at, null);
      if (fort.mode === 'fight') fort.attacks.answer();
    } else if (ship !== fort.core) {
      states[fort.guns.indexOf(ship)].alive = false;
      world.tell('gun', at, null, { gun: ship === fort.guns.at(-1) ? 'flak' : 'guns' });
    } else {
      fort.attacks.end();
      fort.attacks.burns();
      fort.left = 0;
      fort.die();
      body.alive = false; // (it comes apart: nothing is pushed out of it any more, nor stops on it)
      world.pay(whole_ - paid, ship, by);
      paid = whole_;
      world.patch(_v.copy(at));
      for (const p of [...fort.fans, ...fort.guns]) if (p.alive) world.drop(p);
      world.tell('broken', at, null);
    }
  }

  /** At its work: it drifts, its guns at rest. */
  function works(dt) {
    if (!told && sim.time > TOLD) {
      told = true;
      world.say();
    }
    if (world.seen() && sim.player.flight.position.distanceTo(body.flight.position) < WAKES.near) return wake();
    guns.forEach((g, i) => fort.lay(g, states[i], null, dt));
  }

  function fights(dt) {
    const p = sim.player;
    away = p.alive && p.flight.position.distanceTo(body.flight.position) < WAKES.far ? 0 : away + dt;
    if (away >= WAKES.forgets) return calm();
    if (fort.left <= stings + 1e-9 && fort.left > 0) {
      stings -= ANSWER.core;
      fort.attacks.answer();
    }
    fort.attacks.step(dt);
  }

  /** A step of `dt`: before the shots move, so they meet it where it is now. */
  function step(dt) {
    if (fort.settled) return;
    fly.call(fort, dt);
    if (fort.mode === 'dead') return;
    if (fort.open && body.hull === whole) body.hull = bared;
    fort.left = Math.max(0, fort.core.dmg.hull) / fort.core.dmg.hullMax;
    stand();
    if (fort.mode === 'fight') fights(dt);
    else works(dt);
    fort.attacks.launches(dt);
  }
  return fort;
}
