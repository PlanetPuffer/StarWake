// The rogues' cruiser, the sheath, as a ship of the sim (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md; its plan gen/roguecruiserplan.js,
// its flying roguecruiserflight.js): a host of parts as the navies' cruisers are (cruiser.js), but its skin slides, its guns run out and its
// fins fold, so its hull and its parts are stood anew as it opens and shuts. Its hull takes any shot of yours, more on its bare neck and
// less on its skin; each part shot off takes half its share of that with it (TAKES_ALONG), and what it was for. What it fights with is roguecruiserguns.js. In `sim.cruisers`, which draws it, and `sim.waveCruiser`. Pure of drawing.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BREAKS, FINS, LENGTH, PART, PARTS, UNIT, runOut, slid, standing } from '../gen/roguecruiserplan.js';
import { planShip } from '../gen/shipplan.js';
import { createRng } from '../core/rng.js';
import { ROLE_STATS } from './ai.js';
import { CAPITAL_KEEP, bodiesNear, bodyClearance, holdClear } from './bodyclear.js';
import { hullOf, refitHull, toLocal } from './boss.js';
import { harmShare, harmer, markFor, spend } from './bossquarry.js';
import { createBreach } from './breach.js';
import { CAPITAL_ARRIVAL, CAPITAL_GRIND } from './capital.js';
import { breakUp, comeApart, makeCruiser } from './cruiser.js';
import { createDamageable, loseHull } from './damage.js';
import { forwardOf } from './flight.js';
import { partHold } from './parthold.js';
import { CAGED, FRESH, HULLS, PLATED, worstOf } from './roguecruiserback.js';
import { createRogueGuns } from './roguecruiserguns.js';
import { FLIGHT, OFF, createFlight, leave, lose, stay, stepFlight, tire, turnsOn } from './roguecruiserflight.js';
import { stepStaying } from './staying.js';

/** Its own hull before the sector's scale, of which each part has its plan's share; what it fights with takes `ARMED` times that share to shoot off, so that it is not bare of it by its last stages; under `TIRED` of it, it runs no faster than it can badly hurt. */
export const HULL = 2600, ARMED = 1.5, TIRED = 0.4;
/** A part shot off takes this much of its plan's share from the hull with it: to disarm it is not to kill it. */
export const TAKES_ALONG = 0.5;
/** At this share of its hull it leaves for good, if it has `ENGINES` of its engines to leave on. */
export const LEAVES = 0.15, ENGINES = 2;
/** Leaving, it turns its plates to what is behind it: its hull takes this much of what it would, still fresh, and all of it when it is worn (the flight's `worn`). */
export const PLATES = Object.freeze([0.4, 1]);
/** It wears only under fire: for so long after each hit of your side's (seconds), and never by mere time, so that waiting far off wins nothing. */
export const UNDER_FIRE = 8;
/** Leaving, it is gone once it is so far `off` you and yours, and has been out of your sight so long (`unseen`, seconds): farther than `sight` off your nose (radians). */
export const GONE = Object.freeze({ off: 2600, unseen: 2, sight: 0.9 });
/** It comes from so far off, behind you. */
export const COMES = 2400;
/** Dark on the edge (the design, §7) it wakes with you this near; found so, or by a shot of your side's, its first run has this much of its speed. */
export const NEAR = 500, FOUND = 2 / 3;
/** You have not been whom it goes for this long (seconds): you are next, whoever hurts it. */
export const SPARES = 25;
/** With nobody to go for it looks again so soon (seconds). */
const LOOKS = 0.5;
/** It goes for whoever did this share of its late harm. */
const MOST = 0.5;
/** What each kind of part (PARTS) is flown as. */
export const PART_ROLES = Object.freeze({ fin: 'sheathfin', compact: 'sheathgun', hegemony: 'sheathgun', bloom: 'sheathgun', prow: 'sheathpoint', peak: 'sheathpeak', engine: 'sheathengine' });
const WITHIN = 0.9; // its hull's own boxes of what can come off are this much of the parts' boxes: a shot meets the part
const OUT = 0.5;    // a gun can be hit from this far run out: till then it lies under the skin
const SLOWS = 0.6;  // broken, it turns on, less and less (a second)
const WAYS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]; // how far round from straight behind you it may come instead

