// The Crescent, the Bloom's cruiser (docs/superpowers/specs/2026-12-24-cruisers-design.md; what it is and the rules of
// its fight, docs/mockups/bloom-cruiser/README.md; its plan gen/crescentplan.js). It goes slowly round the middle of the
// sector, side on, throws a line from each of four winches to what has died near it, hauls the wrecks to its bow, and
// takes them one at a time right through itself: out of the gate at its stern comes a raider awake. Three things stop it,
// in any order and any mix: its winches (a quarter of the ship each), its hull (any shot on it counts), and what it
// hauls (a wreck shot on its line, or a raider met in the gate). With nothing to haul it bears a pack of its own
// (crescentbrood.js), and every so often it leaves all that and fires its beam (crescentbeam.js). Pure of drawing: the world hands in what it needs.
import { Quaternion, Vector3 } from 'three';
import { CRESCENT_PLAN, PART_ROLES } from '../gen/crescentplan.js';
import { DYING } from '../gen/cruiserplan.js';
import { CLEAR_Z, HELD, MOUTHS, SEATS, SPIT_GUN, UNIT, passing } from '../gen/warships/crescent.js';
import { planShip } from '../gen/shipplan.js';
import { createRng } from '../core/rng.js';
import { CAPITAL_KEEP, bodiesNear, bodyClearance, holdClear } from './bodyclear.js';
import { SEAT, hullOf, hullPoint } from './boss.js';
import { CAPITAL_ARRIVAL, CAPITAL_GRIND, CAPITAL_SPEED } from './capital.js';
import { CRUISER_BLAST, CRUISER_PACE, CRUISER_TURN } from './cruiser.js';
import { createDamageable, loseHull } from './damage.js';
import { arriving } from './hyperspace.js';
import { ROLE_STATS } from './ai.js';
import { wakeAs } from './wake.js';
import { ON_AIM } from './pivots.js';
import { createBreach } from './breach.js';
import { PACK, broodDies, broodGateDown, broodOpens, createPack, inGate, stepBrood } from './crescentbrood.js';
import { AT_SAT, BURNS, beamDies, beaming, createBeam, flyBeam, isSpent, paceOf, stepBeam } from './crescentbeam.js';
import { createThorns, stepThorns } from './crescentthorns.js';
import { EASE, RING, lieAt, wayIn, wayOn, wayRound } from './ring.js';

/** It leads the last wave of a Bloom incursion that ends on one, from this sector on. */
export const CRESCENT_FROM = 3;
/** It throws a line to a wreck within `reach` of it, a line every `gap` s, which takes `out` s to get there; the wreck is at its place in the curve `haul` s after, and at the cradle `into` s after that, once its turn comes. */
export const LINE = Object.freeze({ reach: 700, gap: 1.2, out: 1.2, haul: 9, into: 3 });
/** The cradle takes `shut` s to close on one, which is then `aft` s in the passage and `gate` s going out past the gate's petals. */
export const PASSAGE = Object.freeze({ shut: 1, aft: 3, gate: 2.9 });
/** At most this many of its raiders alive at once, and this many in all. */
export const AT_ONCE = 2, IN_ALL = 4;
/** It comes with wrecks already on its lines, these in turn: as many as its wave (of `wakeable` ships that could wake) leaves it short of, two at the least. Most of what flies there is the Bloom's own, which never wakes. Light ones: a gunboat among them, a weak pilot at sector 3 won 17 in 100, where 83 won the wave before. */
export const BRINGS = Object.freeze(['strafer', 'dart', 'strafer', 'dart']);
export const bringsFor = (wakeable) => BRINGS.slice(0, Math.max(2, Math.min(BRINGS.length, IN_ALL - wakeable)));
/** Fire does this many times its damage to a raider still in the gate: it has half its hull till it is clear. */
export const IN_THE_GATE = 2;
/** A wreck nothing hauls is gone after this long (seconds), burnt out over the last `WRECK_FADE` of it; at most `WRECKS` are kept. */
export const WRECK_LIFE = 40, WRECK_FADE = 4;
const WRECKS = 10;
const COOLS = 1.5;             // …and none is thrown to till it has drifted this long
const DRAG = 0.5;              // a loose wreck loses this share of its way a second
const AWAY = 26;               // a raider goes out of the gate at this speed more than its passage's
/**
 * One that carries shell pods to your base (the design of the Bloom's attack on Cairn, section 5): so many times as `tough`, its hull and its winches, or the winches would be the way round it; it goes round level, `over` the way
 * down, and as it lets pods go its bow is `dips` (radians) down to the planet, in some `eases` s; its first beam is `beams` s after it has come. Its spitters rest `rests` times as long: here there are its pods and the raiders to see to besides, and a navy's cruiser's guns rest longer over your base too (basespace.js CRUISER). What lies in its seats and when it goes: spacepods.js.
 */
