// Which of its ten attacks a Devilfish takes and how it flies them (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §3):
// free to attack it scores those its body can still do by where its mark is and how long it has not used each, never one of its
// last two; it gets into place for it without ever stopping, shows it, and does it. What they do in the world is
// devilfishattacks.js's. Its body and its lamps are asked for here.
import { Vector3 } from 'three';
import { forwardOf, rightOf } from './flight.js';
import { fairGame, holdMark, markFor, pickGunMark, pointsAt, REPICK, restAfter, showsTill, spend } from './bossquarry.js';
import { PACE, circle, circleOn, comeAt, go, overThem, passOn, slipBy, wheel } from './devilfishflight.js';
import { RAY, SEEKERS, SPIT, TURN_LASTS, bearsDown, gunsOf, tipPoint, whipSwing } from './devilfishattacks.js';

/** The seconds it flies its wheel between attacks, by its stage; and before its first. */
const RESTS = [0.1, 0.1, 0.1], FIRST = 2.5;
/** …and so much longer for each outer wing it has lost: it is slower to come about. */
const LAME = 0.6;
/** Getting into place it comes about, and gathers way, so much harder than it does else, at sector 4 and from 12 on; and how fast it goes out for room, over what they fly. */
export const PACES = { keen: [1.25, 1.7], out: [300, 380] };
/** Each of these is followed by the same other one, begun as it ends: the way out of the first is toward the second. (With both horns gone, its walls are by its breach.) */
export const THEN = { noose: ['drill'], cross: ['horns', 'breach'] };
/** …for which it needs no more room than this. */
const THEN_NEAR = { drill: 500, horns: 330 };
/** What follows `what` as its body is now, or null. */
export const after = (ship, what) => THEN[what]?.find((next) => whole(ship, next)) ?? null;
/** It gives up getting into place after this long, and takes another. */
const PATIENCE = 5;
/** Getting into place for so long, it does one of its short ones on the way if it stands right for it. */
const FILLS = ['whip', 'shears', 'cross', 'ripple'], FILL_AFTER = 0.3;
/** …but not on its way to one of those, nor to the drill, which begins farthest out: put off, it would hardly ever come. */
const UNBROKEN = new Set([...FILLS, 'drill']);
/** One who keeps at its tail it cannot fly clear of: after so long it makes do with less room, where an attack has a `least`. */
const KEPT_AT = 2.5;
/** The next one's sign may begin this long before the last shots of a volley are out, by its stage: always less than the sign lasts. */
const LAPS = [0.6, 0.85, 0.85];
/** On its way out for a shape it turns its face to them this far short of where it stands off; there once, it gives this much ground before it goes out again. */
const TURNS = 120, GIVES = 15;
/** Standing off, it comes round ahead of whoever it is for, within this of their nose (radians: well inside the window), before its sign begins; so long at most, for one who will not look. */
const SEEN = 0.45, WAITS = 1;
/** These begin with its nose on them, from far enough off. */
const AIMED = new Set(['drill']);
/** …but these come at them, from wherever it is. */
const CLOSE = new Set(['horns', 'lance', 'breach', 'wrap']);
/** An attack it stands right for is worth more to it than one it must fly to: half as much for each this many seconds of the way; far more so as it breaks off a noose. */
const HASTE = 0.8, QUIT_HASTE = 0.3;
/** Fresh from a noose it broke off, for `quits` seconds at most, it is going far faster than it does for any other: it turns and slows so hard, until its next sign begins, which waits till it is down to `under` and, for a shape, `far` times as far off as else. */
const QUIT_FLIES = Object.freeze({ turn: 3.2, haste: 6, under: 220, far: 1.2 });
/** How dear each is to it, by its stage. */
export const LIKES = {
  ripple: [1, 0.8, 0.6], drill: [0.8, 0.9, 0.8], horns: [1.8, 1.8, 1.4], whip: [1, 0.9, 0.7], cross: [0, 1.5, 1.2], breach: [0, 1.6, 1.4], noose: [0, 1.6, 1.3], shears: [0, 1.6, 1.8], wrap: [0, 0, 4.5],
};
/** Those it takes from far off, for whoever keeps away from it. */
const AFAR = new Set(['drill', 'whip', 'shears', 'wrap']), FAR = 520;
/** Those that are yours alone. */
const YOURS = new Set(['shears', 'wrap']);
/** One it has not shown you yet in this fight is worth so much more to it: whoever brings it down has met what it can do. */
const UNSEEN = 7;
const REACH = 1500; // whoever is farther off than this is out of its reach

const UP = new Vector3(0, 1, 0);
const _to = new Vector3(), _fwd = new Vector3(), _way = new Vector3(), _right = new Vector3(), _up = new Vector3(), _aim = { position: new Vector3(), velocity: new Vector3() };
const _round = { position: null, velocity: null }; // what it flies round as it draws its noose: that
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t, a, b) => { const u = clamp01((t - a) / (b - a)); return u * u * (3 - 2 * u); };

/** What its mind keeps of its attacks. */
export const createAttacks = () => ({ act: null, over: null, noose: null, salvo: null, spit: null, spits: FIRST, hard: 0, then: null, quit: 0, seeks: SEEKERS.first, caught: null, open: 0, rest: FIRST, last: [], used: {}, shown: new Set(), count: 0, next: null, wrapped: false, told: new Set(), sway: null, quick: 1, owes: false, behind: new Map(), rides: new Map(), draws: null, clear: 1 });