const boxOf = (p, k = 1, half = p.half) => ({ type: 'box', center: p.mid.map((v) => v * UNIT), half: half.map((v) => v * UNIT * k), turn: new Quaternion() });
/** The boxes of its hull: one a part, more for one that is round; and whose each one is. */
const BOXES = PARTS.flatMap((p) => (p.round ?? [p.half]).map(([x, y]) => ({ p, half: [x, y, p.half[2]] })));
/** It as the other cruisers' plans have themselves: its solids shut. */
export const SHEATH = Object.freeze({ design: 'sheath', side: 'rogue', length: LENGTH, breaks: BREAKS, solids: Object.freeze(BOXES.map(({ p, half }) => boxOf(p, p.off ? WITHIN : 1, half))) });

const _pos = new Vector3(), _turn = new Quaternion(), _at = new Vector3(), _a = new Vector3(), _was = new Vector3(), _wasTurn = new Quaternion(), _q = new Quaternion(), _m = new Matrix4();
const _near = [], SKIN = PART.skin, Y = new Vector3(0, 1, 0);

/** Its `hull` (hullOf SHEATH) as she stands open by `act`, her fins leaning by `lean`; the box of a part that is `gone` (by name) lies away inside her. */
export function standHull(hull, act, lean, gone) {
  for (let i = 0; i < BOXES.length; i++) {
    const { p } = BOXES[i], s = hull.solids[i], off = gone.has(p.name);
    if (off) { _pos.set(0, 0, 0); _turn.identity(); s.half.setScalar(1); s.extent = 2; } else standing(p, act, lean, _pos, _turn);
    s.center.copy(_pos).multiplyScalar(UNIT);
    s.turn.copy(_turn);
    s.inv.copy(_turn).invert();
  }
  refitHull(hull);
}

/** How far its hull reaches from its middle. */
export const REACH = hullOf(SHEATH).reach;

/** How much of a hit of `kind` the plates of `c` let through. */
const plates = (c, kind) => (kind && kind === c.back.plated ? PLATED : 1);

/** How much of a hit at `at` (its own frame, world units) tells on one open by `act`: on its skin, or on the neck that leaves bare. */
export function takesAt(at, act) {
  const z = at.z / UNIT, middle = SKIN.mid[2] + slid(act);
  return Math.abs(z - middle) <= SKIN.half[2] + 0.5 ? SKIN.takes : 1 + (PART.neck.takes - 1) * act;
}

/** Balls that hold `hull` between them, in its own frame: { at, r }. */
function ballsIn({ min, max }) {
  const size = [max.x - min.x, max.y - min.y, max.z - min.z], long = size.indexOf(Math.max(...size)), wide = Math.hypot(...size.filter((_, i) => i !== long)) / 2, n = Math.min(8, Math.max(1, Math.ceil(size[long] / (2 * wide)))), step = size[long] / n;
  return Array.from({ length: n }, (_, i) => {
    const at = new Vector3().addVectors(min, max).multiplyScalar(0.5);
    at.setComponent(long, min.getComponent(long) + (i + 0.5) * step);
    return { at, r: Math.hypot(wide, step / 2) };
  });
}

/**
 * A sector's, at most one. `world`: `{ sim, seed, emit, newId(), addPart(host, plan, mount, place), withdraw(part), destroy(part, by), bounty(c, by), grind(c), blast(pos, harm), defeat(design), foes(each), bodies, wreck, sees(c) }`:
 * `bodies` the big bodies it keeps clear of and goes round, `wreck` a hull whose balls are among them already, `sees` whether it sees you.
 */
