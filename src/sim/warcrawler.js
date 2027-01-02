// The command crawler of each of two armies (the ground war design, section 7c), from CRAWLER.from on: four times a tank's length, it drives in with its army's
// first squads and stands off the lanes behind its side's last place. Nothing needs it broken: it holds no place and no squad waits for it. What shoots at it meets
// its flares (capitalflares.js, a capital's own), two quick guns, its flak, one cloud of smoke and a guard of four, each a part or a vehicle that can be lost;
// lost itself, two of its army's squads never set out and that army's flak tanks and racks are slower for the rest of the battle.
import { Vector3 } from 'three';
import { APART, PLACES } from '../gen/battlefield.js';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';
import { hullPoint } from './boss.js';
import { createFlares } from './capitalflares.js';
import { gunPoint, pivotPoint, reaches, turnPivot } from './pivots.js';
import { hostile } from './sides.js';
import { openCloud } from './smoke.js';
import { createVehicles, leftOf } from './vehicles.js';
import { WAITS } from './warwords.js';

/**
 * What it is: `from` which sector, its `hull` and `speed`; it stands `back` behind the middle of its side's last place, `aside` (so far off the middle, the first that lies even), and drives in over the last `drives` of that.
 * It throws `smokes` of its hull gone, and calls for fliers with `calls` gone and each `again` s after. Lost, `squads` of its army's never set out and `slower` times as long a rest is what its flak and racks take.
 */
export const CRAWLER = Object.freeze({ from: 8, hull: 1200, speed: 6, turns: 0.3, leans: 24, back: 150, aside: [300, 320, 340, 360, 380], drives: 60, smokes: 0.5, calls: 0.25, again: 40, squads: 2, slower: 1.5 });
/** Its flares: six as soon as `from` missiles are on their way to it and one is near (capitalflares.js FLARE_NEAR), then none for `gap` s; it never runs out. */
export const CRAWLER_FLARES = Object.freeze({ throws: Infinity, from: 2, gap: 12 });
/** A quick gun: a missile within `missiles` of it, one each `every` s (`skin` off one that takes more than a shot); with none, a few shots at a ship within `reach`, and a rest. */
export const QUICK = Object.freeze({ missiles: 120, every: 0.6, skin: 25, reach: 200, shots: 6, apart: 0.12, rest: 5, damage: 4, shot: 260, spread: 1.6 });
/** Its flak fires as a flak tank does; where it has two guns, each half as often. */
const TWO = Object.freeze({ burst: 3, rest: [3.5, 4.9] });
/** Its guard, `[kind, ahead, toward the lanes]` from its middle: none farther than 90. */
export const GUARD = Object.freeze([['shield', 68, 8], ['flaktank', 6, 66], ['tank', 52, 60], ['tank', -46, 62]]);

/** …and what the shield of that guard does besides: its wall is up toward whoever flies nearest within `watches` before anything has hit it, and `holds` so many times what another's does. */
const WARD = Object.freeze({ watches: 700, holds: 2.5 });

const LOOK = 0.25, ON = 0.14;    // s between a quick gun's looks for a mark, and how near it must point (radians)
const PUFFS = 0.45, TEARS = 0.35; // its smoke is two clouds in one, so far before and behind its middle (of its radius); s between two parts that come away
const EVEN = 70;                 // the ground so far round its place is looked at
const SAYS = Object.freeze([[0.5, "The crawler's taking hits. We could use you back there."], [0.25, "The crawler won't last much longer. We could use you back there."]]);
const LOST = Object.freeze({ yours: "We've lost the crawler. Two of our squads aren't coming.", theirs: "That's their crawler gone. Two of their squads aren't coming." });

const _from = new Vector3(), _way = new Vector3(), _at = new Vector3(), _to = new Vector3();

/** Where the crawler of army `a` stands on `field`, `high(x, z)` its ground: `{ u, v }`, the most even place clear of what is dug and strewn. */
function siteOf(a, field, high) {
  const { at, side, pits, belts, hulks, scrapes } = field, u = a.way > 0 ? -CRAWLER.back : (PLACES - 1) * APART + CRAWLER.back, strewn = [...pits, ...belts, ...hulks, ...scrapes];
  let best = null;
  for (const aside of CRAWLER.aside) {
    const v = side * aside, own = high(at.x(u, v), at.z(u, v));
    let cost = 0;
    for (let p = -EVEN; p <= EVEN; p += EVEN / 2) for (let q = -EVEN; q <= EVEN; q += EVEN / 2) cost = Math.max(cost, Math.abs(high(at.x(u + p, v + q), at.z(u + p, v + q)) - own));
    for (const s of strewn) if (Math.hypot(s.u - u, s.v - v) < EVEN) cost += 4;
    if (!best || cost < best.cost) best = { u, v, cost };
  }
  return best;
}