/** Whether what is left of its body can still do `what`. */
function whole({ ai: { lost } }, what) {
  if (what === 'horns' || what === 'shears') return !(lost.hornR && lost.hornL);
  if (what === 'whip' || what === 'lance') return !lost.tail;
  if (what === 'noose') return !(lost.wingR && lost.wingL);
  return true;
}

/** Whether it may do `what` now: it can, it did neither of its last two, it is not left the way its noose is, and is no breach or great move straight after that: whoever is just out of the ring flies fast up or down, the way those come; nor a drill as it breaks its noose off, the slowest to line up. */
const free = (ship, what, stage) => LIKES[what][stage - 1] > 0 && !ship.ai.last.includes(what) && whole(ship, what) && !(ship.ai.noose?.dies === null && RAY[what].up) && !((what === 'breach' || what === 'wrap') && ship.ai.last[0] === 'noose') && !ship.ai.last.includes(after(ship, what));

/** In a nebula's gas you see but so far: it stands off for its shapes at this much of the way. */
const MURK = 0.66;
/** How near it may begin `what`, `t` seconds after it set about it; and how far off it holds for a shape. */
const nearest = ({ ai }, what, t = 0) => ((t > KEPT_AT ? RAY[what].least : null) ?? RAY[what].near) * (RAY[what].holds ? ai.clear * (ai.quit ? QUIT_FLIES.far : 1) : 1);
const holdsAt = ({ ai }, what) => RAY[what].holds * ai.clear;

/** About how many seconds it must fly before it can begin `what` at flight `q`: 0, it stands right for it. */
function soon(ship, what, q) {
  const f = ship.flight, spec = RAY[what], d = _to.copy(q.position).sub(f.position).length();
  if (what === 'breach') return Math.max(0, f.position.y - q.position.y + spec.under - 220) / 240;
  // (for a shape it need not come about, but only turn its face)
  const off = Math.max(0, forwardOf(f.quaternion, _fwd).angleTo(_to) - (spec.holds ? Math.PI / 2 : spec.face)) / 1.3, near = nearest(ship, what);
  return d < near ? (near - d) / 170 + 2 : Math.max(0, d - spec.far) / 200 + off;
}

/** The attack it takes next at flight `q`. */
function choose(ship, stage, q) {
  const { ai } = ship, far = q.position.distanceTo(ship.flight.position);
  if (ai.then && whole(ship, ai.next)) return ai.next; // the second of a pair before all else
  if (ai.owes) return 'wrap';
  if (ai.next && whole(ship, ai.next)) return ai.next;
  let best = null, most = 0;
  for (const what of Object.keys(LIKES)) {
    if (!free(ship, what, stage)) continue;
    const unused = (ai.shown.has(what) ? 1 : UNSEEN) * Math.min(1, (ai.count - (ai.used[what] ?? -4)) / 5), near = AFAR.has(what) ? (far > FAR ? 1.5 : 0.8) : far > 760 ? 0.35 : 1;
    const score = (LIKES[what][stage - 1] * unused * near * (0.55 + 0.9 * ai.draws.next())) / (1 + soon(ship, what, q) / (ai.quit ? QUIT_HASTE : HASTE));
    if (score > most) [best, most] = [what, score];
  }
  return best;
}

/** `what` is begun at `who`: it gets into place for it. */
export function begin(ship, what, who, stage) {
  const { ai } = ship, side = ai.draws.next() < 0.5 ? -1 : 1;
  const act = { what, who, mode: 'set', t: 0, side, ghost: null, place: null, out: false, swung: 0 };
  if (what === 'ripple') Object.assign(act, { twice: stage > 1, dark: [ai.draws.int(2, 4), ai.draws.int(2, 4)], gap: [side, ai.draws.next() < 0.5 ? -1 : 1] });
  if (what === 'horns') act.holds = stage > 1 && !(ai.lost.hornR || ai.lost.hornL) && ai.draws.next() < 0.45;
  if (what === 'horns') Object.assign(act, { snaps: ai.draws.int(...RAY.horns.snaps), missed: 0, struck: new Set() });
  if (what === 'lance') act.sweeps = stage > 2;
  ai.act = act;
  return act;
}

const shift = (act, mode) => { act.mode = mode; act.t = 0; };
/** How long attack `act` does what it does. */
const lasts = (act, spec = RAY[act.what]) => (act.what === 'ripple' && act.twice ? spec.does + spec.second : act.what === 'lance' && act.sweeps ? spec.sweeps : act.what === 'wrap' ? spec.does + spec.passes : spec.does);

/** What it is on now, over: it rests, as long as this one's being a wingman's or yours has it. */
function finish(ship, sim, stage, { rest = RESTS[stage - 1], used = true } = {}) {
  const { ai } = ship, { what } = ai.act;
  rest += LAME * (ai.lost.wingR + ai.lost.wingL);
  ai.rest = what === 'lance' ? Math.max(ai.rest, 0.4) : restAfter(ship, what, rest, sim.time);
  if (what !== 'lance') spend(ship, what);
  ai.used[what] = ai.count;
  if (used) {
    ai.count++;
    ai.last = [what, ...ai.last].slice(0, 2);
    if (after(ship, what)) [ai.next, ai.then, ai.rest] = [after(ship, what), ai.act.who, 0];
  }
  ai.act = null;
  ai.fly.lean = null;
}