export function createRogueCruisers(world) {
  const { sim, emit, bodies } = world, rng = createRng(world.seed).fork('rogue cruiser');
  const guns = createRogueGuns({ ...world, rng: createRng(world.seed).fork('rogue cruiser guns') });
  const balls = new Map(), around = { n: 0, at: [] }, target = { pos: new Vector3(), vel: new Vector3(), flight: null, leads: (t, out) => (target.flight ? guns.foretold(target.flight, t, out) : out.copy(target.pos)) };

  function ball(pos, r) {
    const b = around.at[around.n++] ?? (around.at.push({ pos: new Vector3(), r: 0 }), around.at.at(-1));
    b.pos.copy(pos);
    b.r = r;
  }
  /** Ship or hull `h` among what it keeps clear of. */
  function hulk(h) {
    if (!h.hull) return ball(h.flight.position, h.radius);
    if (!balls.has(h.hull)) balls.set(h.hull, ballsIn(h.hull));
    for (const { at, r } of balls.get(h.hull)) ball(_a.copy(at).applyQuaternion(h.flight.quaternion).add(h.flight.position), r);
  }
  /** What lies about `c` now, into `around`: the big bodies, every other great hull, a boss, a station. */
  function look(c) {
    around.n = 0;
    for (const b of bodies) ball(b.pos, b.harm);
    for (const h of sim.solidHulls) if (h !== c && h !== world.wreck && h !== sim.boss) hulk(h);
    if (sim.boss?.alive && !sim.boss.split) hulk(sim.boss);
    if (sim.station?.alive) hulk(sim.station);
  }

  /** Where it comes from: the way of `by` (where a raid jumps in), or behind the way you look, as far round from that as it must for a clear way to you. */
  function wayFrom(p, by) {
    let best = 0, room = -Infinity;
    const from = (turn) => (by ? _at.subVectors(by, p.position).normalize() : forwardOf(p.quaternion, _at).negate()).applyAxisAngle(Y, turn).multiplyScalar(COMES).add(p.position);
    for (const turn of WAYS) {
      let least = Infinity;
      for (let k = 0; k <= 8; k++) {
        _a.lerpVectors(from(turn), p.position, (k / 8) * (1 - FLIGHT.range / COMES));
        for (let i = 0; i < around.n; i++) least = Math.min(least, around.at[i].pos.distanceTo(_a) - around.at[i].r - OFF.room);
      }
      if (least > room) [best, room] = [turn, least];
      if (room >= 0) break;
    }
    return from(best);
  }

  /**
   * It comes, shut, at a run, with the weapons it has in sector `sector`: out of your sight, or jumping in with a raid that does at `from`; as it remembers you, `back` (roguecruiserback.js).
   * With `dark`, where `{ position, quaternion }`, it only lies there, shut and cold, and nothing but its hull is there (`sim.darkCruiser`) till it wakes. Null with a cruiser or a battle here.
   */
  function stand({ palette, sector, from = null, back = FRESH, dark = null }) {
    if (sim.waveCruiser || sim.cruisers.length) return null;
    const gone = new Set(), c = makeCruiser(world, SHEATH, {
      side: SHEATH.side, palette, arrival: from ? CAPITAL_ARRIVAL : 0, flagship: null, battle: false, leads: true, rogue: true, wave: null, gone, sector, payScale: 1,
      ai: {}, harm: new Map(), back, hurtBy: { player: {}, wing: {}, last: null }, mark: null, onYou: sim.time, looks: 0, unseen: 0, left: false, fly: null, // `hurtBy`: your side's harm to it, by kind, and the kind of the `last` hit; `mark`: whom it goes for, null for you where you were last seen; `onYou`: when that was you last; `looks`: s till it looks for one again
      dmg: createDamageable({ hull: HULL * HULLS[back.escapes] * sim.difficulty.hull }),
      // What hurts a ship reads of it (see the world's hurt): its hull takes your side's fire as any ship's does.
      role: SHEATH.design, class: ROLE_STATS.sheath.class, friendly: false, mount: null, latch: null, breach: createBreach(), burn: null,
      wardedBy: null, wardTakes: 1, stun: 0, jam: 0, hurtAt: -Infinity,
      struckHull: (amount, at, vel, from, by, source, kind) => amount * plates(c, kind) * (c.fly.leaving ? PLATES[0] + (PLATES[1] - PLATES[0]) * c.fly.worn : 1) * (at ? takesAt(toLocal(c, at, _at), c.fly.act) : 1 - (1 - SKIN.takes) * (1 - c.fly.act)),
      stood: { act: -1, lean: 0, gone: 0 },
      roused: null, // while it lies dark: whether what hit it was your side's (see the world's rouse)
    });
    const { player } = sim, f = c.flight;
    if (dark) {
      f.position.copy(dark.position);
      f.quaternion.copy(dark.quaternion);
    } else {
      look(c);
      f.position.copy(wayFrom(player.flight, from));
      f.quaternion.setFromRotationMatrix(_m.lookAt(f.position, player.flight.position, Y));
      forwardOf(f.quaternion, f.velocity).multiplyScalar(FLIGHT.run);
    }
    c.fly = createFlight({ rng: rng.fork('flight'), body: f, open: false, comes: true });
    c.dmg.staying = partHold(c.role, c.dmg.hullMax, sector);
    sim.cruisers.push(c);
    Object.assign(sim, { rogueCruiserMet: true, rogueCruiserEnd: null });
    if (dark) {
      c.fly.engine = 0;
      settle(c);
      sim.darkCruiser = c;
    } else leads(c);
    return c;
  }

  /** `c` leads its wave from now: its parts on it, its weapons those of its sector, off at whom it goes for first. `woken`: it lay dark; `found`: and your side found it. */
  function leads(c, woken = false, found = false) {
    const f = c.flight;
    for (const p of PARTS) {
      if (!p.off) continue;
      const role = PART_ROLES[p.kind], part = world.addPart(c, planShip(createRng(rng.int(0, 0xffffffff)), role), { kind: role });
      part.hull = hullOf({ solids: [{ ...boxOf(p), center: [0, 0, 0], turn: null }] });
      part.idle = true;
      part.arrival = c.arrival;
      part.mending = false;
      world.partHull(part, p.share * c.dmg.hullMax * (p.kind === 'fin' || p.kind === 'engine' ? 1 : ARMED) * (p.kind === 'engine' && c.back.escapes > 0 ? CAGED : 1));
      part.of = p.name; // which of its plan's it is, for its view
      if (p.takes !== 1 || c.back.plated) part.struckHull = (amount, at, vel, from, by, source, kind) => amount * p.takes * plates(c, kind);
      part.plate = p;
    }
    guns.fit(c, c.sector);
    c.stood.act = -1; // (its parts are to be stood too)
    settle(c);
    look(c);
    c.onYou = sim.time;
    c.mark = (woken && weakest()) || choose(c);
    after(c);
    turnsOn(c.fly, target, around);
    sim.waveCruiser = c;
    emit({ type: 'sheath', what: 'comes', found, escapes: c.back.escapes, plated: c.back.plated, id: c.id, pos: f.position.clone() });
  }

  /** The one that lies dark wakes; `found` by your side, before its time. What harm its hull has it keeps. */
  function wake(found = false) {
    const c = sim.darkCruiser;
    sim.darkCruiser = null;
    if (found) c.fly.pace = FOUND;
    leads(c, true, found);
  }

  /** Whom one that wakes goes for: of you, your mates and the big ships it fights, the one with the least of its hull left. */
  function weakest() {
    let mark = null, least = Infinity;
    const weigh = (s) => {
      const left = s.dmg.hull / s.dmg.hullMax;
      if (left < least) [mark, least] = [s, left];
    };
    if (here(sim.player)) weigh(sim.player);
    for (const w of sim.wing) if (w.alive) weigh(w);
    world.foes((e) => { if (e.class === 'armoured' && !e.mount && !e.grounded) weigh(e); });
    return mark;
  }

  /** Its parts and its hull stood as it now is open. */
  function settle(c) {
    const { fly: { act, lean }, stood, gone } = c;
    if (stood.act === act && stood.lean === lean && stood.gone === gone.size) return;
    stood.act = act; stood.lean = lean; stood.gone = gone.size;
    standHull(c.hull, act, lean, gone);
    for (let i = 0; i < c.parts.length; i++) {
      const part = c.parts[i], { mount } = part;
      if (!part.alive) continue;
      standing(part.plate, act, lean, mount.offset, mount.rest);
      mount.offset.multiplyScalar(UNIT);
      if (part.role === 'sheathgun') mount.shut = runOut(i - FINS.length, act) < OUT;
    }
  }

  const anywhere = () => true, here = (s) => s.alive && (s === sim.player ? !s.unseen : sim.wing.includes(s) || sim.enemies.includes(s)); // (an enemy: whom it woke for)
  /** Whom it goes for from now: you, if it has left you alone too long; whoever has lately hurt it most; else as a boss's attack has it (bossquarry.js). Null: nobody to be seen. */
  function choose(c) {
    const { player } = sim, you = player.alive && world.sees(c);
    if (you && sim.time - c.onYou > SPARES) return player;
    const by = harmer(c, sim);
    if (by && harmShare(c, by.id, sim.time) >= MOST) return by;
    const mark = markFor(c, sim, 'flies', { seen: you, may: anywhere, squad: true });
    spend(c, 'flies');
    return mark;
  }
  /** Where that is now, into `target`. */
  function after(c) {
    if (c.mark === sim.player) c.onYou = sim.time;
    if (c.mark) {
      target.flight = c.mark.flight;
      target.pos.copy(c.mark.flight.position);
      target.vel.copy(c.mark.flight.velocity);
    } else {
      target.pos.copy(sim.player.alive && !sim.player.unseen ? sim.player.flight.position : sim.lastSeen);
      target.vel.set(0, 0, 0);
      target.flight = null;
    }
  }

  /** Whether your side has hit it lately. */
  function underFire(c) {
    for (const h of c.harm.values()) if (sim.time - h.at < UNDER_FIRE) return true;
    return false;
  }

  /** What is heard of it this step: it was in `state`, open by `act`, and which fins burnt (bits). */
  function tell(c, state, act, burnt) {
    const { fly } = c;
    if (act > 0 && fly.act === 0) emit({ type: 'sheath', what: 'home', id: c.id, pos: c.flight.position.clone() });
    if (fly.state === 'opens' && state !== 'opens') emit({ type: 'sheath', what: 'opens', id: c.id, pos: c.flight.position.clone() });
    if (fly.state === 'run' && state !== 'run') emit({ type: 'sheath', what: 'launch', id: c.id, pos: c.flight.position.clone() });
    for (let i = 0; i < 3; i++) if (fly.fins[i].fire > 0.02 && !(burnt & (1 << i))) emit({ type: 'sheath', what: 'jet', id: c.id, push: fly.fins[i].want, pos: c.parts[i].flight.position.clone() });
  }

  /** Whether it is to leave, and if it does, whether it is gone by now: a warp out (warpsOut), unbroken and unpaid. */
  function leaves(c, dt) {
    const f = c.flight, { fly } = c, able = fly.engines >= ENGINES, { player } = sim;
    if (!fly.leaving && able && c.dmg.hull <= LEAVES * c.dmg.hullMax) {
      leave(fly);
      emit({ type: 'sheath', what: 'leaves', id: c.id, pos: f.position.clone() });
    } else if (fly.leaving && !able) stay(fly, target, around);
    const away = fly.leaving && f.position.distanceTo(player.flight.position) >= GONE.off; // it has got away, whether or not you still see it: for its wave (`holds`) and for what it remembers
    if (!sim.cleared && away !== !!sim.rogueCruiserEnd) sim.rogueCruiserEnd = away ? { fled: true, by: worstOf(c.hurtBy) } : null;
    if (!fly.leaving) return false;
    const seen = player.alive && forwardOf(player.flight.quaternion, _at).angleTo(_a.subVectors(f.position, player.flight.position)) < GONE.sight;
    c.unseen = seen ? 0 : c.unseen + dt;
    if (c.unseen < GONE.unseen || !away) return false;
    for (const w of sim.wing) if (w.alive && f.position.distanceTo(w.flight.position) < GONE.off) return false;
    for (const p of c.parts) if (p.alive) world.withdraw(p);
    c.left = true; // it is out of the sector's lists a step after its parts are
    return true;
  }
  function warpsOut(c) {
    c.alive = false;
    sim.cruisers.splice(sim.cruisers.indexOf(c), 1);
    sim.waveCruiser = null;
    emit({ type: 'sheath', what: 'gone', id: c.id, pos: c.flight.position.clone() });
  }

  function go(c, dt) {
    const f = c.flight, { fly } = c, { state, act } = fly;
    let burnt = 0;
    for (let i = 0; i < 3; i++) if (fly.fins[i].fire > 0.02) burnt |= 1 << i;
    look(c);
    const was = c.mark;
    c.looks -= dt;
    if (c.looks <= 0 && (was ? !here(was) : here(sim.player))) {
      c.mark = choose(c);
      c.looks = LOOKS;
    }
    after(c);
    if (c.mark !== was) turnsOn(fly, target, around);
    if (leaves(c, dt)) return;
    _was.copy(f.position);
    _wasTurn.copy(f.quaternion);
    const near = bodiesNear(c.hull, f.position, bodies, CAPITAL_KEEP * 2, _near);
    const before = near.length ? bodyClearance(c.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity;
    fly.hurt = c.dmg.hull < TIRED * c.dmg.hullMax;
    if (underFire(c)) tire(fly, dt * plates(c, c.hurtBy.last), HULLS[c.back.escapes]); // time under what its plates are against wears it by what they let through
    fly.fires = guns.fires(c);
    stepFlight(fly, target, dt, around);
    holdClear(c, _was, _wasTurn, before, near); // the floor no great hull passes; its own way keeps it off long before
    if (fly.state === 'glide' && state !== 'glide') c.mark = choose(c); // it opens on whom it ran at; it may glide round another
    settle(c);
    guns.step(c, dt);
    tell(c, state, act, burnt);
    if ((c.grind -= dt) > 1e-9) return;
    c.grind = CAPITAL_GRIND;
    world.grind(c);
  }

  /** Broken: it drifts and turns on till it comes apart. */
  function drift(c, dt) {
    if (c.apart) return;
    const f = c.flight, { spin } = c.fly, rate = spin.length();
    f.position.addScaledVector(f.velocity, dt);
    if (rate > 1e-6) f.quaternion.multiply(_q.setFromAxisAngle(_a.copy(spin).divideScalar(rate), rate * dt)).normalize();
    spin.multiplyScalar(Math.exp(-dt * SLOWS));
    comeApart(world, c, dt);
  }

  const its = () => (sim.waveCruiser?.rogue ? sim.waveCruiser : null);
  /** Its hull is gone, by `by`: it breaks up. The parts still on it go with it, and pay as if shot off. */
  function down(c, by) {
    if (!c.alive) return;
    if (c === sim.darkCruiser) wake(true);
    c.alive = false;
    sim.rogueCruiserEnd = { fled: false, by: null };
    if (by) {
      for (const p of c.parts) if (p.alive) world.destroy(p, by);
      world.bounty(c, by);
    }
    breakUp(world, c, by);
    guns.drop(c);
  }
  return {
    stand, down, wake,
    /** Whether it holds its wave open: it lives, and has not got away. */
    holds: () => !!its()?.alive && !sim.rogueCruiserEnd,
    /** Its part `part` is off, by `by`: what it was for goes with it, and TAKES_ALONG of its share of the hull. */
    partDown(c, part, by) {
      const { name, kind, share } = part.plate;
      if (!c.alive || c.gone.has(name)) return;
      c.gone.add(name);
      if (kind === 'fin') lose(c.fly, FINS.findIndex((f) => f.name === name));
      if (kind === 'engine') c.fly.engines--;
      loseHull(c.dmg, c.dmg.hullMax * share * TAKES_ALONG);
      if (c.dmg.hull <= 1e-6) down(c, by);
    },
    step(dt) {
      const dark = sim.darkCruiser;
      if (dark && (dark.roused !== null || dark.dmg.hull < dark.dmg.hullMax || (sim.player.alive && dark.flight.position.distanceTo(sim.player.flight.position) < NEAR))) wake(dark.roused ?? true);
      const c = its();
      if (c?.dmg.staying) stepStaying(c.dmg.staying, dt); // (dark it takes no harm that does not wake it)
      guns.stepShocks(dt); // (it bites on, whatever becomes of it)
      if (c?.alive && c.left) warpsOut(c);
      else if (c?.arrival > 0) c.arrival = Math.max(0, c.arrival - dt); // (its parts': the world's stepArrivals)
      else if (c?.alive) go(c, dt);
      else if (c) drift(c, dt);
    },
  };
}
