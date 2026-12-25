// The Prism's fight (docs/superpowers/specs/2026-12-24-four-bosses-design.md §5): three warships as one behind a thick
// lance, then apart, each at its own work, then one again for a while (the world's stepSplit parts and joins them).
// - Together: a thick line shot on a clock, the ship gliding round you between them, and the Splinter's crystals in the gaps.
// - The Splinter strafes and throws crystals. The Lancer stands far off and fires a thin line shot.
// - The Guard has no gun of its own. It flies before the ship your bracket is on, its mirrors to you, and turns its back
//   to vent; and far from the Lancer it leaves its cover to catch that ship's lance on a cheek and send it on to you,
//   stronger. Alone, it rams.
// `flyPrism` flies each of the four, on what ai.js hands in (its HELM: that file imports this one); `stepPrism` is what
// it fires, which a stun breaks off.
import { Quaternion, Vector3 } from 'three';
import { emitterOf, hullPoint, phaseOf } from './boss.js';
import { harmed, holdMark, markFor, mateOf, pickGunMark, restAfter, showsTill, spend } from './bossquarry.js';
import { addLine, dropLines } from './lineshot.js';
import { berthOf } from './shatter.js';

const DEG = Math.PI / 180;
/** The lances, as line shots (see lineshot.js): the three's together, the Lancer's own, and what the Guard sends on. */
export const THICK = Object.freeze({ follow: 1, hold: 0.8, burn: 0.5, width: 12, damage: 55, reach: 1200 });
export const THIN = Object.freeze({ follow: 0.8, hold: 0.6, burn: 0, width: 3, damage: 28, reach: 900 });
export const BOOSTED = Object.freeze({ follow: 0.75, hold: 0.75, burn: 0, width: 7, damage: 75, reach: 1200 });
/** The Lancer's shot into the Guard's cheek: it harms nobody, and is as long as they are apart. */
const FEED = Object.freeze({ follow: 0.6, hold: 0, burn: 0, width: 3, damage: 0, reach: 1 });
/** A lance goes for a squadmate only this near dead ahead of it. */
const AHEAD = Math.cos(70 * DEG);
/** The Splinter's volley: a crystal on where you will be and `ring` more over a `cone` (degrees, half) round it; its facets flash `tell` before. */
export const CRYSTALS = Object.freeze({ ring: 15, cone: 5, damage: 4, speed: 300, reach: 600, tell: 0.35 });
/** Joined, its first volley leaves this long after a lance is loosed, the second its phase's `second` after that: sooner if it must be to reach you before the next lance holds, but never this near the first, and `clear` of the hold. */
const JOINED = Object.freeze({ first: 0.6, least: 0.55, clear: 0.15, mouth: Object.freeze([0, 24, -48]) }); // it leaves from ahead of the yoke, which its own muzzle lies inside of
/** How far their muzzles keep off you. */
export const STAND = Object.freeze({ splinter: 320, lancer: 480 });
const FIRST = Object.freeze({ thick: 3, again: 0.8, splinter: 1.5, lancer: 2.5, boost: 5, ram: 1.5 }); // seconds to each one's first, from its arrival or from their parting (`again`: the thick lance's from their joining)
/**
 * The Guard's cover: `gap` of space between it and the ship it covers, going round that ship at most `swing` radians a
 * second and `speed` in all; `holds` seconds of it, then it vents for `vents`, `aside` off the line, its back to you.
 */
export const COVER = Object.freeze({ gap: 45, swing: 0.48, speed: 160, holds: 6, vents: 3, aside: 50 * DEG, near: 0.2, off: 40 });
const LONG = 75; // the Guard, from its middle to its stern
/** The boosted shot: begun with you more than `far` from the Lancer; the Guard is `turns` (at `most`) getting into place, and `breaks` damage to it while it glows ends it. Two sides of it open wider than `flat` cannot be caught: it steps aside first. */
export const BOOST = Object.freeze({ far: 350, turns: 0.8, most: 2.2, breaks: 120, flat: 125 * DEG, square: 0.12 });
/** The Guard alone rams: a glint of `tell`, then `speed` straight on through where you will be and `past` it, one hit. */
export const RAM = Object.freeze({ every: 4, tell: 0.8, speed: 150, past: 130, damage: 40, stand: 330, reach: 900 });