/** Its warning begins: from now it is for `act.who`. */
function warn(ship, sim, act) {
  shift(act, 'tell');
  ship.ai.did.push({ what: act.what, who: act.who, ...(act.what === 'ripple' && { more: { dark: gunsOf(ship, act.side) < 7 ? -1 : act.dark[0] } }) });
  if (act.what === 'wrap') ship.ai.owes = false;
  if (act.who === sim.player) ship.ai.shown.add(act.what);
  const spec = RAY[act.what];
  if (act.what === 'lance' || act.what === 'horns') pointsAt(sim, ship, act.what, act.who, sim.time + spec.tell + spec.does);
  else holdMark(ship, act.what, sim.time);
}

/** Where `q` will be if it flies on as it does, turning by `turn`: a flight of its own from now. */
const ghostOf = (q, turn) => ({ position: q.position.clone(), velocity: q.velocity.clone(), turn: turn.clone() });
function flyOn(ghost, dt) {
  const speed = ghost.velocity.length();
  ghost.velocity.addScaledVector(ghost.turn, dt);
  ghost.turn.multiplyScalar(Math.exp(-dt / TURN_LASTS));
  if (speed > 1e-3) {
    const by = ghost.velocity.length() / speed;
    ghost.turn.addScaledVector(ghost.velocity, -ghost.turn.dot(ghost.velocity) / Math.max(1e-6, ghost.velocity.lengthSq())); // it goes on round
    ghost.velocity.divideScalar(by);
  }
  ghost.position.addScaledVector(ghost.velocity, dt);
}

/** The aim of `act`, a step on: it flies on as they were, going after them as fast as it can; for the next of its volleys it is taken afresh. */
function aimOn(act, sim, turn, dt) {
  if (!act.ghost) return;
  const { again, chases, follows = act.missed ? chases : 0 } = RAY[act.what], { flight: q } = act.who;
  if (act.mode === 'do' && again?.some((at) => at <= act.t && at > act.t - dt)) act.ghost = takeAim(act, sim, turn);
  else flyOn(act.ghost, dt);
  if (!follows || act.what === 'noose') return; // (its ring does so itself)
  const off = _to.copy(q.position).sub(act.ghost.position).length();
  act.ghost.position.addScaledVector(_to, Math.min(1, (follows * dt) / Math.max(off, 1e-6)));
}
/** Where the mark of `act` is headed now, as that attack reckons it. */
const takeAim = ({ what, who }, sim, turn) => ghostOf(who.flight, RAY[what].straight ? sim.zero : RAY[what].level ? _way.copy(turn).setY(0) : turn);

/** Now and then a few missiles, whatever else it is at: but not as its own body comes at them, nor with someone in its horns. */
function seek(ship, sim, dt, stage, seen) {
  const { ai } = ship;
  ai.seeks -= dt;
  if (ai.seeks > 0 || ai.salvo || ai.caught || bearsDown(ship) || (ai.lost.wingR && ai.lost.wingL)) return;
  let flying = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === ship.id) flying++; });
  const left = Math.min(SEEKERS.count[stage - 1], SEEKERS.most - flying), who = left < 2 ? null : markFor(ship, sim, 'seekers', { seen, may: (f) => { const d = f.position.distanceTo(ship.flight.position); return d > SEEKERS.near && d < SEEKERS.far; } });
  if (!who) {
    ai.seeks = 0.5;
    return;
  }
  ai.salvo = { who, left, t: 0, side: ai.draws.next() < 0.5 ? -1 : 1 };
  ai.seeks = ai.draws.range(...SEEKERS.every[stage - 1]);
  spend(ship, 'seekers');
}

/** Its small guns, as it gets into place for its next: at whoever is near, or hurting it, and before or beside it. */
function snipe(ship, sim, dt, seen) {
  const { ai, flight: f } = ship;
  ai.spits -= dt;
  if (ai.spits > 0 || ai.spit || bearsDown(ship)) return;
  const sights = (q) => { const d = _to.copy(q.position).sub(f.position).length(); return d > SPIT.near && d < SPIT.far && forwardOf(f.quaternion, _fwd).angleTo(_to) < SPIT.wide; };
  pickGunMark(ship, ship, sim, REPICK, sights);
  const who = ai.quarry ?? sim.player;
  if (who === sim.player ? !seen || !who.alive || !sights(who.flight) : !fairGame(who, sim)) return;
  ai.spit = { who, left: SPIT.shots, t: 0, off: new Vector3(ai.draws.range(-1, 1), ai.draws.range(-1, 1), ai.draws.range(-1, 1)).multiplyScalar(SPIT.strays / Math.sqrt(3)) };
  ai.spits = SPIT.every[0] + (SPIT.every[1] - SPIT.every[0]) * ai.hard;
}