export const LADEN = Object.freeze({ tough: 1.5, over: 90, dips: 0.7, eases: 6, beams: 45, rests: 2 });
const COMES_ABOUT = 0.16;     // radians a second it turns back onto its way round after its beam
const TORN = 2;                // a peak or an engine torn off takes so many times its own hull off the ship: no shot at them is wasted
const NOSE_OUT = 7.6;          // a raider is in the world from here on along the ship (the drawing's units): its nose is through the gate
const DONE = CLEAR_Z + 3;      // …and here its gate has shut behind it
const IS_OPEN = 0.5;           // the gate can be hit this far open

/** Where each winch's wreck waits its turn, inside the curve (the ship's own frame). */
const SLOTS = [[0, 5.2, -6.6], [0.2, 2.6, -8.6], [-0.2, -2.4, -8.4], [0, -4.6, -5.8]].map((p) => p.map((v) => v * UNIT));
const MOUTH_AT = MOUTHS.map((p) => p.map((v) => v * UNIT));
const CRADLE = HELD.map((v) => v * UNIT), Z = HELD[2];
/** Where a wreck is along the ship, `t` seconds after the cradle began to shut on it (the drawing's units). */
export const alongAt = (t) => {
  if (t <= PASSAGE.shut) return Z;
  const s = t - PASSAGE.shut;
  return s <= PASSAGE.aft ? Z + ((NOSE_OUT - Z) * s) / PASSAGE.aft : NOSE_OUT + ((DONE - NOSE_OUT) * (s - PASSAGE.aft)) / PASSAGE.gate;
};

const ORIGIN = new Vector3(), UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0), AHEAD = new Vector3(0, 0, -1);
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _was = new Vector3(), _want = new Vector3();
const _q = new Quaternion(), _wasTurn = new Quaternion();
const _near = [];
const smooth = (t) => t * t * (3 - 2 * t);

/** What plan part `p` is flown as, its look by `rng`: a spitter is a small gun whose barrel is where it is drawn, laid as far down as it fires. */
function partPlan(rng, p) {
  const plan = planShip(rng, PART_ROLES[p.kind]);
  if (p.kind !== 'spit') return plan;
  const at = [0, SPIT_GUN.hinge - plan.radius * SEAT.pdturret, 0]; // its mount stands it that much off the hull (see boss.js pin)
  return { ...plan, guns: [[0, at[1], -SPIT_GUN.mouth]], pivots: [{ ...plan.pivots[0], at, pitch: [Math.asin(p.cone) - ON_AIM / 2, Math.PI / 2], guns: [0] }] };
}

/**
 * The Crescent of a sector, kept in `world.sim.crescent`. `world`: `{ sim, seed, emit, newId(), addPart(host, plan, mount,
 * place), withdraw(part), destroy(ship, by), grind(c), blast(pos, harm), clearOf, claim(wreck), drop(husk),
 * hatch(wreck, pos, quaternion, velocity), bear(role, pos, quaternion, velocity, wave, pays), room(n), strike(hits, source, kind), cut(from, to, wide), defeat(design), sees(c) }`: `claim` has the Bloom's growth take hold of `wreck` and gives the husk
 * that stands for it, `sees` is whether it sees you, `drop` puts such a husk away, and `hatch` brings the raider a wreck wakes as into the fight; `bear`,
 * `room`, `strike` and `cut`: see crescentbrood.js and crescentbeam.js.
 */