const _to = new Vector3(), _out = new Vector3(), _tangent = new Vector3(), _want = new Vector3(), _mouth = new Vector3(), _aim = new Vector3();
const _l = new Vector3(), _p = new Vector3(), _face = new Vector3(), _up = new Vector3(), _side = new Vector3(), _n = new Vector3();
const _q = new Quaternion(), _qi = new Quaternion();
const Y = new Vector3(0, 1, 0), NOSE = new Vector3(0, 0, -1);

/** What a ship of the Prism's keeps: the clock of its shot (`next`), how long is left of one under way (`aims`), its volley's flash (`facets`) and its read of your turn. */
const armed = (next) => ({ next, aims: 0, facets: 0, spin: 0, seen: null, turn: new Vector3(), drift: new Vector3() });
/**
 * Each one's mind as it arrives (`axis`: a way, for the two that circle you to circle about). The locked ship's `spot`:
 * where it is gliding to, for `glide` seconds yet, `round` which way next; `since`: since its last lance was loosed,
 * `sent` the volleys since; `told`, whether you have been told how the Guard covers. The Guard's `cover`: the ship it covers, `covered` for how long since it last vented, `vent`
 * seconds left of venting; `boost`, its boosted shot under way, or null; `ram`, its charge, `rammed` the seconds to its next.
 */
const MINDS = {
  prism: () => ({ ...armed(FIRST.thick), spot: new Vector3(), glide: 0, round: 1, since: -Infinity, sent: 0, told: false }),
  splinter: (axis) => ({ ...armed(FIRST.splinter), axis }),
  lancer: (axis) => ({ ...armed(FIRST.lancer), axis }),
  guard: () => ({ ...armed(FIRST.boost), cover: null, covered: 0, covering: false, vent: 0, side: 1, boost: null, ram: null, rammed: FIRST.ram }),
};
export const createPrismMind = (role, axis) => MINDS[role](axis);

const others = (ship) => ship.mount.host.split.bodies.filter((b) => b !== ship && b.alive);
const bodyOf = (boss, role) => boss.split?.bodies.find((b) => b.role === role && b.alive) ?? null;
/** The boosted shot the three are at now, or null. */
export const boosting = (boss) => bodyOf(boss, 'guard')?.ai.boost ?? null;
/** The mirrors that stand on the Guard. */
const cheeks = (guard) => guard.mount.host.parts.filter((p) => p.alive && p.role === 'reflector' && p.mount.on === guard);

// ---------- how they fly ----------

const brake = (left, accel, helm) => Math.sqrt(2 * accel * Math.max(0, left) * helm.GLIDE_BRAKE);

/**
 * The locked ship keeps off you at its phase's range, its bow to you. It glides round you between its lances, one way
 * then the other, each time to a place marked as it starts, and holds still while one is on its way; with nowhere to
 * glide it closes when you are past its range.
 */