/**
 * The crawlers of `armies` (yours first) over `field`. `world` is groundwar.js's, with `addPart(host, role, { at, normal, hull, radius })` and `say(text)` besides; `ground`, what its own vehicles are handed that the army's are too (vehicles.js):
 * `{ weapons(a), also(a), spares(ship), aimUp, size, beside, wide, known(e, side, kind) }`; `call(a, crawler)` asks for the next lot of `a`'s fliers. `list`: `{ a, ship, v, parts, guard, foe (who last hit it) }`, one an army.
 */
export function createWarCrawlers(world, { armies, field, ground, call, rng }) {
  const { sim, emit } = world, high = (x, z) => sim.terrain.surfaceAt(x, z), list = armies.map(make);

  function make(a) {
    const site = siteOf(a, field, high), kinds = ['crawler', ...GUARD.map(([kind]) => kind)], toward = -Math.sign(site.v);
    const spots = [[0, 0], ...GUARD.map(([, ahead, aside]) => [ahead, aside * toward])];
    const lane = (i, way) => {
      const [ahead, across] = spots[i], points = [CRAWLER.drives, 0].map((back) => { const u = site.u + a.way * (ahead - back), v = site.v + across; return { x: field.at.x(u, v), z: field.at.z(u, v), u, v }; }), left = leftOf(points);
      return { way, points, breach: 1, hold: 1, left, rank: left };
    };
    const ways = [{ from: 'end', points: null, breach: 0 }], weapons = ground.weapons(a), c = { a, site, ship: null, v: null, parts: [], quick: [], flares: null, guard: null, foe: null, cloud: null, tears: 0, calls: 0, said: 0, down: false };
    const driven = createVehicles({ sim, emit, spent: world.spent, drawn: (kind) => world.drawn(a.side, kind, ground.size), vehicle: (...of) => world.vehicle(a.side, ...of), arms: world.arms, clear: world.clear }, {
      ground: {
        ways, lane: (w, kind, i) => lane(i, ways[0]), closes: () => null, route: () => null, tall: () => false, marks: [], jobOf: () => [], atGoal: [], reached() {},
        prey: a.prey, also: ground.also(a), spares: a.prey ? null : ground.spares, mute: () => a.shaken > 0, pace: () => 1, slow: () => a.slow, weapons: { ...weapons, shield: { ...weapons.shield, ...WARD }, crawler: { ...weapons.flaktank, hull: CRAWLER.hull, speed: CRAWLER.speed, turns: CRAWLER.turns, leans: CRAWLER.leans } }, bears: () => false, aimUp: ground.aimUp, leans: true, size: ground.size, beside: ground.beside, wide: ground.wide, foeBy,
      }, rng: rng.fork(a.side), squad: () => kinds,
    });
    const [v, ...guard] = driven.place(0, () => 0), { ship } = v, look = ATTACKERS[ship.plan.design], s = ship.plan.radius / look.reach, two = look.turrets.filter((t) => t.of.startsWith('flak')).length > 1;
    ship.crew = [];
    ship.lasting = true; // (its wreck lies there to the end)
    ship.ai.gone = []; // the parts of it that are shot off, by their names in its drawing
    for (const p of look.parts) {
      const at = (q) => [q[0] * s, (q[1] - look.foot) * s, q[2] * s], part = world.addPart(ship, p.kind === 'flares' ? 'crawlerrack' : 'crawlergun', { at: at(p.at), normal: p.side ? [p.side, 0, 0] : [0, 1, 0], hull: p.hull, radius: p.radius * s });
      Object.assign(part, { of: p.name, grounded: true, friendly: ship.friendly, objective: false, mouth: p.mouth ? new Vector3(...at(p.mouth)) : null, flank: p.side });
      part.ai.hitBy = -1;
      ground.known(part, a.side);
      c.parts.push(part);
    }
    v.guns = [];
    look.turrets.forEach(({ of }, k) => {
      const part = c.parts.find((p) => p.of === of), gun = { k, part, wait: rng.range(0.5, 2) };
      if (part.of.startsWith('flak')) v.guns.push(Object.assign(gun, { mark: null, near: null, shots: 0, late: 0, st: two ? { ...v.st, ...TWO } : v.st }));
      else c.quick.push(Object.assign(gun, { on: null, near: null, shots: 0, look: 0 }));
    });
    const mouth = (first) => { // the rack on the side that comes from, unless it is gone
      const flank = _at.copy(first.pos).sub(ship.flight.position).dot(_way.set(1, 0, 0).applyQuaternion(ship.flight.quaternion)) < 0 ? -1 : 1, rack = c.parts.find((p) => p.mouth && p.flank === flank);
      return rack.alive ? hullPoint(ship, rack.mouth, new Vector3()) : null;
    };
    c.flares = createFlares(ship, { sim, emit, newId: world.newId }, { ...CRAWLER_FLARES, theirs: (o) => against(c, o), aimed: (o) => isAt(c, o), mouth });
    for (const g of [v, ...guard]) ground.known(g.ship, a.side, g.kind);
    return Object.assign(c, { ship, v, guard, driven });
  }

  /** Whether `o` is a missile of whoever `c` fights, and whether it is after `c` or a part of it. */
  const against = (c, o) => o.kind === 'missile' && (o.owner === 'enemy' ? Boolean(o.side) && hostile(o.side, c.a.side) : !c.ship.friendly);
  const isAt = (c, o) => o.target === c.ship || o.target?.mount?.host === c.ship;
  /** Whose the id `by` is, of all that may have fired at one. */
  function foeBy(by) {
    if (sim.player.id === by) return sim.player;
    return sim.wing.find((e) => e.id === by) ?? sim.enemies.find((e) => e.id === by) ?? null;
  }

  /** Who hit `c` or a part of it since the last step: its shield turns to them, and its fliers go for them. */
  function struck(c) {
    let by = -1;
    if (c.ship.ai.hitBy >= 0) [by, c.ship.ai.hitBy] = [c.ship.ai.hitBy, -1];
    for (const p of c.parts) if (p.ai.hitBy >= 0) [by, p.ai.hitBy] = [p.ai.hitBy, -1];
    if (by < 0) return;
    c.foe = foeBy(by) ?? c.foe;
    for (const g of c.guard) if (g.wall && g.ship.alive) g.ship.ai.hitBy = by;
  }
  /** Its smoke, once: whoever is outside loses it, and it them, while it lies in the cloud. */
  function hides(c) {
    const { ship } = c, p = ship.flight.position;
    if (!c.cloud && ship.dmg.hull <= ship.dmg.hullMax * CRAWLER.smokes) {
      const along = _way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion).multiplyScalar(PUFFS * ship.radius);
      for (const k of [1, -1]) c.cloud = openCloud(sim.smoke, _at.copy(p).addScaledVector(along, k), 'crawler'); // (one is no longer than half of it)
      sim.ordnance.forEachActive((o) => { if (against(c, o) && isAt(c, o)) [o.target, o.targetId] = [null, -1]; });
    }
    const dark = c.cloud?.left > 0, hidden = dark && !sim.player.smoked;
    if (c.v.blind === dark && ship.hidden === hidden) return;
    c.v.blind = dark;
    ship.hidden = hidden;
    for (const q of c.parts) q.hidden = hidden;
  }

  /** Whether quick gun `k` of `c`, at `_from`, can turn to `to`: each has its own flank. */
  const turnsTo = (c, k, to) => reaches(c.ship, k, _to.copy(to).sub(_from).normalize());
  /** The nearest missile coming within reach of `c`'s quick gun `_k` at `_from`. */
  let _c = null, _k = 0, _best = null, _least = 0;
  const nearer = (o) => { if (!against(_c, o)) return; const d = o.pos.distanceTo(_from); if (d < _least && turnsTo(_c, _k, o.pos)) [_best, _least] = [o, d]; };
  /** Whoever flies nearest within its gun `k`'s reach that it can turn to and may see. */
  function overhead(c, k, from) {
    let best = null, least = QUICK.reach;
    const look = (e) => {
      if (!e.alive || e.unseen || e.arrival > 0) return;
      const d = e.flight.position.distanceTo(from);
      if (d < least && turnsTo(c, k, e.flight.position) && world.clear(from, e.flight.position, e)) [best, least] = [e, d];
    };
    if (c.a.prey) for (const e of c.a.prey) look(e);
    else { if (!ground.spares?.(c.ship)) look(sim.player); for (const w of sim.wing) if (w.side === sim.player.side) look(w); }
    return best;
  }
  function quick(c, g, dt) {
    const { ship } = c;
    g.wait -= dt;
    g.look = Math.max(0, g.look - dt);
    pivotPoint(ship, g.k, _from);
    [_c, _k, _best, _least] = [c, g.k, null, QUICK.missiles];
    sim.ordnance.forEachActive(nearer);
    if (_best) {
      const o = _best, off = turnPivot(ship, g.k, _way.copy(o.pos).sub(_from).normalize(), dt);
      if (g.wait > 0 || off > ON) return;
      g.wait = QUICK.every;
      ship.pivots[g.k].fired = sim.time;
      emit({ type: 'intercept', id: ship.id, from: gunPoint(ship, ship.plan.pivots[g.k].guns[0], new Vector3()), to: o.pos.clone() });
      if (o.skin > QUICK.skin) o.skin -= QUICK.skin;
      else sim.ordnance.shootDown(o);
      return;
    }
    if (g.look === 0) { g.look = LOOK; g.near = c.v.blind ? null : overhead(c, g.k, _from); }
    const e = !c.v.blind && g.near?.alive && !g.near.unseen ? g.near : null;
    const off = turnPivot(ship, g.k, e ? world.arms.lead(_from, e, QUICK, _way) : _way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion), dt);
    if (!e || g.wait > 0 || off > ON) return;
    ship.pivots[g.k].fired = sim.time;
    const { guns } = ship.plan.pivots[g.k];
    gunPoint(ship, guns[g.shots % guns.length], _from);
    world.arms.light(ship, _from, world.arms.lead(_from, e, QUICK, _way), QUICK);
    g.wait = ++g.shots % QUICK.shots ? QUICK.apart : QUICK.rest;
  }

  /** What its hull says: a call for fliers, and a word to you of yours. */
  function hurts(c, dt) {
    const left = c.ship.dmg.hull / c.ship.dmg.hullMax;
    if (left <= 1 - CRAWLER.calls && (c.calls -= dt) <= 0) { c.calls = CRAWLER.again; call(c.a, c); }
    if (c.ship.friendly && c.said < SAYS.length && left <= SAYS[c.said][0]) { // (before whatever waits, and not once it is worse than that)
      const n = ++c.said;
      world.say(SAYS[n - 1][1], true, WAITS, () => c.ship.alive && c.said === n);
    }
  }

  return {
    list,
    /** Army `a`'s, or null once it is lost. */
    of: (a) => { const c = list[armies.indexOf(a)]; return c.ship.alive ? c : null; },
    step(dt) {
      for (const c of list) {
        if (c.ship.alive) { struck(c); hides(c); }
        c.driven.step(dt);
        c.flares.step(dt);
        if (c.ship.crew.length && c.ship.crew.every((g) => !g.alive)) c.ship.crew.length = 0;
        c.tears -= dt;
        for (const p of c.parts) if (c.tears <= 0 && !p.alive && !c.ship.ai.gone.includes(p.of)) { // (one after another: together their blasts hid the fight)
          c.tears = TEARS;
          c.ship.ai.gone.push(p.of);
          if (c.ship.alive) emit({ type: 'crawlerTorn', id: c.ship.id, part: p.of, takes: [p.of], from: p.mount.offset.clone(), pos: p.flight.position.clone(), blows: [p.flight.position.clone()], size: 0.16 * p.radius });
        }
        if (c.ship.alive) {
          if (!(c.ship.stun > 0 || c.a.shaken > 0)) for (const g of c.quick) if (g.part.alive) quick(c, g, dt);
          hurts(c, dt);
        } else if (!c.down) {
          c.down = true;
          c.a.skips = CRAWLER.squads;
          c.a.slow = CRAWLER.slower;
          world.say(c.ship.friendly ? LOST.yours : LOST.theirs, true);
        }
      }
    },
  };
}