/** Whoever has sat in the cone behind its tail for long enough, or null. */
function atItsTail(ship, sim, dt) {
  const { ai, flight: f } = ship, spec = RAY.lance;
  let best = null;
  forwardOf(f.quaternion, _fwd);
  for (let i = -1; i < sim.wing.length; i++) {
    const s = i < 0 ? sim.player : sim.wing[i];
    const d = _to.copy(s.flight.position).sub(f.position).length();
    const there = s.alive && !s.unseen && d > spec.near && d < spec.far && -_to.dot(_fwd) > Math.cos(spec.cone) * d;
    const t = there ? (ai.behind.get(s.id) ?? 0) + dt : 0;
    ai.behind.set(s.id, t);
    if (t >= spec.sees && (!best || s === sim.player)) best = s;
  }
  return best;
}

/** The way round `q` that brings it ahead of them; ahead of them already, the way it is going, but for its noose the way that has it burn the wing tip nearer where they look. */
function wayBy(ship, what, q) {
  const f = ship.flight;
  if (what === 'noose' && inView(f.position, q)) return offNose(tipPoint(ship, 1, _way), q) < offNose(tipPoint(ship, -1, _way), q) ? 1 : -1;
  const seen = inView(f.position, q), along = seen ? _way.copy(f.velocity).sub(q.velocity) : forwardOf(q.quaternion, _way);
  _right.copy(f.position).sub(q.position); // its way round them, to one side: (-z, x)
  return -_right.z * along.x + _right.x * along.z < 0 ? -1 : 1;
}
/** How far point `at` is off the nose of flight `q`, in radians; and whether that is before them. */
const offNose = (at, q) => forwardOf(q.quaternion, _up).angleTo(_right.copy(at).sub(q.position)), inView = (at, q, within = SEEN) => offNose(at, q) < within;

/** Get into place for `act` at flight `q`: true once it is there. */
function getThere(ship, act, q, dt) {
  const { ai, flight: f } = ship, { fly } = ai, spec = RAY[act.what];
  const d = _to.copy(q.position).sub(f.position).length(), near = act.chain ? THEN_NEAR[act.what] ?? 0 : nearest(ship, act.what, act.t);
  const out = PACES.out[0] + (PACES.out[1] - PACES.out[0]) * ai.hard;
  forwardOf(f.quaternion, _fwd);
  if (act.what === 'breach') { // down past you, and well under
    _aim.position.copy(q.position).y -= spec.under;
    _way.copy(_aim.position).sub(f.position);
    const deep = _way.length() < 220;
    go(fly, _way, out, q, out);
    fly.turn = 2.2;
    return deep;
  }
  if (spec.holds && d >= (act.goes ? near - GIVES : near) && d <= spec.far) { // (there once, it does not go out again for a step they take after it)
    slipBy(ship, q, holdsAt(ship, act.what), act.goes ??= wayBy(ship, act.what, q), PACE.tight);
    Object.assign(fly, { turn: 1.5, haste: 1.6 });
    return _fwd.angleTo(_to) < spec.face;
  }
  if (AIMED.has(act.what) && d >= (act.waits > 0 ? near - TURNS : near) && d <= spec.far) { // far enough off: on across them, its nose coming round to them, or it would lose its room as it came about (as it waits to be looked at it comes a little nearer)
    slipBy(ship, q, Math.max(d, near + GIVES), act.goes ??= wayBy(ship, act.what, q), PACE.tight);
    Object.assign(fly, { turn: 1.5, haste: 1.6 });
    act.out = false;
    return _fwd.angleTo(_to) < spec.face;
  }
  if (!spec.holds && !AIMED.has(act.what) && d >= near && d <= spec.far && _fwd.angleTo(_to) < spec.face) return true;
  if (d < 300 && _way.copy(f.velocity).sub(q.velocity).angleTo(_to) < 0.7) { // it is coming right at you: on past, first
    act.out = d < near;
    comeAt(ship, q);
    wheel(ship, q, dt);
    return false;
  }
  if (act.out || d < near) { // away, and about
    act.out = d < near + (spec.room ?? 0); // (it goes on out as it comes about, but they may be after it)
    _way.copy(f.velocity).sub(q.velocity).normalize().addScaledVector(_to.normalize(), -0.9);
    if (_way.lengthSq() < 0.01) rightOf(f.quaternion, _way);
    _way.y *= 0.5;
    go(fly, _way, out, q, out);
    Object.assign(fly, { turn: 2.2, haste: 3, lean: null });
    if (spec.holds && d > near - TURNS) fly.face = fly.toward.copy(_to).normalize();
    return false;
  }
  comeAt(ship, q);
  wheel(ship, q, dt);
  Object.assign(fly, { turn: 2.2, haste: 1.6 });
  return false;
}

/** Straight for where whoever `q` is will be `after` seconds after its warning, and `off` short of there as that ends. */
function meet(ship, act, q, turn, after, off, helm) {
  const { fly } = ship.ai, left = Math.max(0, RAY[act.what].tell - act.t);
  helm.curveAhead(q.position, q.velocity, turn, left + after, fly.way).sub(ship.flight.position);
  fly.pace = Math.min(PACE.most, Math.max(PACE.least, (fly.way.length() - off) / Math.max(0.25, left)));
  fly.way.normalize();
}