function whole(ship, sim, dt, helm) {
  const ai = ship.ai, f = ship.flight, t = helm.target(sim), { glide, flight } = helm.ROLE_STATS.prism, { range } = phaseOf(ship);
  helm.readTurn(ai, t, dt);
  _to.copy(t.position).sub(f.position);
  const d = _to.length();
  _to.normalize();
  _want.set(0, 0, 0);
  if (ai.aims <= 0) {
    if (ai.glide <= 0 && ai.sent > 0) { // round the upright through you, squared to the line to it, so it slides as far from over or under you
      _out.copy(_to).negate();
      _side.copy(Y).addScaledVector(_out, -_out.y);
      if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0).addScaledVector(_out, -_out.x);
      ai.spot.copy(_out).applyAxisAngle(_side.normalize(), ai.round * glide.round).multiplyScalar(range).add(t.position);
      ai.round = -ai.round;
      ai.glide = glide.most;
    }
    if (ai.glide > 0) {
      ai.glide -= dt;
      const left = _want.copy(ai.spot).sub(f.position).length();
      if (left < 8) ai.glide = 0;
      _want.setLength(Math.min(glide.speed, brake(left, flight.accel, helm)));
    } else if (d > range) _want.copy(_to).multiplyScalar(Math.min(glide.speed, brake(d - range, flight.accel, helm)));
  }
  return { ...helm.steer(ship, sim, _to, 0), ...helm.slide(ship, sim, _want, flight) };
}

/** The three are joining: this one slides for its own place in the whole (see shatter.js berthOf), in line with it. */
function toBerth(ship, sim, helm) {
  const { host } = ship.mount, { flight } = helm.ROLE_STATS[ship.role], left = berthOf(host, ship, _want).sub(ship.flight.position).length();
  _want.setLength(Math.min(flight.boostSpeed, brake(left, flight.accel, helm)));
  return { ...helm.lineUp(ship.flight, host.flight.quaternion), ...helm.slide(ship, sim, _want, flight) };
}

/** It circles you, its muzzle `STAND` off, its bow along `way` (at you, if none is given). */
function strafe(ship, sim, dt, helm, way = null) {
  const { flight } = helm.ROLE_STATS[ship.role], t = helm.target(sim), f = ship.flight;
  helm.readTurn(ship.ai, t, dt);
  _want.copy(helm.onCircle(ship, t, STAND[ship.role] - ship.plan.emitter[2])).sub(f.position).setLength(flight.maxSpeed);
  const c = helm.slide(ship, sim, _want, flight);
  return { ...helm.steer(ship, sim, way ?? _to.copy(t.position).sub(f.position).normalize(), 0), ...c };
}

/** The Lancer turns its bow to its line's mark, and for a boosted shot to the Guard's cheek. */
function lancer(ship, sim, dt, helm) {
  const shot = boosting(ship.mount.host);
  if (shot && shot.stage !== 'glow') return strafe(ship, sim, dt, helm, _l.copy(shot.cheek.flight.position).sub(ship.flight.position).normalize());
  const line = ship.ai.aims > 0 ? sim.lines.find((l) => l.ship === ship) : null;
  return strafe(ship, sim, dt, helm, line ? _l.copy(line.dir) : null);
}

/** The ship the Guard covers: the one your bracket is on, else the one your squadmates have hurt most of late, else the one it covered. */
export function toCover(guard, sim) {
  const free = others(guard), { target } = sim.player;
  if (free.includes(target)) return target;
  const [most] = free.filter((b) => harmed(b, sim.time) > 1).sort((a, b) => harmed(b, sim.time) - harmed(a, sim.time));
  return most ?? (free.includes(guard.ai.cover) ? guard.ai.cover : free[0]);
}

/** How far before the ship it covers the Guard keeps, middle to middle. */
const before = (ship) => -ship.plan.emitter[2] + COVER.gap + LONG;