export function createCrescents(world) {
  const { sim, emit, clearOf } = world;
  const rng = createRng(world.seed).fork('crescent');
  const shut = hullOf(CRESCENT_PLAN), open = hullOf({ solids: CRESCENT_PLAN.open }), petals = hullOf({ solids: CRESCENT_PLAN.petals }), mouth = hullOf({ solids: [...CRESCENT_PLAN.petals, CRESCENT_PLAN.mouth] });

  const seen = () => world.sees(sim.crescent), thorns = { sim, emit, seen };
  /** Whether nothing is at its gate or in its cradle, nor a horn lit: it may begin what needs them. */
  const free = (c) => !c.load && c.pack.t < 0 && !inGate(c) && c.thorns.horn < 0 && c.lines.every((l) => l.state !== 'in');
  const beam = { sim, emit, clearOf, seen, free, strike: world.strike, cut: world.cut };
  const brood = { emit, bear: world.bear, mayBear: world.mayBear, room: world.room, free: (c) => free(c) && !beaming(c), hauling };

  /** A wreck of what `as` says, with the hull, paint and look it had, adrift at `pos`. */
  function wreck({ of = null, as, plan, palette, look, radius }, pos, quaternion, vel) {
    const c = sim.crescent, w = {
      id: world.newId(), of, as, plan, palette, look, radius, pos: pos.clone(), quaternion: quaternion.clone(), vel: vel.clone(),
      axis: new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(), spin: rng.range(0.25, 0.6),
      age: 0, left: WRECK_LIFE, husk: null, loose: false, wave: c.wave,
    };
    c.wrecks.push(w);
    if (c.wrecks.length > WRECKS) {
      const old = c.wrecks.findIndex((o) => !o.husk);
      if (old >= 0) c.wrecks.splice(old, 1);
    }
    return w;
  }

  /**
   * It jumps in `COMES_IN` out along `from` (a direction from the middle; see wayIn), of wave `wave` (null: of none), with `brings` wrecks (what `wreck` takes) on its lines. Null with one here.
   * `laden`: it carries pods to your base (LADEN): `{ up, prey, clear }`, the way up from the planet, and what its beam may be for beside you: `{ body() (your satellite's, or null), strike(share) (that share of a shot lands on it) }`; `clear`: what else it goes round, as the sector's bodies. `again`: it has been here before (podsboth.js `ship`, and `since`, s ago you left it): on its way round at once, untold, with the hull, the parts and the brood it had.
   */
  function stand(from, { wave = null, brings = [], palette, laden = null }) {
    if (sim.crescent) return null;
    const again = laden?.again ?? null, plan = CRESCENT_PLAN, tough = laden ? LADEN.tough : 1, c = {
      id: world.newId(), design: plan.design, side: plan.side, plan, hull: shut, radius: shut.reach, palette,
      alive: true, capital: true, cruiser: true, battle: false, wave, // `capital`, `cruiser`: a host of parts drawn as one mesh
      arrival: again ? 0 : CAPITAL_ARRIVAL, grind: 0, doors: [],
      crippled: false, core: null, shields: new Set(), silent: new Set(), fallen: new Set(), engaged: null, // as a capital's
      flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() }, normal: null, rounds: null,
      dmg: createDamageable({ hull: plan.hull * tough * sim.difficulty.hull }), harm: new Map(), // its hull, and who has lately hurt it (bossquarry.js)
      parts: [], vital: [], gate: null, peaks: [], drives: [], // its winches are `vital`; its gate's part, its two peaks and its two lower engines
      pack: createPack(), beam: createBeam(), // what it bears, and its beam (see their files)
      wrecks: [], lines: [], again: LINE.gap, // what drifts or hangs; its four lines; seconds to its next throw
      cradle: 0, load: null, gateOpen: false, out: 0, raiders: [], // how far its cradle stands open; the wreck inside (`{ wreck, t, z, raider }`); whether its gate can be hit; those it has woken, and those alive
      dying: null, apart: false,
      laden: laden && { ...laden, left: 0, bare: false, bodies: [...clearOf, ...laden.clear], goes: false, rushed: false, yours: 0, pods: [], dip: 0, onSat: true, waits: 0 }, // …and how many pods lie in its seats, whether none do while others are on their way, whether it lets them go now, what lies or lay in each, whether you have hurt it too much to do it wave by wave, and how much of its hull you and your wing have shot off it (spacepods.js); how far its bow is down; whether its next charge is your satellite's, and how long it has looked for another mark (s)
      thorns: createThorns(), ai: {}, // what its horns throw (crescentthorns.js), and whom for (bossquarry.js)
      // What hurts a ship reads of it (see the world's hurt): its hull takes your side's fire as any ship's does.
      role: 'crescent', class: ROLE_STATS.crescent.class, fenced: false, friendly: false, mount: null, latch: null, breach: createBreach(), burn: null,
      wardedBy: null, wardTakes: 1, stun: 0, jam: 0, hurtAt: -Infinity,
    };
    if (laden) {
      c.beam.next = LADEN.beams;
      c.fireEvery = { pdturret: plan.fireEvery.pdturret * LADEN.rests };
    }
    c.flight.position.copy(wayIn(shut, clearOf, from));
    c.normal = laden ? laden.up.clone() : wayRound(shut, clearOf, c.flight.position);
    const sat = laden?.prey.body();
    if (sat && _a.crossVectors(c.normal, c.flight.position).dot(sat.flight.position) < 0) c.normal.negate(); // round by the side your satellite is on
    if (again) goneOn(c, again);
    lies(c, c.flight.position, c.flight.quaternion);
    sim.crescent = sim.waveCruiser = c;
    const looks = {};
    for (const p of plan.parts) {
      const role = PART_ROLES[p.kind], look = (looks[role] ??= rng.int(0, 0xffffffff));
      const part = world.addPart(c, partPlan(createRng(look), p), { kind: role, pos: p.pos, normal: p.normal, cone: p.cone });
      part.arrival = c.arrival;
      part.idle = p.kind !== 'spit';
      part.mending = false;
      part.wave = wave;
      part.dmg.hull = part.dmg.hullMax = p.hull * (p.vital ? tough : 1) * sim.difficulty.hull;
      part.of = p.name;
      if (p.vital) c.vital.push(part);
      if (p.kind === 'peak') c.peaks.push(part);
      if (p.kind === 'drive') c.drives.push(part);
      if (p.kind !== 'gate') continue;
      c.gate = part;
      part.hull = mouth;
    }
    if (again) asLeft(c, again);
    c.lines = c.vital.map((winch, i) => ({ winch, mouth: new Vector3(...MOUTH_AT[i]), slot: new Vector3(...SLOTS[i]), wreck: null, state: 'idle', t: 0, from: new Vector3() }));
    brings.slice(0, c.lines.length).forEach((spec, i) => {
      const line = c.lines[[1, 2, 0, 3][i]], w = wreck(spec, hullPoint(c, line.slot, _c), c.flight.quaternion, ORIGIN);
      hold(c, line, w);
      line.state = 'wait';
      w.husk.arrival = c.arrival;
    });
    emit({ type: 'crescentIn', id: c.id, pos: c.flight.position.clone(), brings: brings.length, ...(laden && { pods: SEATS.length }), ...(again && { again: true }) });
    return c;
  }

  /** `c`, which carries pods, stands where it would by now, on its ring, from where you left it or, never seen up here, from where it comes in. */
  function goneOn(c, { place, normal, since }) {
    if (place) {
      c.flight.position.fromArray(place);
      c.normal.fromArray(normal);
    }
    const { position: p } = c.flight, { up } = c.laden, pace = CRUISER_PACE * CAPITAL_SPEED, off = p.length(), late = Math.max(0, off - RING) / pace, on = Math.max(0, since - late), level = Math.min(1, since / (2 * LADEN.eases));
    p.addScaledVector(up, (LADEN.over - p.dot(up)) * level).setLength(Math.max(RING, off - pace * since)).applyAxisAngle(c.normal, (pace * on) / RING);
  }
  /** …and has what it had. */
  function asLeft(c, { hull, yours, parts, out, packs, bears, beam }) {
    c.dmg.hull = c.dmg.hullMax * hull;
    c.laden.yours = c.dmg.hullMax * yours;
    c.out = out;
    c.pack.packs = packs;
    if (bears !== null) c.pack.next = Math.max(0, bears);
    c.beam.next = Math.max(0, beam.next);
    c.laden.onSat = beam.onSat;
    for (const p of c.parts) {
      const share = parts[p.of] ?? 1;
      if (share > 0) p.dmg.hull = p.dmg.hullMax * share;
      else world.withdraw(p);
    }
  }
  /** Its beam for the record: one under way is as good as done, at your satellite in a moment if it has not been on that yet. */
  function beamKept(c) {
    const { phase, next, sat, on, rest } = c.beam;
    if (phase === null) return { next: Math.max(next, BURNS.wind), onSat: c.laden.onSat };
    if (phase === 'spent') return { next: Math.min(rest, BURNS.every), onSat: c.laden.onSat };
    return sat && on < AT_SAT.holds ? { next: BURNS.wind, onSat: true } : { next: BURNS.every, onSat: !sat };
  }
  /** `c`, which carries pods, for the record (podsboth.js). */
  function kept(c) {
    const { position: p } = c.flight;
    return {
      hull: c.dmg.hull / c.dmg.hullMax, yours: c.laden.yours / c.dmg.hullMax, parts: Object.fromEntries(c.parts.map((p) => [p.of, p.alive ? p.dmg.hull / p.dmg.hullMax : 0])), out: c.out, packs: c.pack.packs + (c.pack.t >= 0), bears: c.pack.t >= 0 ? PACK.every : c.pack.next,
      beam: beamKept(c), place: p.toArray(), normal: c.normal.toArray(),
    };
  }

  /** Line `line` has wreck `w`: the Bloom's growth is on it from now. */
  function hold(c, line, w) {
    line.wreck = w;
    line.state = 'haul';
    line.t = 0;
    line.from.copy(w.pos);
    w.husk = world.claim(w);
    emit({ type: 'lineHeld', id: c.id, wreck: w.id, of: w.of, pos: w.pos.clone() });
  }

  /** Line `line` drops what it holds: the wreck drifts free, and no line takes it again. */
  function letGo(c, line) {
    const w = line.wreck;
    line.wreck = null;
    line.state = 'idle';
    if (!w) return;
    if (w.husk) {
      world.drop(w.husk);
      w.husk = null;
      w.loose = true;
      w.left = WRECK_LIFE / 2;
      w.vel.copy(c.flight.velocity).addScaledVector(_b.copy(w.pos).sub(c.flight.position).normalize(), 6);
      emit({ type: 'lineLost', id: c.id, wreck: w.id, pos: w.pos.clone() });
    }
  }

  const gone = (c, w) => { const i = c.wrecks.indexOf(w); if (i >= 0) c.wrecks.splice(i, 1); };

  /** It a step on round the middle: always moving, its nose along its way. */
  function fly(c, dt) {
    const f = c.flight, pace = CRUISER_PACE * CAPITAL_SPEED * paceOf(c);
    _was.copy(f.position);
    _wasTurn.copy(f.quaternion);
    const near = bodiesNear(c.hull, f.position, c.laden?.bodies ?? clearOf, CAPITAL_KEEP * 2, _near);
    const before = near.length ? bodyClearance(c.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity;
    if (c.beam.phase) flyBeam(c, dt);
    else goRound(c, pace, dt);
    f.position.addScaledVector(f.velocity, dt);
    holdClear(c, _was, _wasTurn, before, near);
    if ((c.grind -= dt) > 1e-9) return;
    c.grind = CAPITAL_GRIND;
    world.grind(c);
  }

  /** On round the middle at `pace`; from where its beam has left it, by the way it points, coming about quicker till it lies along it. */
  function goRound(c, pace, dt) {
    const f = c.flight, { beam: s } = c;
    if (s.back === true) {
      const nose = new Vector3(0, 0, -1).applyQuaternion(f.quaternion);
      if (c.laden) c.normal.copy(c.laden.up).multiplyScalar(_a.crossVectors(c.laden.up, f.position).dot(nose) < 0 ? -1 : 1);
      else c.normal = wayRound(shut, clearOf, f.position, nose);
      c.rounds = null;
      s.back = 'turning';
    }
    const r = f.position.length(), inward = Math.max(-0.9 * pace, Math.min(0.9 * pace, (RING - r) * EASE));
    _want.crossVectors(c.normal, f.position).normalize().multiplyScalar(Math.sqrt(pace * pace - inward * inward)).addScaledVector(f.position, inward / r);
    if (c.laden) levels(c, pace, dt);
    wayOn(c, _want, pace, _near, dt);
    lies(c, _b.copy(f.position).addScaledVector(f.velocity, dt), _q);
    f.quaternion.rotateTowards(_q, (s.back || c.laden?.dip > 0 ? COMES_ABOUT : CRUISER_TURN) * dt);
    if (s.back && f.quaternion.angleTo(_q) < 0.02) s.back = false;
  }

  /** How it lies at `at` on its way round: one that carries pods the same way up whichever way that is, its bow as far down as it holds it. */
  function lies(c, at, out) {
    lieAt(at, c.normal, out);
    if (!c.laden) return;
    if (c.normal.dot(c.laden.up) < 0) out.multiply(_wasTurn.setFromAxisAngle(AHEAD, Math.PI));
    out.multiply(_wasTurn.setFromAxisAngle(ACROSS, -LADEN.dips * smooth(c.laden.dip)));
  }

  /** One that carries pods keeps its height over the way down, and lowers its bow while it lets them go. */
  function levels(c, pace, dt) {
    const { up, goes } = c.laden, off = LADEN.over - c.flight.position.dot(up);
    _want.addScaledVector(up, Math.max(-0.5 * pace, Math.min(0.5 * pace, off * EASE))).setLength(pace);
    c.laden.dip = Math.max(0, Math.min(1, c.laden.dip + (goes ? dt : -dt) / LADEN.eases));
  }

  /** What drifts goes on drifting, and burns out. */
  function drift(c, dt) {
    for (let i = c.wrecks.length - 1; i >= 0; i--) {
      const w = c.wrecks[i];
      w.age += dt;
      w.quaternion.premultiply(_q.setFromAxisAngle(w.axis, w.spin * (w.husk ? 0.4 : 1) * dt));
      if (w.husk || c.load?.wreck === w) continue;
      w.vel.multiplyScalar(1 - Math.min(1, DRAG * dt));
      w.pos.addScaledVector(w.vel, dt);
      if ((w.left -= dt) <= 0 && !c.lines.some((l) => l.wreck === w)) c.wrecks.splice(i, 1);
    }
  }

  /** The wreck nearest it that a line may go to: near enough, burnt a moment, and on no line yet. */
  function nextWreck(c) {
    let best = null, bestD = LINE.reach ** 2;
    for (const w of c.wrecks) {
      if (w.husk || w.loose || w.age < COOLS || w.left < LINE.out + 1 || c.lines.some((l) => l.wreck === w)) continue;
      const d = w.pos.distanceToSquared(c.flight.position);
      if (d < bestD) [best, bestD] = [w, d];
    }
    return best;
  }

  /** Whether it has a wreck on a line or inside, or one it could throw to, or will once it has cooled. */
  function hauling(c) {
    if (c.load || c.lines.some((l) => l.wreck)) return true;
    return c.out < IN_ALL && c.wrecks.some((w) => !w.husk && !w.loose && w.left >= LINE.out + 1 && w.pos.distanceTo(c.flight.position) < LINE.reach);
  }

  /** The lines a step on (all of it held while it is about its beam, what hangs on them carried along): thrown, hauling, waiting, and one at a time into the cradle. */
  function haul(c, dt) {
    const held = c.beam.phase !== null;
    if (held) dt = 0;
    c.again -= dt;
    const taken = c.lines.filter((l) => l.wreck).length + (c.load && !c.load.raider ? 1 : 0);
    if (!held && c.again <= 1e-9 && c.out + taken < IN_ALL) {
      const w = nextWreck(c);
      if (w) {
        let best = null, bestD = Infinity;
        for (const l of c.lines) {
          if (!l.winch.alive || l.wreck) continue;
          const d = hullPoint(c, l.mouth, _a).distanceToSquared(w.pos);
          if (d < bestD) [best, bestD] = [l, d];
        }
        if (best) {
          Object.assign(best, { wreck: w, state: 'out', t: 0 });
          c.again = LINE.gap;
          emit({ type: 'lineThrown', id: c.id, wreck: w.id, pos: best.winch.flight.position.clone() });
        }
      }
    }
    for (const l of c.lines) {
      const w = l.wreck;
      if (!w) continue;
      if (w.husk && !w.husk.alive) { // shot away on its line: gone for good
        gone(c, w);
        l.wreck = null;
        l.state = 'idle';
        continue;
      }
      l.t += dt;
      if (l.state === 'out') {
        if (l.t >= LINE.out - 1e-9) hold(c, l, w);
        continue;
      }
      const slot = hullPoint(c, l.slot, _a);
      if (l.state === 'haul') {
        w.pos.lerpVectors(l.from, slot, smooth(Math.min(1, l.t / LINE.haul)));
        if (l.t >= LINE.haul - 1e-9) l.state = 'wait';
      } else if (l.state === 'wait') {
        w.pos.copy(slot);
        const alive = c.raiders.reduce((n, e) => n + e.alive, 0);
        if (!c.load && !beaming(c) && c.pack.t < 0 && alive < AT_ONCE && c.lines.every((o) => o.state !== 'in')) Object.assign(l, { state: 'in', t: 0 });
      } else {
        const t = Math.min(1, l.t / LINE.into);
        w.pos.lerpVectors(slot, hullPoint(c, _b.fromArray(CRADLE), _b), smooth(t));
        if (t === 1) take(c, l);
      }
    }
    for (const l of c.lines) if (l.wreck?.husk) carry(c, l.wreck);
  }

  /** Wreck `w`'s husk stands where it is. */
  function carry(c, w) {
    w.husk.flight.position.copy(w.pos);
    w.husk.flight.quaternion.copy(w.quaternion);
    w.husk.flight.velocity.copy(c.flight.velocity);
  }

  /** What is inside is out of your reach and sight while the gate is whole. */
  function shutIn(c, w) { w.husk.hidden = w.husk.claim.shutIn = c.gate.alive; }

  /** The cradle shuts on what line `l` brought it: shut in, it is safe from you while the gate stands. */
  function take(c, l) {
    const w = l.wreck;
    l.wreck = null;
    l.state = 'idle';
    shutIn(c, w);
    c.load = { wreck: w, t: 0, z: Z, raider: null };
    emit({ type: 'cradleShut', id: c.id, pos: w.pos.clone() });
  }

  /** What is inside a step on: aft through the bays, and out at the gate, awake. */
  function pass(c, dt) {
    const load = c.load, want = load ? 0 : c.lines.some((l) => l.state === 'in') ? 1 : 0;
    c.cradle += Math.max(-dt / PASSAGE.shut, Math.min(dt / PASSAGE.shut, want - c.cradle));
    c.gateOpen = isSpent(c) || (load !== null && passing(load.z).gate >= IS_OPEN) || (broodOpens(c.pack.t)?.gate ?? 0) >= IS_OPEN;
    c.hull = c.gateOpen || !c.gate.alive ? open : shut;
    c.gate.hull = load?.raider?.onStrip || inGate(c) ? petals : mouth; // a shot at its middle goes between them, at what is flying out
    if (!load) return;
    const { wreck: w } = load;
    load.t += dt;
    load.z = alongAt(load.t);
    hullPoint(c, _a.set(0, 0, load.z * UNIT), w.pos);
    if (!load.raider) {
      if (!w.husk.alive) { // shot from astern, up the open passage
        gone(c, w);
        c.load = null;
        return;
      }
      shutIn(c, w);
      carry(c, w);
      if (load.z < NOSE_OUT - 1e-9) return;
      _q.copy(c.flight.quaternion).multiply(_wasTurn.setFromAxisAngle(UP, Math.PI));
      world.drop(w.husk);
      w.husk = null;
      gone(c, w);
      load.raider = world.hatch(w, w.pos, _q, c.flight.velocity);
      Object.assign(load.raider, { idle: true, onStrip: { host: c } }); // flown by its host till it is clear, as what stands on a carrier's deck
      c.out++;
      c.raiders.push(load.raider);
      emit({ type: 'raiderOut', id: c.id, raider: load.raider.id, pos: w.pos.clone(), first: c.out === 1 });
    }
    const e = load.raider;
    if (e.alive && e.onStrip) {
      _b.set(0, 0, ((DONE - NOSE_OUT) * UNIT) / PASSAGE.gate).applyQuaternion(c.flight.quaternion).add(c.flight.velocity);
      e.flight.position.copy(w.pos);
      e.flight.velocity.copy(_b);
      if (load.z >= CLEAR_Z) {
        Object.assign(e, { idle: false, onStrip: undefined });
        e.flight.velocity.addScaledVector(_b.normalize(), AWAY);
        emit({ type: 'raiderClear', id: c.id, raider: e.id, pos: w.pos.clone() });
      }
    }
    if (load.z >= DONE - 1e-9) c.load = null;
  }

  /** Every part of it still standing goes: its winches as broken by `by`, so every way of ending it pays alike; the rest unscored. */
  function strip(c, by) {
    for (const p of c.parts) {
      if (!p.alive) continue;
      if (c.vital.includes(p) && by) world.destroy(p, by);
      else world.withdraw(p);
    }
  }

  /** It is broken, by `by`: its lines drop, what is inside goes with it, and it comes apart in DYING seconds. */
  function down(c, by) {
    if (!c.alive) return;
    c.alive = false;
    c.crippled = true;
    c.dying = 0;
    c.dmg.hull = 0;
    for (const l of c.lines) letGo(c, l);
    if (c.load) {
      const { raider, wreck: w } = c.load;
      if (raider?.onStrip && raider.alive) world.destroy(raider, by);
      if (w.husk) world.drop(w.husk);
      gone(c, w);
      c.load = null;
    }
    strip(c, by);
    if (by === 'player') world.defeat(c.design);
    emit({ type: 'cruiserDown', id: c.id, design: c.design, side: c.side, by, pos: c.flight.position.clone() });
  }

  /** Its part `part` is down, by `by`: a winch drops its line and takes a quarter of the ship with it, a peak or an engine a little; the gate leaves its stern open for good. */
  function partDown(c, part, by) {
    if (!c.alive) return;
    if (part === c.gate) {
      const { raider, wreck: w } = c.load ?? {};
      if (raider) {
        c.load = null;
        if (raider.alive && raider.onStrip) world.destroy(raider, by);
      }
      broodGateDown(c, by, world.destroy);
      if (w?.husk) shutIn(c, w);
      return;
    }
    const line = c.lines.find((l) => l.winch === part), worth = c.peaks.includes(part) || c.drives.includes(part) ? part.dmg.hullMax * TORN : line ? c.dmg.hullMax / c.vital.length : 0;
    if (!worth) return;
    if (line) letGo(c, line);
    loseHull(c.dmg, worth);
    if (c.laden && by) c.laden.yours += worth;
    if (c.dmg.hull <= 1e-6 || !c.vital.some((p) => p.alive)) down(c, by);
  }

  /** Whether it still wants more to haul. */
  function wants() {
    const c = sim.crescent;
    return Boolean(c?.alive) && c.out + (c.load && !c.load.raider ? 1 : 0) + c.lines.filter((l) => l.wreck?.husk).length < IN_ALL;
  }

  return {
    stand, partDown, wreck, down, kept,
    /** One that carries pods has none left, and has been there to be fought: it jumps out, unbroken and unpaid, and drops what it hauls. */
    leave() {
      const c = sim.crescent;
      if (!c?.alive) return;
      c.alive = false;
      c.left = true;
      for (const l of c.lines) letGo(c, l);
      if (c.load) { if (c.load.wreck.husk) world.drop(c.load.wreck.husk); c.load = null; }
      for (const p of c.parts) if (p.alive) world.withdraw(p);
      sim.crescent = sim.waveCruiser = null;
      emit({ type: 'cruiserOut', id: c.id, pos: c.flight.position.clone() });
    },
    /** What `ship`, which dies now, is left whole for it to haul as (wake.js wakeAs), or null: it wants none, or it cannot wake. One that carries pods to your base hauls the ships you lose and nothing else; one of a pilot of no side wakes as a rogue's. */
    hauls(ship) {
      if (!wants() || (sim.crescent.laden && !ship.wing)) return null;
      return wakeAs(ship) ?? (sim.crescent.laden && !ship.woken ? { role: ship.built?.role ?? 'strafer', host: 'rogue' } : null);
    },
    /** A great blow on one over your base (satellite.js): `share` of its hull and of each of its winches off it, neither left under `least` of its own. No shot of its is lost by it: it has none. */
    cripple(share, least) {
      const { dmg, vital } = sim.crescent;
      for (const d of [dmg, ...vital.filter((p) => p.alive).map((p) => p.dmg)]) d.hull = Math.max(Math.min(d.hull, d.hullMax * least), d.hull - share * d.hullMax);
      return false;
    },
    step(dt) {
      const c = sim.crescent;
      if (!c) return;
      if (arriving(c)) {
        c.arrival = Math.max(0, c.arrival - dt);
        return;
      }
      if (c.apart) return void drift(c, dt);
      if (c.alive) {
        fly(c, dt);
        drift(c, dt);
        haul(c, dt);
        if (c.alive) pass(c, dt);
        if (c.alive) stepBrood(c, brood, dt);
        if (c.alive && (c.thorns.horn >= 0 || (!beaming(c) && c.pack.t < 0))) stepThorns(c, thorns, dt);
        if (c.alive) stepBeam(c, beam, dt);
        for (const p of c.parts) if (p.role === 'pdturret') p.idle = c.beam.phase !== null && c.beam.phase !== 'turn'; // its spitters hold their fire from its winding up till it is no longer spent
        return;
      }
      broodDies(c, world.destroy, dt);
      beamDies(c, CRUISER_PACE * CAPITAL_SPEED, dt);
      c.flight.position.addScaledVector(c.flight.velocity, dt);
      drift(c, dt);
      c.dying += dt;
      if (c.dying < DYING - 1e-9) return;
      c.apart = true;
      c.flight.velocity.set(0, 0, 0);
      for (const at of c.plan.breaks) world.blast(hullPoint(c, _a.fromArray(at), new Vector3()), CRUISER_BLAST);
    },
  };
}