/** How it flies as it shows `act` and does it. */
function flyIt(ship, act, q, dt, turn, helm) {
  const { ai, flight: f } = ship, { fly } = ai, spec = RAY[act.what], at = act.ghost ?? q, doing = act.mode === 'do';
  Object.assign(fly, { haste: 1.6, turn: 1.4, lean: null });
  if (ai.noose) Object.assign(_round, { position: ai.noose.at, velocity: ai.noose.velocity });
  switch (act.what) {
    case 'lance': // on away from them, its tail to them
      go(fly, _way.copy(f.position).sub(act.place ?? q.position), PACE.tight, q);
      fly.turn = 0.6;
      break;
    case 'ripple': case 'whip': case 'cross': case 'shears': // on across them, its face to them
      slipBy(ship, q, holdsAt(ship, act.what), act.goes, PACE.tight);
      break;
    case 'drill': {
      _way.copy(at.position).sub(f.position);
      _right.copy(_way).cross(UP).normalize().multiplyScalar(act.side * (spec.aside + spec.drift * (doing ? act.t : 0)));
      _way.add(_right).y += doing ? 90 * ease(act.t, 0.8, 2.2) : 0; // over whoever is there, by the time it is
      const on = at.velocity.dot(_way) / Math.max(1, _way.length()), comes = Math.min(PACE.wheel, Math.max(60, (_way.length() - spec.ends) / Math.max(0.3, spec.does + (doing ? 0 : spec.tell) - act.t)));
      go(fly, _way, Math.max(comes, PACE.least - on), at); // at them always: before one who comes at it, it would else back off, its tail to them
      const by = spec.spin * ((doing ? spec.tell : 0) + act.t);
      _right.copy(_way).cross(UP).normalize();
      fly.turn = 2;
      fly.lean = act.lean ??= new Vector3();
      fly.lean.crossVectors(_right, _way).normalize().multiplyScalar(Math.cos(by)).addScaledVector(_right, Math.sin(by));
      break;
    }
    case 'horns': {
      const left = Math.max(0.05, spec.tell + spec.shuts - (doing ? spec.tell : 0) - act.t);
      if (act.t > spec.burns && doing && !bites(ship, act)) { // on past them, the other way from where they went
        go(fly, _way.copy(f.velocity).sub(q.velocity).setY(0).normalize().setY(q.position.y > f.position.y ? -0.55 : 0.55), PACE.wheel, q);
        break;
      }
      if (act.missed || (doing && bites(ship, act))) { // so near, it keeps off them and slips on round them, its horns to them, for the next
        slipBy(ship, at, spec.stands, act.side, PACE.tight);
        Object.assign(fly, { haste: 3, turn: 1.6, lean: UP, face: fly.toward.copy(at.position).sub(f.position).normalize() });
        break;
      }
      _way.copy(at.position).sub(f.position);
      const away = _way.length();
      go(fly, _way, Math.min(spec.comes, Math.max(60, (away - spec.stands) / left)), at);
      Object.assign(fly, { haste: 3, turn: 1.6, lean: UP, face: fly.toward.copy(_way).normalize() });
      break;
    }
    case 'breach':
      if (!doing) {
        meet(ship, act, q, turn, spec.rises, 430, helm);
        fly.turn = 2.4;
      } else {
        const left = spec.rises - act.t;
        _way.copy(act.place).sub(f.position);
        if (left > 0.1) act.way.copy(_way).normalize();
        fly.way.copy(act.way);
        fly.pace = left > 0.1 ? Math.min(PACE.most, Math.max(150, (_way.length() - 150) / left)) : PACE.wheel;
        Object.assign(fly, { haste: 4, turn: 2, lean: act.lean });
      }
      break;
    case 'noose':
      if (!doing) {
        slipBy(ship, q, holdsAt(ship, act.what), fly.side = act.goes, PACE.tight);
        break;
      }
      Object.assign(fly, { turn: 3.2, haste: 6 });
      act.round = circle(ship, ai.noose ? _round : at, spec.flies, spec.pace, dt, Infinity); // faster than it ever flies else
      break;
    case 'wrap':
      act.lean ??= new Vector3();
      if (!doing) {
        meet(ship, act, q, turn, spec.does, spec.blind, helm);
        _way.copy(fly.way);
        act.lean.copy(_way).cross(UP).normalize().multiplyScalar(act.side);
      } else {
        if (!act.shut) fly.way.copy(act.place).sub(f.position).normalize();
        fly.pace = act.shut ? spec.pace : Math.min(PACE.most, Math.max(110, (act.place.distanceTo(f.position) - spec.mouth) / Math.max(0.1, spec.does - act.t)));
        fly.haste = 3;
      }
      fly.lean = act.lean;
      break;
    default:
  }
}