/** The Guard: before the ship it covers, venting, catching the Lancer's shot, or with the other two gone, ramming. */
function guard(ship, sim, dt, helm) {
  const ai = ship.ai, f = ship.flight, { flight } = helm.ROLE_STATS.guard, t = helm.target(sim);
  ai.covering = false;
  helm.readTurn(ai, t, dt);
  _to.copy(t.position).sub(f.position).normalize();
  if (ai.boost) return catches(ship, sim, helm);
  ai.cover = toCover(ship, sim) ?? null;
  if (!ai.cover) return rams(ship, sim, helm);
  const c = ai.cover.flight, at = before(ai.cover);
  _out.copy(f.position).sub(c.position);
  const r = Math.max(_out.length(), 1);
  _out.divideScalar(r);
  _p.copy(t.position).sub(c.position).normalize(); // the way it covers
  if (ai.vent > 0) {
    helm.sideways(_side, _p);
    _p.applyAxisAngle(_n.crossVectors(_p, _side).normalize(), ai.side * COVER.aside);
  }
  const left = _out.angleTo(_p);
  _tangent.copy(_p).addScaledVector(_out, -_out.dot(_p));
  if (_tangent.lengthSq() < 1e-8) helm.sideways(_tangent, _out);
  _tangent.normalize();
  const round = Math.min(COVER.swing * r, brake(left * r, flight.accel, helm)), along = Math.min(COVER.speed, brake(Math.abs(at - r), flight.accel, helm));
  _want.copy(_tangent).multiplyScalar(round).addScaledVector(_out, Math.sign(at - r) * along).add(c.velocity).clampLength(0, COVER.speed);
  if (ai.vent > 0) {
    ai.vent -= dt;
    _to.negate(); // its back to you
  } else {
    ai.covering = left < COVER.near && Math.abs(at - r) < COVER.off;
    if (ai.covering) ai.covered += dt;
    if (ai.covered >= COVER.holds) {
      Object.assign(ai, { covered: 0, vent: COVER.vents, side: -ai.side });
    }
  }
  const slid = helm.slide(ship, sim, _want, flight);
  return { ...helm.steer(ship, sim, _to, 0), ...slid };
}

/**
 * How the Guard must lie for the face of `cheek` to halve the angle between the ways to the Lancer (`_l`) and to you
 * (`_p`), its deck as near up as may be: into `out`.
 */
function mirrored(cheek, out) {
  _face.copy(_l).add(_p);
  if (_face.lengthSq() < 1e-6) _face.crossVectors(_l, Y);
  _face.normalize();
  _up.copy(Y).addScaledVector(_face, -_face.y);
  if (_up.lengthSq() < 1e-4) _up.copy(NOSE).addScaledVector(_face, _face.z);
  _up.normalize();
  const n = cheek.mount.normal;
  _qi.setFromUnitVectors(n, _face); // the face there; then rolled about it until its deck is up
  _side.copy(Y).applyQuaternion(_qi);
  const turn = Math.atan2(_n.crossVectors(_side, _up).dot(_face), _side.dot(_up));
  return out.setFromAxisAngle(_face, turn).multiply(_qi);
}

/** The ways to the Lancer's muzzle (`_l`) and to you, at `you` (`_p`), from the Guard; the angle between them. */
function ways(ship, you) {
  const from = ship.flight.position;
  emitterOf(bodyOf(ship.mount.host, 'lancer'), _l).sub(from).normalize();
  _p.copy(you).sub(from).normalize();
  return _l.angleTo(_p);
}

/** It turns a cheek to catch the Lancer's shot and send it on to you, and steps out of the line between you while that is too flat; `ready` once it is there. */
function catches(ship, sim, helm) {
  const { boost } = ship.ai, { flight } = helm.ROLE_STATS.guard;
  _want.set(0, 0, 0);
  if (bodyOf(ship.mount.host, 'lancer')) { // gone, the shot is broken off (see stepBoost)
    const open = ways(ship, helm.target(sim).position);
    mirrored(boost.cheek, boost.lies);
    if (open > BOOST.flat) {
      _want.copy(_l).add(_p).negate(); // away from the line between them
      if (_want.lengthSq() < 1e-3) helm.sideways(_want, _p);
      _want.setLength(COVER.speed);
    }
    boost.ready = open <= BOOST.flat && ship.flight.quaternion.angleTo(boost.lies) < BOOST.square;
  }
  return { ...helm.lineUp(ship.flight, boost.lies), ...helm.slide(ship, sim, _want, flight) };
}

