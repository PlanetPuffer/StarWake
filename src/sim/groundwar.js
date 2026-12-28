// Two armies over a strip of ground (the ground war design, §2 and §3): five places, each held by a side, squads of three that
// drive the lanes between them, stop in the scrapes dug there, fire, are hit and burn, and take a place once its guns are gone.
// The ground itself is gen/battlefield.js; how a vehicle drives, aims and fires is vehicles.js, handed here what a battle asks
// of it. Behind a debug key so far: nothing is won or paid, and squads come for as long as you stay.
import { createRng } from '../core/rng.js';
import { APART, LANES, PLACES, POST, SCRAPE } from '../gen/battlefield.js';
import { hostile } from './sides.js';
import { gunFire } from './spotted.js';
import { gunPoint, pivotPoint, turnPivot } from './pivots.js';
import { createVehicles, leftOf, squadOf } from './vehicles.js';
import { createWarAir } from './warair.js';
import { Vector3 } from 'three';

/** Whose the places are as it begins, from your end: yours, nobody's, theirs. */
export const ROLES = Object.freeze({ attack: [1, 0, 4], push: [2, 1, 2], defend: [4, 0, 1] });
/** A battle's vehicles are drawn, hit and driven this much larger than Cairn's: from 150 up those looked small. */
export const LARGER = 1.25;
/** The most of a side that drive at once, and how long after one squad of it the next sets out (s). */
export const ARMY = 12, SQUAD = 3, NEXT = [7, 12];
/** A bunker: its hull, and its two guns, which fire in turn at whoever is before them, a flier of the other side first. */
export const BUNKER = Object.freeze({ hull: 260, reach: 300, every: 0.4, damage: 3, shot: 260, spread: 1.4 });
/** The share of its damage a gun does: yours at what you hit a moment ago, and at the rest; theirs at what is yours on the ground. What stands in a scrape takes this much of either's. */
export const FIRE = Object.freeze({ spotted: 0.65, yours: 0.15, theirs: 0.2, dugIn: 0.6 });
/** A place falls with its guns gone and a vehicle of the other side within `near` of its mast along the strip, none of its own there, for `for` seconds. */
export const TAKES = Object.freeze({ near: 60, for: 4 });

const UP_TO = 2;                 // they come up to where their own fight at this many times their speed
const BEHIND = 150;              // that is, till they are this near to their own foremost
const STAND_OFF = Object.freeze({ vehicle: 75, stand: 95 }); // a tank goes no nearer than this to what it shoots at, along the strip
const MEETS = 46;                // nor to a vehicle of theirs on its own lane, whether it sees that or not
const SITS = [7, 14];            // s it fights from one scrape before it goes on to the next
const TRAILS = Object.freeze({ flaktank: 55, siegegun: 130 }); // these two keep this far behind the foremost tank of their side
const PAST = 24;                 // they go this far past the mast of the place they are to take
const BACKS = Object.freeze({ odds: 0.2, under: 0.5, by: 55, speed: 0.7, waits: 12 }); // one in so many, hurt under so much of its hull, backs off so far, at this share of its speed, and holds there for so long (s)
const ROOM = 45;                 // a squad sets out only where nobody stands this near to its places
const BLOCKS = 60;                // one that keeps back drives on all the same with a tank of its own this near behind it on its lane
const LOOK = 0.5;                // s between a bunker's looks for a foe
const AIM_UP = 2.5;              // a shot at a vehicle is laid this far over its middle: at its turret, which shows over a scrape's lip
const KINDS = Object.freeze(['stand', 'vehicle']);
const JOBS = Object.freeze({ tank: ['vehicle', 'stand'], siegegun: KINDS, flaktank: [] });
const TRIPLES = LANES.length - SQUAD + 1; // of the lanes, those side by side a squad may have
const BRINGS = ['tank', 'siegegun', 'flaktank', 'bunker'];

const _from = new Vector3(), _way = new Vector3();

/** The lanes of `field` as `side`'s vehicles drive them (`way` 1: yours, from your end; -1: theirs), as createVehicles asks for them. */
function lanesOf(field, way, ways) {
  return field.lanes.map(({ points }) => {
    const mine = way > 0 ? points : [...points].reverse(), left = leftOf(mine), n = mine.length - 1;
    return { way: ways[0], points: mine, breach: n, hold: n, left, rank: left };
  });
}