/** What its warning ending settles. */
function letGo(ship, act, q, turn, helm) {
  const spec = RAY[act.what];
  if (act.what === 'wrap') act.place = helm.curveAhead(q.position, q.velocity, turn, spec.does, new Vector3());
  if (act.what === 'breach') {
    act.place = helm.curveAhead(q.position, q.velocity, turn, spec.rises, new Vector3());
    act.way = _way.copy(act.place).sub(ship.flight.position).normalize().clone();
    // Its wings along the way they fly, so that a step aside is out of it.
    act.bar = _right.copy(q.velocity).addScaledVector(act.way, -q.velocity.dot(act.way)).lengthSq() > 25 ? _right.normalize().clone() : rightOf(ship.flight.quaternion, new Vector3()).addScaledVector(act.way, -rightOf(ship.flight.quaternion, _to).dot(act.way)).normalize();
    act.lean = act.bar.clone().cross(act.way).normalize();
    if (act.lean.dot(_up.set(0, 1, 0).applyQuaternion(ship.flight.quaternion)) < 0) act.lean.negate(); // whichever way it has less far to roll
  }
  if (act.what === 'noose') {
    const off = _to.copy(ship.flight.position).sub(act.ghost.position);
    ship.ai.noose = { at: act.ghost.position.clone(), velocity: act.ghost.velocity.clone(), from: Math.atan2(off.x, off.z), side: -ship.ai.fly.side, swept: 0, radius: spec.radius, shut: null, dies: null, struck: new Set(), was: new Map(), who: act.who };
  }
  shift(act, 'do');
}

/** Whether its horns, shut on nobody, open again and come on: with a snap of this attack's left. */
const bites = ({ ai }, act) => act.missed + 1 < act.snaps && act.struck.size === 0 && !ai.caught && act.who.alive;
/** …they do: the whole of its sign from the beginning, its aim taken afresh in it. */
function biteAgain(ship, sim, act) {
  const spec = RAY.horns;
  shift(act, 'tell');
  Object.assign(act, { missed: act.missed + 1, shut: false, ghost: null });
  ship.ai.did.push({ what: 'again', who: act.who });
  pointsAt(sim, ship, 'horns', act.who, sim.time + spec.tell + spec.does);
}

/** One of its short ones begun on its way to a great one, which it goes on with after: whether it was. */
function fill(ship, sim, stage, q) {
  const { ai } = ship;
  let what = null; // the one longest not used
  for (const w of FILLS) if (free(ship, w, stage) && soon(ship, w, q) === 0 && (what === null || (ai.used[w] ?? -9) < (ai.used[what] ?? -9))) what = w;
  if (!what) return false;
  putOff(ship);
  begin(ship, what, ai.act.who, stage);
  return true;
}
/** What it was getting into place for it goes on with after the one that comes now. */
function putOff(ship) {
  ship.ai.next = ship.ai.act.what;
  spend(ship, ship.ai.act.what);
}

/** An attack under way, a step on; its end settled too. */
function goOn(ship, sim, act, dt, stage, helm) {
  const { ai } = ship, spec = RAY[act.what], q = act.who.flight, turn = act.who === sim.player ? ai.turn : sim.zero;
  act.t += dt;
  if (!whole(ship, act.what)) { // what does it was shot off it
    if (act.what === 'noose') ai.noose = null;
    showsTill(ship, act.what, sim.time);
    finish(ship, sim, stage, { used: act.mode !== 'set' });
    return;
  }
  aimOn(act, sim, turn, dt);
  if (act.mode === 'set') {
    const placed = getThere(ship, act, q, dt), there = placed && (CLOSE.has(act.what) || inView(ship.flight.position, q, spec.looks) || (act.waits = (act.waits ?? 0) + dt) > (act.what === 'drill' ? 2 * WAITS : WAITS));
    if (there && !(ai.quit && ship.flight.velocity.distanceTo(q.velocity) > QUIT_FLIES.under) && !(ai.over && lasts(ai.over) - ai.over.t > LAPS[stage - 1])) warn(ship, sim, act);
    else if (!placed && !UNBROKEN.has(act.what) && !act.again && act.t > FILL_AFTER && fill(ship, sim, stage, q)) return;
    else if (act.t > PATIENCE || !act.who.alive) {
      finish(ship, sim, stage, { rest: 0.3, used: false });
    }
    return;
  }
  if (act.mode === 'tell') {
    if (!act.ghost && act.t >= spec.fix) act.ghost = takeAim(act, sim, turn);
    if (act.what === 'lance') act.place = act.t < spec.fix || !act.place ? helm.curveAhead(q.position, q.velocity, turn, spec.tell - Math.min(act.t, spec.fix), act.place ?? new Vector3()) : act.place;
    if (act.what === 'noose' && !act.ghost) {
      act.ghost = ghostOf(q, sim.zero);
      act.ghost.velocity.y = 0; // on along with them, but never up or down: that is the way out of it
    }
    if (act.t >= spec.tell) letGo(ship, act, q, turn, helm);
  }
  flyIt(ship, act, q, dt, turn, helm);
  if (act.mode !== 'do') return;
  if (act.what === 'noose') {
    const { noose } = ai;
    if (noose?.dies !== null) { // they are out of it: on to the next, at once
      circleOn(ai.fly);
      finish(ship, sim, stage, { rest: 0 });
      ai.rest = 0; // (nor for a wing it lost)
      return;
    }
    noose.swept += act.round;
    if (noose.swept < 2 * Math.PI - 0.12 && act.t < spec.does) return;
    noose.shut = 0;
    ai.did.push({ what: 'closed', who: act.who });
    circleOn(ai.fly); // out round them while it draws tight: over them is the way out of it
    finish(ship, sim, stage);
    return;
  }
  const upon = act.what === 'drill' && q.position.distanceTo(ship.flight.position) < spec.passes; // so near, its two lanes leave no middle: on over them, and to the next
  if (act.what === 'horns' && act.t >= spec.does && bites(ship, act)) {
    biteAgain(ship, sim, act);
    return;
  }
  if (upon || act.t >= lasts(act) - (spec.trails ?? 0)) {
    if (spec.trails) { // its last shots go as it flies on for the next
      ai.over = act;
      showsTill(ship, act.what, sim.time + spec.trails);
    }
    if (act.what === 'horns') passOn(ai.fly, q.position.y > ship.flight.position.y);
    if (act.what === 'breach') passOn(ai.fly, true);
    if (act.what === 'drill') overThem(ai.fly);
    finish(ship, sim, stage);
  }
}