/** The cheek that sends the Lancer's shot on to you, at `you`, with the Guard's bow turned most away from you. */
function pickCheek(ship, you) {
  ways(ship, you);
  let best = null, least = Infinity;
  for (const cheek of cheeks(ship)) {
    mirrored(cheek, _q);
    const toYou = _n.copy(NOSE).applyQuaternion(_q).dot(_p);
    if (toYou < least) [best, least] = [cheek, toYou];
  }
  return best;
}

/** Alone, it turns its bow on you and keeps near; charging, it goes straight on. */
function rams(ship, sim, helm) {
  const { ram } = ship.ai, f = ship.flight, { flight } = helm.ROLE_STATS.guard;
  if (ram?.left > 0) return { ...helm.steer(ship, sim, _aim.copy(ram.way), 0), ...helm.slide(ship, sim, _want.copy(ram.way).multiplyScalar(RAM.speed), flight) };
  const t = ram?.mate?.flight ?? helm.target(sim), d = f.position.distanceTo(t.position);
  if (ram) _to.copy(helm.leadCurve(f.position, t.position, t.velocity, ram.mate ? sim.zero : ship.ai.turn, RAM.speed, _aim) ?? t.position).sub(f.position).normalize();
  _want.copy(_to).multiplyScalar(ram || d <= RAM.stand ? 0 : flight.maxSpeed);
  return { ...helm.steer(ship, sim, _to, 0), ...helm.slide(ship, sim, _want, flight) };
}

const FLIES = { prism: whole, splinter: strafe, lancer, guard };
/** The controls of `ship`, the locked Prism or one of its three. */
export function flyPrism(ship, sim, dt, helm) {
  return ship.mount?.host.split?.fusing ? toBerth(ship, sim, helm) : FLIES[ship.role](ship, sim, dt, helm);
}

// ---------- what they fire ----------

/** Whether `ship` is a Prism, or one of the three it comes apart into. */
export const ofPrism = (ship) => ship.role in STEPS && (ship.mount?.host ?? ship).role === 'prism';

/**
 * What a ship of the Prism's fires, a step on; a stun breaks off whatever it had begun. `io`: `sim`, `target()` (you, as
 * it sees you), `seen(ship)`, `lead(from, p, turn, speed, out)` and `ahead(p, turn, t, out)` (ai.js leadCurve and
 * curveAhead), `throwCrystals(ship, from, dir)`, `ram(ship, struck)` and `emit(event)`.
 */
export function stepPrism(ship, dt, io) {
  const boss = ship.mount?.host ?? ship;
  if (ship.stun > 0 || boss.split?.fusing) return void breakOff(ship, io);
  STEPS[ship.role](ship, dt, io, phaseOf(boss));
}

/** The three are one again: its lance comes soon. */
export const rejoined = (boss) => Object.assign(boss.ai, { next: FIRST.again, since: -Infinity, sent: 0, glide: 0 });

/** What `ship` had under way is off. */
export function breakOff(ship, io) {
  const ai = ship.ai;
  if (ai.aims > 0) dropLines(io.sim.lines, ship);
  Object.assign(ai, { aims: 0, facets: 0 });
  if (ship.role === 'guard') {
    endBoost(ship, io);
    if (ai.ram) spend(ship, 'ram');
    ai.ram = null;
  }
}