/**
 * The battle over `field` (gen/battlefield.js): `yours` and `theirs` the two navies, `role` one of ROLES. `world`: `{ sim, emit, spent, clear, arms, drawn(side, kind), vehicle(side, hull, x, z, yaw, body, paint), gun(side, x, z, yaw) (a post's flak gun) }` and what createWarAir asks for (its `sector` the place on the curve),
 * as createBaseFight has them. What a ground fight is asked it answers as that does (`sim.groundFight`).
 */
export function createGroundWar(world, { seed, sector, yours, theirs, role = 'push', field }) {
  const { sim, emit } = world, rng = createRng(seed).fork('ground war'), { at } = field, [mine, open] = ROLES[role];
  const along = (ship) => at.u(ship.flight.position.x, ship.flight.position.z);
  const places = field.places.map((p, i) => ({ ...p, n: i, side: i < mine ? yours : i < mine + open ? null : theirs, held: 0, by: null, gun: null, bunker: null, spot: p.mast, from: { gun: p.gun, bunker: p.bunker } }));
  const armies = [yours, theirs].map((side, k) => ({ side, way: k ? -1 : 1, fore: -Infinity, next: 0, sent: rng.int(0, TRIPLES - 1), marks: [], prey: null, foe: null, driven: null, lanes: null }));
  armies[0].foe = armies[1];
  armies[1].foe = armies[0];
  armies[0].prey = []; // (theirs go for you and your wing, as at Cairn, and with neither in reach for your navy's fliers)
  const flying = []; // …these
  const bunkers = [], stands = [];

  /** How far along its own way what stands at `u` is, for army `a`. */
  const on = (a, u) => (a.way > 0 ? u : (PLACES - 1) * APART - u);

  // ---------- how one drives ----------

  /** Whether something of theirs, on the lane `v` drives, is close ahead. */
  function meets(a, v, u) {
    const { list } = a.foe.driven;
    for (let i = 0; i < list.length; i++) if (list[i].ship.alive && list[i].war.lane === v.war.lane) { const d = on(a, along(list[i].ship)) - u; if (d > 0 && d < MEETS) return true; }
    return false;
  }
  /** Whether `v` stands in the way of a tank of its own on its lane. */
  function blocks(a, v, u) {
    const { list } = a.driven;
    for (let i = 0; i < list.length; i++) if (list[i].kind === 'tank' && list[i].ship.alive && list[i].war.lane === v.war.lane) { const d = u - on(a, along(list[i].ship)); if (d > 0 && d < BLOCKS) return true; }
    return false;
  }
  /** How many times its speed `v` of army `a` drives at now (see createVehicles' `pace`). */
  function pace(a, v, dt) {
    const { war, ship } = v, u = on(a, along(ship)), p = ship.flight.position;
    if (war.backs === null && ship.dmg.hull < ship.dmg.hullMax * BACKS.under) war.backs = rng.chance(BACKS.odds) ? BACKS.by : 0;
    if (war.backs > 0) {
      war.backs -= BACKS.speed * v.st.speed * dt;
      war.dug = false;
      war.holds = BACKS.waits;
      return -BACKS.speed;
    }
    if (war.holds > 0) { war.holds -= dt; return 0; }
    const own = v.kind === 'tank' || blocks(a, v, u) ? Infinity : a.fore - TRAILS[v.kind];
    if (u >= Math.min(own, a.limit) || meets(a, v, u)) return 0;
    const aim = v.kind === 'tank' && v.aim?.e.alive ? v.aim : null;
    if (aim) {
      if (on(a, along(aim.e)) - u < STAND_OFF[aim.kind]) return 0;
      if (war.sits > 0) { war.sits -= dt; return 0; }
    }
    // The next scrape on its lane: it stops there while it has something to shoot at.
    const s = war.scrapes[war.next];
    if (!s) war.dug = false; // (past the last)
    else {
      const d = on(a, s.u) - u;
      war.dug = Math.hypot(s.x - p.x, s.z - p.z) < SCRAPE.long * 0.6;
      if (d < 0.5) { war.next++; if (aim && v.kind === 'tank') war.sits = rng.range(...SITS); }
    }
    return a.fore - u > BEHIND ? UP_TO : 1;
  }

  // ---------- the two armies ----------

  for (const a of armies) {
    const ways = Array.from({ length: TRIPLES }, (_, w) => ({ from: 'end', w, points: null, breach: 0 })), lanes = lanesOf(field, a.way, ways);
    for (const way of ways) way.points = lanes[way.w + 1].points.map(({ x, z }) => [x, z]);
    const scrapes = LANES.map((_, l) => field.scrapes.filter((s) => s.lane === l).sort((p, q) => a.way * (p.u - q.u)));
    a.lanes = lanes;
    a.scrapes = scrapes;
    a.driven = createVehicles({ sim, emit, spent: world.spent, drawn: (kind) => world.drawn(a.side, kind), vehicle: (...of) => world.vehicle(a.side, ...of), arms: world.arms, clear: world.clear }, {
      ground: {
        ways, lane: (w, kind, i) => lanes[w + i], closes: () => null, route: () => null, tall: () => false,
        marks: a.marks, jobOf: (kind) => JOBS[kind], atGoal: KINDS, reached() {},
        prey: a.prey, also: a.prey ? null : flying, pace: (v, dt) => pace(a, v, dt), aimUp: AIM_UP, leans: true, size: LARGER,
      }, rng: rng.fork(`${a.side} drives`), squad: squadOf,
    });
  }
  /** What a battle keeps of each of a squad: its lane, the scrapes on it and which is next, how long it still sits in one, whether it is `dug` in, and whether it backs off when hurt (null: not yet asked). */
  function enlist(a, squad, w) {
    squad.forEach((v, i) => {
      const lane = w + i, u = on(a, along(v.ship)), scrapes = a.scrapes[lane];
      let next = scrapes.findIndex((s) => on(a, s.u) > u);
      if (next < 0) next = scrapes.length;
      v.war = { lane, scrapes, next, sits: 0, dug: false, backs: null, holds: 0 };
      v.ship.ai.war = v.war;
      a.foe.marks.push({ e: v.ship, kind: 'vehicle' });
    });
  }
  /** Whether nobody stands where a squad on the threes `w` would set out from. */
  function clearAt(a, w) {
    for (const { driven: { list } } of armies) for (let i = 0; i < list.length; i++) if (list[i].ship.alive) for (let l = w; l < w + SQUAD; l++) {
      const { x, z } = a.lanes[l].points[0], p = list[i].ship.flight.position;
      if (Math.hypot(p.x - x, p.z - z) < ROOM) return false;
    }
    return true;
  }
  /** The next squad of `a` sets out from its end of the strip, on the threes `w`. */
  function send(a, w) {
    const [x, z] = [a.lanes[w + 1].points[0].x, a.lanes[w + 1].points[0].z];
    enlist(a, a.driven.setDown('end', { x, z }, null, null, w), w);
  }
  /** Those that stand on the ground as it begins: four squads, the first nearest to where the two meet. */
  function drawUp(a) {
    const line = a.line;
    for (let k = 0; k * SQUAD < ARMY; k++) {
      const w = a.sent++ % TRIPLES, back = line - [20, 85, 160, 240][k], first = a.lanes[0].points[0].u;
      enlist(a, a.driven.place(w, (i) => Math.max(1, Math.round(Math.abs((a.way > 0 ? back : (PLACES - 1) * APART - back) - first) / 20) - (i === 2 ? 2 : 0) - (i === 1 ? 1 : 0))), w);
    }
  }

  // ---------- the places ----------

  /** The first place along `a`'s way that is not `a`'s: the one it may take, for a place can fall only once the one before it has. */
  function goal(a) {
    for (let k = 0; k < PLACES; k++) { const p = places[a.way > 0 ? k : PLACES - 1 - k]; if (p.side !== a.side) return p; }
    return null;
  }
  const guarded = (p) => Boolean(p.gun?.alive || p.bunker?.alive);
  /** Gun and bunker of place `p`, as it begins. */
  function fortify(p) {
    const a = armies.find(({ side }) => side === p.side);
    if (!a) return;
    const yaw = Math.atan2(-Math.sin(field.heading) * a.way, Math.cos(field.heading) * a.way);
    p.gun = world.gun(a.side, p.from.gun.x, p.from.gun.z, yaw);
    const { plan, paint } = world.drawn(a.side, 'bunker');
    p.bunker = world.vehicle(a.side, BUNKER.hull, p.from.bunker.x, p.from.bunker.z, yaw, plan, paint);
    Object.assign(p.bunker.ai, { hitBy: -1, out: 1, charge: 0, shots: 0 });
    bunkers.push({ ship: p.bunker, a, look: rng.range(0, LOOK), wait: rng.range(0, 1), foe: null });
    for (const e of [p.gun, p.bunker]) { stands.push(e); a.foe.marks.push({ e, kind: 'stand' }); }
  }
  /** Whether any vehicle of `a` is at place `p`. */
  function standsAt({ driven: { list } }, p) {
    for (let i = 0; i < list.length; i++) if (list[i].ship.alive && Math.abs(along(list[i].ship) - p.u) < TAKES.near) return true;
    return false;
  }
  /** Whoever stands at the places over `dt`, and any that falls to them. */
  function hold(dt) {
    for (const a of armies) {
      const p = goal(a);
      for (let i = 0; i < PLACES; i++) if (places[i] !== p && places[i].by === a.side) Object.assign(places[i], { by: null, held: 0 }); // (half taken, and out of reach again)
      if (!p) continue;
      const here = !guarded(p) && standsAt(a, p) && !standsAt(a.foe, p);
      p.by = here ? a.side : p.by === a.side ? null : p.by;
      if (p.by !== a.side) { if (p.by === null) p.held = 0; continue; }
      p.held += dt;
      if (p.held < TAKES.for) continue;
      const was = p.side;
      Object.assign(p, { side: a.side, held: 0, by: null });
      emit({ type: 'placeTaken', n: p.n, by: a.side, from: was, pos: new Vector3(p.mast.x, sim.terrain.surfaceAt(p.mast.x, p.mast.z), p.mast.z) });
    }
  }
  /** How far each army has come, and how far it may go: past the mast of the place it is to take. */
  function lines() {
    for (const a of armies) {
      a.fore = -Infinity;
      const { list } = a.driven;
      for (let i = 0; i < list.length; i++) if (list[i].kind === 'tank' && list[i].ship.alive) a.fore = Math.max(a.fore, on(a, along(list[i].ship)));
      if (a.fore === -Infinity) a.fore = 0;
      const p = goal(a);
      a.limit = (p ? on(a, p.u) : (PLACES - 1) * APART) + PAST;
    }
  }

  // ---------- the bunkers ----------

  const seen = (e, from) => e.alive && !e.unseen && !(e.arrival > 0) && e.flight.position.distanceTo(from) <= BUNKER.reach;
  /** Whom bunker `b` fires at: a flier of the other side, you or yours if it is theirs, else the nearest on the ground. */
  function foeOf(b) {
    const { ship, a } = b, from = pivotPoint(ship, 0, _from);
    let best = null, least = Infinity;
    const look = (e, near = 1) => {
      if (!seen(e, from)) return;
      const d = e.flight.position.distanceTo(from) * near;
      if (d < least && inFront(ship, e) && world.clear(from, e.flight.position, e)) [best, least] = [e, d];
    };
    if (a.prey) for (const e of a.prey) look(e);
    else { look(sim.player, 0.6); for (const w of sim.wing) if (w.side === sim.player.side) look(w); for (const e of flying) look(e); }
    if (!best) for (const m of a.marks) if (m.kind === 'vehicle') look(m.e);
    return best;
  }
  const inFront = (ship, e) => { _way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion); const p = ship.flight.position, q = e.flight.position; return (q.x - p.x) * _way.x + (q.z - p.z) * _way.z > 0.35 * Math.hypot(q.x - p.x, q.z - p.z); };
  function fireBunker(b, dt) {
    const { ship } = b;
    b.look -= dt;
    b.wait -= dt;
    if (b.look <= 0) { b.look += LOOK; b.foe = foeOf(b); }
    if (!b.foe?.alive || ship.stun > 0) return;
    const off = turnPivot(ship, 0, world.arms.lead(pivotPoint(ship, 0, _from), b.foe, BUNKER, _way), dt);
    if (b.wait > 0 || off > 0.15) return;
    const g = ship.ai.shots++ % 2;
    b.wait = ship.ai.shots % 6 === 0 ? BUNKER.every * 4 : BUNKER.every; // in bursts, with gaps
    ship.pivots[0].fired = sim.time;
    world.arms.light(ship, gunPoint(ship, g, _from), world.arms.lead(_from, b.foe, BUNKER, _way), BUNKER);
  }

  // ---------- the whole of it ----------

  const sideOf = (id) => sides.get(id);
  const sides = new Map(); // by id, the dead too: a shot outlives who fired it
  const known = (e, side) => { sides.set(e.id, side); return e; };
  let looked = 0;
  const gone = (list, dead) => { let n = 0; for (let i = 0; i < list.length; i++) if (!dead(list[i])) list[n++] = list[i]; list.length = n; };
  const isGone = (m) => !m.e.alive, isDown = (b) => !b.ship.alive;

  places.forEach(fortify);
  lines();
  { // each army's first line, half way to the place it is to take; where no place lies between, the one with more room behind it stands further back
    for (const a of armies) a.line = a.limit - PAST - APART / 2;
    const back = armies[0].line > armies[1].line ? armies[0] : armies[1], gap = (PLACES - 1) * APART - armies[0].line - armies[1].line;
    back.line -= Math.max(0, APART / 2 - gap);
  }
  armies.forEach(drawUp);
  for (const e of stands) known(e, e.side);
  for (const a of armies) for (const v of a.driven.list) known(v.ship, a.side);
  const air = createWarAir({ ...world, fly: (side, ...of) => world.fly(side, ...of).map((e) => known(e, side)) }, { armies, places, field }, { rng: rng.fork('air'), sector });

  return {
    /** The places, from your end: `{ n, u, mast, side (who holds it, or null), held (s someone else has stood there), by }`. */
    places, field, yours, theirs, role,
    /** Whose ship, vehicle or gun `id` is or was, a navy; undefined for you, your wing and whatever is neither army's. */
    sideOf,
    /** Who fights over it (warair.js). */
    air,
    /** Both armies: `{ side, way, driven, marks }`, yours first. */
    armies,
    by: theirs,
    get vehicles() { return armies[1].driven.list; },
    brings: [...armies.flatMap(({ side }) => BRINGS.map((vehicle) => ({ vehicle, side }))), ...air.brings],
    /** Nothing ends it yet. */
    over: null,
    dropsLeft: () => 0,
    solid: [],
    /** What the goal line says. */
    get goal() { let n = 0; for (const p of places) if (p.side === yours) n++; return `TAKE THEIR POSTS · ${n} OF ${PLACES} HELD`; },
    holds: (ship) => ship.friendly && ship.grounded,
    mark(ship) {
      ship.spottedAt = sim.time;
      air.mark(ship);
    },
    /** What a hit on `ship` by gun `source` of either army is worth: the whole of it on you and your wing, and of what a bombing run of yours drops. */
    takes(ship, source) {
      const by = sideOf(source);
      if (by === undefined || ship === sim.player || ship.wing || air.bombs(source)) return 1;
      if (!ship.grounded && by === yours) air.sting(ship, source);
      if (!ship.grounded && by !== yours) return 1;
      return (by === yours ? gunFire(ship, sim.time, FIRE.spotted, FIRE.yours) : FIRE.theirs) * (ship.ai?.war?.dug ? FIRE.dugIn : 1);
    },
    worth: () => 0,
    spill: () => 0,
    fell(ship, by) { air.fell(ship, by); },
    step(dt) {
      looked -= dt;
      if (looked <= 0) { // whom your armour's light guns and flak are for
        looked += LOOK;
        const { prey } = armies[0];
        prey.length = 0;
        for (const e of sim.enemies) if (e.alive && !e.grounded && !e.mount && hostile(yours, e.side)) prey.push(e);
        flying.length = 0;
        for (const e of air.ours) if (e.alive) flying.push(e);
        for (const b of air.bombers) if (b.ship.alive) flying.push(b.ship);
        for (const p of places) if (p.gun?.alive && p.gun.friendly) p.gun.ai.quarry = nearestOf(prey, p.gun);
      }
      lines();
      for (const a of armies) {
        a.driven.step(dt);
        gone(a.marks, isGone);
      }
      for (const b of bunkers) if (b.ship.alive) fireBunker(b, dt);
      gone(bunkers, isDown);
      air.step(dt);
      hold(dt);
      for (const a of armies) {
        a.next -= dt;
        if (a.next > 0 || a.driven.list.length + SQUAD > ARMY) continue;
        const n = a.driven.list.length, w = a.sent % TRIPLES;
        if (!clearAt(a, w)) { a.sent++; continue; } // (the next threes, a step later)
        a.next = rng.range(...NEXT);
        a.sent++;
        send(a, w);
        for (let i = n; i < a.driven.list.length; i++) known(a.driven.list[i].ship, a.side);
      }
    },
  };
}

/** The nearest of `list` to `ship`, or null. */
function nearestOf(list, ship) {
  let best = null, least = Infinity;
  for (const e of list) { const d = e.flight.position.distanceTo(ship.flight.position); if (d < least) [best, least] = [e, d]; }
  return best;
}