/** Its mind over a step: what it wants of its flight, its body and its lamps. `q`: whom its wheel goes round; `seen`: whether you are to be seen. */
export function think(ship, sim, dt, q, stage, seen, helm) {
  const { ai } = ship;
  ai.draws ??= sim.bossDraws.fork(`ray ${ship.id}`);
  ai.clear = sim.plan?.fog ? MURK : 1;
  ai.hard = clamp01(((sim.curve ?? 1) - 4) / 8);
  ai.open = Math.max(0, ai.open - dt);
  if (stage > 1 && !ai.wrapped) ai.owes = ai.wrapped = true; // its great move opens its second stage
  // (whoever it just breached through is under its tail, not after it, and looks elsewhere)
  const tail = whole(ship, 'lance') && (!ai.act || ai.act.mode === 'set') && !ai.last.includes('lance') && ai.last[0] !== 'breach' ? atItsTail(ship, sim, dt) : null;
  if (tail) {
    if (ai.act) putOff(ship);
    warn(ship, sim, begin(ship, 'lance', tail, stage));
  }
  if (ai.over) {
    ai.over.t += dt;
    aimOn(ai.over, sim, ai.over.who === sim.player ? ai.turn : sim.zero, dt);
    if (ai.over.t >= lasts(ai.over) || !whole(ship, ai.over.what)) ai.over = null;
  }
  ai.fly.face = null;
  if (ai.quit) { // its noose broken off: no rest
    if (ai.quit === RAY.noose.quits) {
      ai.rest = 0;
    }
    ai.quit = ai.act && ai.act.mode !== 'set' && ai.act.what !== 'noose' ? 0 : Math.max(0, ai.quit - dt); // (over as its next sign begins)
  }
  if (!ai.act) {
    wheel(ship, q, dt);
    ai.rest -= dt;
    if (ai.rest <= 0) {
      const what = choose(ship, stage, q);
      const chain = what === ai.next && ai.then !== null; // whoever the first of the two was for has the second
      const who = what && markFor(ship, sim, what, { seen, may: (f) => f.position.distanceTo(ship.flight.position) < REACH, ...((chain || YOURS.has(what)) && { share: chain && ai.then !== sim.player ? 1 : 0 }) });
      if (who) {
        begin(ship, what, who, stage);
        ai.act.again = what === ai.next; // what it put off once it does not put off again for a short one
        ai.act.chain = chain;
        [ai.next, ai.then] = [null, null];
      } else ai.rest = 0.5;
    }
  } else goOn(ship, sim, ai.act, dt, stage, helm);
  if (ai.quit && (ai.act?.mode ?? 'set') === 'set') Object.assign(ai.fly, { turn: QUIT_FLIES.turn, haste: QUIT_FLIES.haste });
  if (ai.over && (ai.act?.mode ?? 'set') === 'set' && ai.over.who.alive) ai.fly.face = ai.fly.toward.copy(ai.over.who.flight.position).sub(ship.flight.position).normalize(); // its last shots leave it with its face to them still
  if ((ai.act?.mode ?? 'set') === 'set') ai.fly.keen = PACES.keen[0] + (PACES.keen[1] - PACES.keen[0]) * ai.hard;
  else ai.fly.keen = 1;
  seek(ship, sim, dt, stage, seen);
  snipe(ship, sim, dt, seen);
  if (ai.caught) ai.fly.pace = PACE.wheel; // (whom it holds goes as fast as it does: over them would be ever faster)
  pose(ship);
  light(ship);
}