const STEPS = {
  prism(ship, dt, io, phase) {
    const ai = ship.ai;
    ai.since += dt;
    if (stepLance(ship, dt, io, THICK, phase.lance)) Object.assign(ai, { since: -THICK.follow - THICK.hold, sent: 0 });
    if (ai.facets > 0) return void stepVolley(ship, dt, io, hullPoint(ship, _mouth.fromArray(JOINED.mouth), _mouth));
    if (ai.sent >= 2) return;
    const from = hullPoint(ship, _mouth.fromArray(JOINED.mouth), _mouth), who = markCrystals(ship, dt, io, from);
    const due = JOINED.first + ai.sent * phase.second - CRYSTALS.tell;
    // What is left until the next lance holds, once a volley begun now has reached them: none is under way with that.
    const spare = who ? Math.max(ai.next, 0) + THICK.follow - JOINED.clear - CRYSTALS.tell - who.position.distanceTo(from) / CRYSTALS.speed : 0;
    if (ai.since < due && !(ai.sent === 1 && ai.since >= JOINED.first + JOINED.least - CRYSTALS.tell && spare < 2 * dt && spare >= 0)) return;
    ai.sent++;
    if (who && spare >= 0) flash(ship, io, from);
  },
  splinter(ship, dt, io, phase) {
    const ai = ship.ai, from = emitterOf(ship, _mouth);
    ai.next -= dt;
    if (ai.facets > 0) return void stepVolley(ship, dt, io, from);
    if (!markCrystals(ship, dt, io, from) || ai.next > CRYSTALS.tell) return void (ai.next = Math.max(ai.next, CRYSTALS.tell));
    ai.next += phase.crystals;
    flash(ship, io, from);
  },
  lancer(ship, dt, io, phase) {
    if (boosting(ship.mount.host)) return void (ship.ai.next = Math.max(0, ship.ai.next - dt)); // none of its own beside that one: ready, it waits
    stepLance(ship, dt, io, THIN, phase.thin);
  },
  guard(ship, dt, io, phase) {
    if (others(ship).length === 0) return stepRam(ship, dt, io);
    if (ship.ai.covering && !ship.mount.host.ai.told) { // once a fight
      ship.mount.host.ai.told = true;
      io.emit({ type: 'covering', id: ship.id });
    }
    stepBoost(ship, dt, io, phase);
  },
};

/**
 * `ship`'s lance, a step on: `every` seconds from shot to shot, it takes its mark (you, or a squadmate: bossquarry.js) and
 * a line of `spec` leaves its muzzle. True as one starts.
 */
function stepLance(ship, dt, io, spec, every) {
  const ai = ship.ai, { sim } = io;
  ai.next -= dt;
  if (ai.aims > 0) {
    ai.aims -= dt;
    if (ai.aims <= spec.burn && !ai.loosed) {
      ai.loosed = true;
      io.emit({ type: 'prismLance', id: ship.id, thick: spec === THICK, fires: true, pos: emitterOf(ship, new Vector3()) });
    }
    return false;
  }
  if (ai.next > 0) return false;
  const from = emitterOf(ship, _mouth), nose = _n.copy(NOSE).applyQuaternion(ship.flight.quaternion);
  const reach = (at) => at.position.distanceTo(from) <= spec.reach;
  const mark = markFor(ship, sim, 'lance', { seen: io.seen(ship), may: reach, mayMate: (at) => reach(at) && _aim.copy(at.position).sub(from).normalize().dot(nose) >= AHEAD });
  if (!mark) return false;
  holdMark(ship, 'lance', sim.time);
  const mate = mateOf(ship, 'lance'), all = spec.follow + spec.hold + spec.burn, turn = mate ? sim.zero : ai.turn;
  ai.next = restAfter(ship, 'lance', every, sim.time, all);
  showsTill(ship, 'lance', sim.time + all);
  spend(ship, 'lance');
  Object.assign(ai, { aims: all, mate, loosed: false });
  addLine(sim.lines, { ship, spec, muzzle: (out) => emitterOf(ship, out), lead: (t, out) => { const p = mate?.flight ?? io.target(); return io.ahead(p, turn, t, out); } });
  io.emit({ type: 'prismLance', id: ship.id, thick: spec === THICK, fires: false, pos: from.clone(), ...(mate && { mate: mate.id }) });
  return true;
}

