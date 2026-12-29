// A great walker on a planet (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): never an objective. It walks
// its beat (gen/walkerpath.js), its feet on the real ground (gen/walkergait.js), about its own war. What can be shot of it, its
// knees, its core and on some its guns, are ships of the sim's (roles `walkerknee`, `walkercore`, `walkergun`), stood here each step; its legs, body and
// gun are one hull ships are pushed out of and shots stop on.
//
// Shot at, or come too close to, it turns on you (sim/walkerattacks.js); three knees gone, it is down on them and its core open;
// the core gone, it falls and lies there. The world makes it, steps it and pays for it; what it needs of the world is handed in.
import { Quaternion, Vector3 } from 'three';
import { alongBeat } from '../gen/walkerpath.js';
import { breakKnee, createGait, fell, lies, mouthOf, onBody, placeGait, stepGait } from '../gen/walkergait.js';
import { KNEES_TO_OPEN, WALKERS, legsBeside, planWalker } from '../gen/walkerplan.js';
import { objectivePay } from './bosspay.js';
import { hullOf, refitHull } from './boss.js';
import { createAttacks } from './walkerattacks.js';

const DEG = Math.PI / 180;
/** How it goes about its beat: `speed` along it, `turn` at the most (radians a second), the place it makes for this far `ahead`; it stops to turn more than `off`. */
export const WALK = Object.freeze({ speed: 9, turn: 20 * DEG, ahead: 45, off: 0.5 });
/** It leaves you alone until you hit it or come within `near` of its middle; with you `far` off and not hitting it for `forgets` seconds it goes back to its work. */
export const WAKES = Object.freeze({ near: 250, far: 900, forgets: 10 });
/** At its work it fires over the horizon this often (seconds), its barrel raised so high (radians) for `lays` first, never with you within `aside` of the way it looks. */
export const HORIZON = Object.freeze({ every: Object.freeze([17, 24]), lays: 3, high: 0.42, aside: 60 * DEG });
/** What it pays, of what a boss of its sector's band does (see bosspay.js), and the share of that its first KNEES_TO_OPEN knees come to between them. */
const PAY = 0.5, KNEES = 0.4;
/** A gun shot out goes up with its store: each knee beside it loses this share of a whole one, so two guns side by side bring down the leg between them. */
export const STORE = 0.5;
/** Its whole pay in sector `s`, in credits. */
export const walkerPay = (s) => Math.round(objectivePay(s) * PAY);
/** A gantry hits as hard from sector 5 as at 11: more of what it does can be got out of than of the others', so who never dodges was let off lightly at 5. */
const HITS_FROM = { gantry: 11 };
/** What walker `id`'s attacks hit for in sector `s`, times ATTACKS' own damage: a little more each sector, less than a boss's, for its hull grows too. */
export const walkerHits = (s, id) => 1.04 + 0.02 * (Math.max(HITS_FROM[id] ?? 5, Math.min(s, 25)) - 5);
const TOLD = 5; // seconds after you arrive that you are told of it
const CLEAR = 13;    // its barrel is held this far over the ground under it
const FEEL = [60, 90, 120, 146, 171]; // felt this far along it
const RAISE = 0.5, AHEAD = 0.5; // it is raised this fast (radians a second), for the ground it will be over this soon
const NEAR_IT = 4;    // it has come to where its army has it
const EVERY = 6;                       // …felt one step in so many

const Z = new Vector3(0, 0, 1), _way = new Vector3(), _turn = new Quaternion(), _half = new Quaternion(), _v = [0, 0, 0], _dir = [0, 0, 0], _at = { x: 0, z: 0 };
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Solid `s` of a hull laid from `a` to `b` ([x, y, z] in the world), the hull's middle at `at`: a leg's bone. */
function layBone(s, a, b, at) {
  _way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const long = _way.length();
  s.center.set((a[0] + b[0]) / 2 - at[0], (a[1] + b[1]) / 2 - at[1], (a[2] + b[2]) / 2 - at[2]);
  s.turn.setFromUnitVectors(Z, _way.divideScalar(long));
  s.inv.copy(s.turn).invert();
  s.half = long / 2;
  s.extent = Math.sqrt(s.outer * s.outer + s.half * s.half);
}