/** What its body does for what it is on. */
function pose(ship) {
  const { ai } = ship, { want, fly } = ai, act = ai.act && ai.act.mode !== 'set' ? ai.act : ai.over, doing = act?.mode === 'do', passing = fly.lean !== null;
  Object.assign(want, { open: passing ? 0.35 : 0.08, bend: 0, flap: passing ? 0.08 : fly.leg === 'turn' ? 0.42 : 0.32, lift: 0, liftR: 0, liftL: 0, sweep: 0, fold: 0, cup: 0, spread: 0, cock: 0 });
  ai.sway = null;
  ai.quick = 1;
  if (!act) return;
  const { t } = act;
  switch (act.what) {
    case 'ripple':
      want.flap = 0.12;
      want[act.side > 0 ? 'liftR' : 'liftL'] = !doing || t < 1 ? 0.35 : 0;
      if (act.twice && doing && t > 0.7) want[act.side > 0 ? 'liftL' : 'liftR'] = 0.35;
      break;
    case 'drill': Object.assign(want, { flap: 0, fold: 0.15, open: 0 }); break;
    case 'horns':
      Object.assign(want, act.t > 0 && doing ? { open: t < RAY.horns.burns ? 0.45 : 0.3, bend: 1, flap: 0.05 } : { open: 0.7, bend: -0.3, flap: 0.05 });
      if (doing) ai.quick = 3;
      if (ai.caught) Object.assign(want, { open: 0.45, bend: 1 });
      break;
    case 'lance': want.spread = 1; ai.sway = 0; break;
    case 'whip':
      Object.assign(want, { cock: !doing || t < RAY.whip.does - 0.1 ? 1 : 0, spread: 1, lift: 0.3, flap: 0.08, open: 0 });
      ai.sway = doing ? 0.75 * whipSwing(t) : 0;
      break;
    case 'cross': Object.assign(want, { sweep: 1, flap: 0.06 }); break;
    case 'breach': Object.assign(want, doing && t > RAY.breach.rises - 0.15 ? { open: 0.3, bend: 1, flap: 0.05, lift: -0.6 } : { open: 1, bend: -0.3, flap: 0.05, lift: -0.4 }); break;
    case 'noose': want.flap = 0.2; ai.sway = 0.4 * fly.side; break;
    case 'shears': {
      const u = doing ? clamp01(t / RAY.shears.shuts) : 0;
      const wide = ai.lost.hornR === ai.lost.hornL ? 0.75 : 0.45; // (one alone it holds nearer in, where they look)
      Object.assign(want, { open: wide * (1 - 0.88 * u), bend: -0.3 + 0.4 * u, flap: 0.08 });
      break;
    }
    case 'wrap':
      if (act.shut || (doing && t > RAY.wrap.does - 0.25)) {
        Object.assign(want, t < RAY.wrap.does + 1.2 ? { open: 0.3, bend: 1, cup: 1, flap: 0 } : { cup: 0, open: 0.2 });
        ai.quick = t < RAY.wrap.does + 1.2 ? 2.5 : 1;
      } else Object.assign(want, { open: 1, bend: -0.3, lift: 0.7, flap: 0, spread: 1 });
      break;
    default:
  }
}

/** The wing whose tip draws its noose: the one nearer whom it goes round, or the one it has left. */
export const burner = ({ ai: { fly, lost } }) => ((fly.side > 0 ? !lost.wingR : lost.wingL) ? 1 : -1);

/** Its lamps: each attack's own, as its warning goes on, so that you read what is coming off its body. */
function light(ship) {
  const { lit, act, over, open, caught } = ship.ai;
  lit.ports.fill(0);
  Object.assign(lit, { edgeR: 0, edgeL: 0, burnR: 0, burnL: 0, eye: 0, joints: open > 0 ? Math.min(1, open * 2) : 0 });
  if (caught) lit.edgeR = lit.edgeL = 1;
  if (over) lamps(ship, over);
  if (act && act.mode !== 'set') lamps(ship, act);
}
/** …`act`'s own. */
function lamps(ship, act) {
  const { lit, caught } = ship.ai, spec = RAY[act.what], doing = act.mode === 'do', { t } = act, k = doing ? 1 : ease(t, 0, 0.7 * spec.tell);
  /** Gun `i` of side `s`'s, lit `by`. */
  const port = (s, i, by) => { const at = i + (s > 0 ? 0 : 7); if (i < gunsOf(ship, s)) lit.ports[at] = Math.max(lit.ports[at], Math.min(1, by)); };
  switch (act.what) {
    case 'ripple':
      for (let v = 0; v < (act.twice ? 2 : 1); v++) {
        const s = v ? -act.side : act.side, whole = gunsOf(ship, s) === 7, at = (doing ? spec.tell : 0) + t - v * spec.second;
        for (let i = 0; i < 7; i++) if (!(whole && i === act.dark[v])) port(s, i, ease(at, i * spec.step, i * spec.step + 0.2) * (1 - ease(at, spec.tell + i * spec.step + 0.6, spec.tell + i * spec.step + 0.8)));
      }
      break;
    case 'drill': for (const s of [1, -1]) for (let i = gunsOf(ship, s) - (gunsOf(ship, s) < 7 ? 1 : spec.guns); i < 7; i++) port(s, i, k); break;
    case 'cross': { // dying after each wall, and up again as it is aimed for the next
      const since = t % spec.apart, more = t < spec.apart * (spec.walls - 1);
      const by = doing ? 0.3 + 0.7 * Math.max(0, 1 - since / 0.4, more ? (since - spec.again[0]) / (spec.apart - spec.again[0]) : 0) : k;
      for (const s of [1, -1]) for (let i = 0; i < 7; i++) port(s, i, by);
      break;
    }
    case 'horns': case 'shears': case 'breach': lit.edgeR = lit.edgeL = doing && act.what === 'horns' && t > spec.burns && !caught ? Math.max(0, 1 - 10 * (t - spec.burns)) : k; break;
    case 'lance': case 'whip': lit.eye = k; break;
    case 'noose': lit[burner(ship) > 0 ? 'burnR' : 'burnL'] = k; break;
    case 'wrap':
      if (act.shut) break;
      lit.edgeR = lit.edgeL = k;
      for (const s of [1, -1]) for (let i = 0; i < 7; i++) port(s, i, 0.8 * k);
      break;
    default:
  }
}