/** Whom the crystals are for (its flight), from `from`: whoever its gun picks (bossquarry.js) within their reach, or null. */
function markCrystals(ship, dt, io, from) {
  const { sim } = io, reach = (at) => at.position.distanceTo(from) <= CRYSTALS.reach;
  pickGunMark(ship, sim.boss, sim, dt, reach);
  const mate = ship.ai.quarry;
  if (mate) return mate.flight;
  return io.seen(ship) && reach(io.target()) ? io.target() : null;
}

/** The facets flash: a volley leaves at the end of it. */
function flash(ship, io, from) {
  ship.ai.facets = CRYSTALS.tell;
  io.emit({ type: 'facets', id: ship.id, pos: from.clone(), ...(ship.ai.quarry && { mate: ship.ai.quarry.id }) });
}

/** Its flash runs out, and the volley leaves `from`, on where its mark will be. */
function stepVolley(ship, dt, io, from) {
  const ai = ship.ai;
  ai.facets -= dt;
  if (ai.facets > 0) return;
  ai.facets = 0;
  const mate = ai.quarry?.alive ? ai.quarry : null, who = mate?.flight ?? io.target();
  const way = io.lead(from, who, mate ? io.sim.zero : ai.turn, CRYSTALS.speed, _aim).sub(from);
  if (way.lengthSq() < 1e-6) way.copy(NOSE).applyQuaternion(ship.flight.quaternion);
  io.throwCrystals(ship, from, way.normalize());
}

/** The boosted shot's clock and its stages: `turn`, `feed` (the Lancer's line into the cheek), `glow` (the line on to you). */
function stepBoost(ship, dt, io, phase) {
  const ai = ship.ai, boss = ship.mount.host, { sim } = io, from = bodyOf(boss, 'lancer');
  ai.next -= dt;
  if (!ai.boost) {
    if (!from || ai.next > 0 || ai.vent > 0 || from.ai.aims > 0 || from.stun > 0 || !io.seen(ship)) return;
    if (emitterOf(from, _mouth).distanceTo(io.target().position) <= BOOST.far) return;
    const cheek = pickCheek(ship, io.target().position);
    if (!cheek) return;
    ai.next = Math.max(ai.next + phase.boost, phase.boost / 2); // on its beat, though a vent or a thin lance held it up
    ai.boost = { stage: 'turn', t: 0, cheek, ready: false, took: 0, lies: new Quaternion(), line: null };
    return;
  }
  const b = ai.boost;
  if (!from || from.stun > 0 || !b.cheek.alive) return endBoost(ship, io);
  b.t += dt;
  if (b.stage === 'turn' && ((b.ready && b.t >= BOOST.turns) || b.t >= BOOST.most)) {
    Object.assign(b, { stage: 'feed', t: 0 });
    b.line = addLine(sim.lines, { ship, spec: { ...FEED }, muzzle: (out) => emitterOf(from, out), lead: (t, out) => out.copy(b.cheek.flight.position) }); // the Guard's: it ends with either
    io.emit({ type: 'boost', id: ship.id, stage: 'feed', pos: emitterOf(from, new Vector3()) });
  }
  if (b.stage === 'feed') {
    if (b.line) b.line.spec.reach = emitterOf(from, _mouth).distanceTo(b.cheek.flight.position);
    if (b.t < FEED.follow) return;
    Object.assign(b, { stage: 'glow', t: 0, took: 0 });
    b.line = addLine(sim.lines, { ship, spec: BOOSTED, muzzle: (out) => out.copy(b.cheek.flight.position), lead: (t, out) => io.ahead(io.target(), ai.turn, t, out) });
    io.emit({ type: 'boost', id: ship.id, stage: 'glow', pos: ship.flight.position.clone() });
  }
  if (b.stage !== 'glow') return;
  if (b.took >= BOOST.breaks) return endBoost(ship, io);
  if (b.t < BOOSTED.follow + BOOSTED.hold) return;
  ai.boost = null;
  io.emit({ type: 'boost', id: ship.id, stage: 'fired', pos: b.cheek.flight.position.clone() });
}