/**
 * The walker of `beat` (gen/walkerpath.js planBeat) on `side`. `world`: `{ sim, emit, terrain, part(role, radius), id }`: `part` makes a
 * part's ship, `id` is its hull's, the thing in `sim.solidHulls` (`body`), `rng` its own; the rest are its attacks' and its pay's: see walkerattacks.js,
 * `say()` that it is there, `strain(part, amount, by)` it from within, so much whatever `by`'s fire does, `pay(points, ship, by)` and `patch(at)`. `gait` stands it (render/walker.js draws it so), `aim` its guns, by their place in
 * the plan's: { yaw, pitch }; `knees`, by leg, `guns`, by their place in the plan's (null for one that cannot be shot out), and `core` its parts, `army` what it was handed. `mode`: at `work`, in a `fight`, or `dead`; `open` its core.
 * `army` (warwalker.js), for one that marches with an army: its work in place of the beat and the horizon, `{ wakes(amount), to(), step(w, dt), laying }`: whether so much more of your fire turns it on you, how far along its way it is to be, and what it does there, true while it stands still for it.
 */
export function createWalker(world, beat, side, army = null) {
  const { sim, terrain } = world, plan = WALKERS[beat.id], facts = planWalker(beat.id), ground = terrain.surfaceAt;
  const { places } = beat, gait = placeGait(createGait(plan), ground, places[0].x, places[0].z, places[0].yaw);
  const legs = gait.legs, unit = [0, 0, 0], bone = (radius) => ({ type: 'cylinder', center: unit, radius, half: 1, turn: new Quaternion() });
  const hull = hullOf({
    solids: [
      ...facts.solids.map((s) => ({ ...s, turn: s.turn ?? new Quaternion() })),
      ...legs.flatMap(() => [bone(facts.legs.thigh), bone(facts.legs.shin)]),
      ...(facts.barrel ? [{ ...bone(facts.barrel.radius), half: (facts.barrel.from - facts.barrel.to) / 2 }] : []),
    ],
  });
  const rests = facts.solids.map((s) => ({ at: s.center, turn: s.turn ? s.turn.clone() : new Quaternion() })), firstLeg = rests.length, barrel = facts.barrel ? hull.solids.at(-1) : null;
  const mid = new Vector3();
  const body = { id: world.id, role: 'walker', side, alive: true, friendly: false, arrival: 0, radius: facts.radius, plan: { radius: facts.radius }, hull, dmg: null, mount: null, flight: { position: mid, velocity: new Vector3(), quaternion: new Quaternion() } };
  const w = {
    id: beat.id, side, plan, beat, gait, body, along: 0, way: 1,
    aim: plan.guns.map((g) => ({ yaw: g.rest, pitch: 0, run: 0 })),
    knees: facts.targets.filter((t) => t.leg !== null).map((t) => world.part(t.role, t.radius)),
    guns: plan.guns.map((_, i) => { const t = facts.targets.find((o) => o.gun === i); return t ? world.part(t.role, t.radius) : null; }),
    core: null, attacks: null, army, step, has, takes, retires, down, left,
    mode: 'work', get open() { return gait.broken >= KNEES_TO_OPEN; },
    hits: walkerHits(sim.curve ?? 1, beat.id), // what its attacks' damage goes by
    opensAt: 0, // how much is `left` as its core opens
    settled: false, // it lies where it fell
    kicked: -Infinity, // when the gun it fires over the horizon last fired…
    over: -Infinity,   // …and when it did so over it
  };
  const coreAt = facts.targets.find((t) => t.name === 'core'), gunsAt = facts.targets.filter((t) => t.gun !== null), long = plan.guns.findIndex((g) => g.name === plan.far);
  w.core = world.part(coreAt.role, coreAt.radius);
  w.attacks = createAttacks(w, { ...world, now: () => sim.time });
  let least = 0, felt = 0; // how high its barrel must be held
  let away = 0, paid = 0, told = false, sided = false, next = world.rng.range(...HORIZON.every);
  body.struck = (shot) => { if (shot.owner === 'player') hit(shot.damage); }; // its hull hit
  const each = w.knees[0].dmg.hullMax;
  w.opensAt = w.core.dmg.hullMax / (w.core.dmg.hullMax + KNEES_TO_OPEN * each);
  stand();

  /** Its solids and its parts where its gait has it. */
  function stand() {
    const { m, pos } = gait;
    mid.set(pos[0], pos[1], pos[2]);
    // The body's turn, as its Euler angles have it (yaw, then pitch, then roll).
    _turn.setFromAxisAngle(Y, gait.yaw).multiply(_half.setFromAxisAngle(X, gait.pitch)).multiply(_half.setFromAxisAngle(Z, gait.roll));
    for (let i = 0; i < firstLeg; i++) {
      const s = hull.solids[i], { at, turn } = rests[i];
      s.center.set(m[0] * at[0] + m[1] * at[1] + m[2] * at[2], m[3] * at[0] + m[4] * at[1] + m[5] * at[2], m[6] * at[0] + m[7] * at[1] + m[8] * at[2]);
      s.turn.copy(_turn).multiply(turn);
      s.inv.copy(s.turn).invert();
    }
    for (let i = 0; i < legs.length; i++) {
      const { hip, knee, ankle } = legs[i];
      layBone(hull.solids[firstLeg + i * 2], hip, knee, pos);
      layBone(hull.solids[firstLeg + i * 2 + 1], knee, ankle, pos);
      w.knees[i].flight.position.set(knee[0], knee[1], knee[2]);
    }
    if (barrel) layBarrel();
    for (const { gun, at } of gunsAt) {
      const { rail } = plan.guns[gun];
      onBody(gait, rail ? [at[0] + w.aim[gun].run * rail, at[1], at[2]] : at, _v);
      w.guns[gun].flight.position.set(_v[0], _v[1], _v[2]);
    }
    refitHull(hull);
    onBody(gait, plan.core.at, _v);
    w.core.flight.position.set(_v[0], _v[1], _v[2]);
    w.core.up.set(m[1], m[4], m[7]);
  }

  /** The great barrel, along its gun from its pivot. */
  function layBarrel() {
    const { yaw, pitch } = w.aim[0], { from, to } = facts.barrel, [x, y, z] = plan.guns[0].at, half = (from + to) / 2, up = -half * Math.sin(pitch), back = half * Math.cos(pitch), { m } = gait;
    const u = x + Math.sin(yaw) * back, v = y + up, k = z + Math.cos(yaw) * back;
    barrel.center.set(m[0] * u + m[1] * v + m[2] * k, m[3] * u + m[4] * v + m[5] * k, m[6] * u + m[7] * v + m[8] * k);
    barrel.turn.copy(_turn).multiply(_half.setFromAxisAngle(Y, yaw)).multiply(_half.setFromAxisAngle(X, pitch));
    barrel.inv.copy(barrel.turn).invert();
  }

  /** How high its great gun must be held, at least, for its barrel to clear the ground under it, turned `more` than it is. */
  function clearing(more) {
    const gun = plan.guns[0], heading = gait.yaw + w.aim[0].yaw + more, sx = Math.sin(heading), cz = Math.cos(heading);
    onBody(gait, gun.at, _v);
    let least = -gun.dip;
    for (const d of FEEL) least = Math.max(least, Math.atan((ground(_v[0] - sx * d, _v[2] - cz * d) + CLEAR - _v[1]) / d) - gait.pitch);
    return Math.min(gun.lift, least);
  }

  /** It walks its beat to and fro. */
  function walk(dt) {
    if (w.along >= beat.length) w.way = -1;
    else if (w.along <= 0) w.way = 1;
    goes(dt);
  }
  /** It marches to where its army has it, and stands there. */
  function march(dt) {
    const far = army.to() - w.along;
    if (Math.abs(far) < NEAR_IT) return stepGait(gait, dt, ground);
    w.way = Math.sign(far);
    goes(dt);
  }
  /** On along its beat, the way it is going. */
  function goes(dt) {
    // Past the end of it, on along its last stretch, so it comes to the end itself.
    const to = clamp(w.along + w.way * WALK.ahead, 0, beat.length), over = w.along + w.way * WALK.ahead - to;
    alongBeat(beat, to, _at);
    const end = places[w.way > 0 ? places.length - 1 : 0], x = _at.x - Math.sin(end.yaw) * over, z = _at.z - Math.cos(end.yaw) * over;
    const off = wrap(Math.atan2(-(x - gait.pos[0]), -(z - gait.pos[2])) - gait.yaw), speed = Math.abs(off) > WALK.off ? 0 : WALK.speed;
    stepGait(gait, dt, ground, speed, clamp(off * 1.5, -WALK.turn, WALK.turn));
    w.along += w.way * speed * dt;
  }

  /** Whether `ship` is one of its parts. */
  function has(ship) { return ship === w.core || w.knees.includes(ship) || w.guns.includes(ship); }

  /** You turn it on you, or hit it again. */
  function wake() {
    away = 0;
    if (w.mode !== 'work') return;
    w.mode = 'fight';
    w.attacks.begin();
    world.tell('woken', mid, null, { walker: beat.id });
  }
  /** Your fire, `amount` of it, meets it. */
  function hit(amount) { if (!army || w.mode !== 'work' || army.wakes(amount)) wake(); }
  /** It goes back to its work, hurt as it is. */
  function calm() {
    w.mode = 'work';
    w.attacks.end();
    next = HORIZON.every[0];
    world.tell('calm', mid, null);
  }

  /** What it marched for is over: it lets you go, and from now on it does nothing and nothing hurts it. */
  function retires() {
    if (w.mode === 'fight') calm();
    for (const part of [w.core, ...w.knees, ...w.guns]) if (part) part.beaten = true;
  }

  /** A hit of `amount` by `by` on part `ship`: whether it hurts it. Your fire turns it on you, and with an army hurts it before that; your wing's does nothing to it at its work, and nothing gets into its core shut away. */
  function takes(ship, by, amount) {
    if (w.core.beaten) return false;
    if (by === 'player') hit(amount);
    return (w.mode === 'fight' || army !== null && by === 'player') && !(ship === w.core && !w.open);
  }

  /** Its part `ship` is gone, by `by`: a gun, which pays nothing itself; a knee; or its core and so the whole of it. Pays its share: with the core, all not paid yet. */
  function down(ship, by) {
    const whole = 10 * walkerPay(sim.sector), knee = w.knees.indexOf(ship), at = ship.flight.position;
    if (w.guns.includes(ship)) {
      const gun = w.guns.indexOf(ship);
      const blind = !sided && w.attacks.blind();
      if (blind) sided = true;
      world.tell('gun', at, null, { gun: plan.guns[gun].name, blind });
      for (const leg of legsBeside(plan, gun, w.aim[gun].run)) if (w.knees[leg].alive) world.strain(w.knees[leg], each * STORE, by);
      return;
    }
    if (knee >= 0) {
      const was = w.open;
      breakKnee(gait, knee);
      const due = Math.round((whole * KNEES * Math.min(gait.broken, KNEES_TO_OPEN)) / KNEES_TO_OPEN);
      world.pay(due - paid, ship, by);
      paid = due;
      world.tell('knee', at, null, { knee });
      if (w.open && !was) world.tell('open', w.core.flight.position, null);
      return;
    }
    w.mode = 'dead';
    w.attacks.end();
    fell(gait);
    world.pay(whole - paid, ship, by);
    paid = whole;
    world.patch(at);
    for (const k of [...w.knees, ...w.guns]) if (k?.alive) world.drop(k);
    world.tell('felled', at, null);
  }

  /** How much of it is left to get through, 1 to 0: its core and the knees that must go first, those most hurt. */
  function left() {
    const whole = KNEES_TO_OPEN * each + w.core.dmg.hullMax, need = Math.max(0, KNEES_TO_OPEN - gait.broken);
    let sum = Math.max(0, w.core.dmg.hull);
    const hulls = w.knees.filter((k) => k.alive).map((k) => k.dmg.hull).sort((a, b) => a - b);
    for (let i = 0; i < need; i++) sum += hulls[i] ?? 0;
    return sum / whole;
  }

  /** At its work: its beat, and now and then a shot over the horizon, never your way. */
  function works(dt) {
    if (army) {
      if (!army.step(w, dt)) { if (gait.broken === 0) march(dt); else stepGait(gait, dt, ground); }
      return;
    }
    const p = sim.player;
    if (!told && sim.time > TOLD) {
      told = true;
      world.say();
    }
    if (world.seen() && p.flight.position.distanceTo(mid) < WAKES.near) return wake();
    if (gait.broken === 0) walk(dt);
    else stepGait(gait, dt, ground);
    next -= dt;
    if (long < 0 || w.guns[long]?.alive === false) return;
    const great = w.aim[long], gun = plan.guns[long];
    const lays = next < HORIZON.lays && aside(p);
    great.yaw += clamp(-great.yaw, -RAISE * dt, RAISE * dt);
    if (lays || !barrel) great.pitch += clamp((lays ? HORIZON.high : 0) - great.pitch, -RAISE * dt, RAISE * dt); // (a long barrel is lowered over the ground in step)
    if (next > 0) return;
    next = lays && great.pitch > HORIZON.high - 0.02 ? world.rng.range(...HORIZON.every) : HORIZON.lays;
    if (next <= HORIZON.lays) return;
    w.kicked = w.over = sim.time;
    mouthOf(gait, gun, great, 0, _v, _dir);
    world.tell('horizon', _way.set(_v[0], _v[1], _v[2]), null, { gun: plan.far, way: new Vector3(..._dir) });
  }
  const aside = ({ flight: { position: p } }) => Math.abs(wrap(Math.atan2(-(p.x - mid.x), -(p.z - mid.z)) - gait.yaw)) > HORIZON.aside;

  /** Turned on you: it stands, turns on the spot to whom it is at (on its knees it drags itself round), and attacks. */
  function fights(dt) {
    const p = sim.player;
    away = p.alive && p.flight.position.distanceTo(mid) < WAKES.far ? 0 : away + dt;
    if (away >= WAKES.forgets) return calm();
    const { attacks } = w, most = plan.turns[+w.open] * DEG * attacks.haste();
    stepGait(gait, dt, ground, 0, attacks.still() ? 0 : clamp(1.5 * attacks.off(), -most, most));
    attacks.step(dt, Math.min(gait.broken, KNEES_TO_OPEN));
  }

  /** A step of `dt`: before the shots move, so they meet it where it is now. */
  function step(dt) {
    if (w.settled) return;
    const was = gait.yaw;
    if (w.mode === 'dead') {
      stepGait(gait, dt, ground);
      w.settled = lies(gait) && gait.legs.every((l) => l.fold >= 1);
    } else if (w.mode === 'fight') fights(dt);
    else works(dt);
    if (barrel && w.mode !== 'dead') {
      if (felt++ % EVERY === 0) least = Math.max(clearing(0), clearing(((gait.yaw - was) / dt) * AHEAD)); // where it is, and where it turns to
      const [great] = w.aim, idle = w.mode === 'work' && !(army ? army.laying : next < HORIZON.lays);
      if (idle || great.pitch < least) great.pitch += clamp((idle ? Math.max(0, least) : least) - great.pitch, -RAISE * dt, RAISE * dt);
    }
    stand();
  }
  return w;
}