/** The boosted shot is broken off: neither line of it comes. */
function endBoost(ship, io) {
  const b = ship.ai.boost;
  if (!b) return;
  ship.ai.boost = null;
  if (b.line) dropLines(io.sim.lines, ship, b.line);
  if (b.stage === 'glow') io.emit({ type: 'boost', id: ship.id, stage: 'broken', pos: ship.flight.position.clone() });
}

/** `amount` of your side's damage was fired into `ship`, before anything is taken off it: the Guard, or a mirror on it, glowing, counts it (see BOOST). */
export function struckGlowing(ship, amount) {
  const boost = (ship.role === 'reflector' ? ship.mount?.on : ship)?.ai?.boost;
  if (boost?.stage === 'glow') boost.took += amount;
}

/** How near `ship`'s lance is to being loosed, 0 at rest to 1 as it goes, and while it burns. The Guard's is the shot it glows with. */
export function lanceCharge(ship) {
  const { boost, aims } = ship.ai;
  if (ship.role === 'guard') return boost?.stage === 'glow' ? Math.min(1, 0.35 + boost.t / (BOOSTED.follow + BOOSTED.hold)) : 0;
  if (ship.role === 'lancer' && boosting(ship.mount.host)?.stage === 'feed') return 1;
  const spec = ship.role === 'prism' ? THICK : THIN;
  return aims > 0 ? Math.min(1, 1 - (aims - spec.burn) / (spec.follow + spec.hold)) : 0;
}

/** Whether `ship` is one of the Prism's with something on its way to you: a lance laid, the shot the Guard glows with, a charge. One for a squadmate is no danger of yours. */
export function menaces(ship) {
  if (!ofPrism(ship)) return false;
  const { ram, aims, mate } = ship.ai;
  return ram ? !ram.mate : lanceCharge(ship) > 0 && !(aims > 0 && mate);
}

/** Whether `ship` is the last Guard driving along its line, or a mirror on it: what it does to whoever it meets is its ram's (see world.js ram). */
export const charging = (ship) => (ship.mount?.on ?? ship).ai?.ram?.left > 0;

/** The Guard alone: its clock, its glint, and its charge, which hurts each ship it meets once. */
function stepRam(ship, dt, io) {
  const ai = ship.ai, { sim } = io;
  if (ai.boost) endBoost(ship, io);
  ai.rammed -= dt; // to its next
  if (!ai.ram) {
    const near = (at) => at.position.distanceTo(ship.flight.position) <= RAM.reach;
    if (ai.rammed > 0 || !markFor(ship, sim, 'ram', { seen: io.seen(ship), may: near })) return;
    holdMark(ship, 'ram', sim.time);
    const mate = mateOf(ship, 'ram');
    ai.ram = { t: RAM.tell, left: 0, mate, way: new Vector3(), struck: new Set() };
    ai.rammed = restAfter(ship, 'ram', RAM.every, sim.time, RAM.every);
    showsTill(ship, 'ram', sim.time + RAM.every);
    spend(ship, 'ram');
    io.emit({ type: 'ramTell', id: ship.id, pos: ship.flight.position.clone(), ...(mate && { mate: mate.id }) });
    return;
  }
  const { ram } = ai;
  if (ram.t > 0) {
    ram.t -= dt;
    if (ram.t > 0) return;
    const who = ram.mate?.flight ?? io.target();
    io.lead(ship.flight.position, who, ram.mate ? sim.zero : ai.turn, RAM.speed, ram.way).sub(ship.flight.position);
    ram.left = ram.way.length() + RAM.past;
    ram.way.normalize();
    return;
  }
  io.ram(ship, ram.struck);
  ram.left -= Math.max(ship.flight.velocity.dot(ram.way), RAM.speed / 5) * dt; // as far as it has gone; held up, it gives over
  if (ram.left <= 0) ai.ram = null;
}
