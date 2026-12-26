// A great walker on a planet (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): never an objective. It walks
// its beat (gen/walkerpath.js), its feet on the real ground (gen/walkergait.js), about its own war. What can be shot of it, its
// knees and its core, are ships of the sim's (roles `walkerknee` and `walkercore`), stood here each step; its legs, body and
// gun are one hull ships are pushed out of and shots stop on.
//
// The world makes it, steps it and pays for it; what it needs of the world is handed in.
import { Quaternion, Vector3 } from 'three';
import { alongBeat } from '../gen/walkerpath.js';
import { createGait, onBody, placeGait, stepGait } from '../gen/walkergait.js';
import { WALKERS, planWalker } from '../gen/walkerplan.js';
import { hullOf, refitHull } from './boss.js';

const DEG = Math.PI / 180;
/** How it goes about its beat: `speed` along it, `turn` at the most (radians a second), the place it makes for this far `ahead`; it stops to turn more than `off`. */
export const WALK = Object.freeze({ speed: 9, turn: 20 * DEG, ahead: 45, off: 0.5 });
const CLEAR = 13;    // its barrel is held this far over the ground under it
const FEEL = [60, 90, 120, 146, 171]; // felt this far along it
const RAISE = 0.5, AHEAD = 0.5; // it is raised this fast (radians a second), for the ground it will be over this soon
const EVERY = 6;                       // …felt one step in so many

const Z = new Vector3(0, 0, 1), _way = new Vector3(), _turn = new Quaternion(), _half = new Quaternion(), _v = [0, 0, 0], _at = { x: 0, z: 0 };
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
 * part's ship, `id` is its hull's, the thing in `sim.solidHulls` (`body`). `gait` stands it (render/walker.js draws it so), `aim` its guns, by their place in
 * the plan's: { yaw, pitch }; `knees`, by leg, and `core` its parts.
 */
export function createWalker(world, beat, side) {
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
    knees: facts.targets.filter((t) => t.leg !== null).map((t) => world.part('walkerknee', t.radius)),
    core: null, step,
  };
  const coreAt = facts.targets.find((t) => t.leg === null);
  w.core = world.part('walkercore', coreAt.radius);
  let least = 0, felt = 0; // how high its barrel must be held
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
    // Past the end of it, on along its last stretch, so it comes to the end itself.
    const to = clamp(w.along + w.way * WALK.ahead, 0, beat.length), over = w.along + w.way * WALK.ahead - to;
    alongBeat(beat, to, _at);
    const end = places[w.way > 0 ? places.length - 1 : 0], x = _at.x - Math.sin(end.yaw) * over, z = _at.z - Math.cos(end.yaw) * over;
    const off = wrap(Math.atan2(-(x - gait.pos[0]), -(z - gait.pos[2])) - gait.yaw), speed = Math.abs(off) > WALK.off ? 0 : WALK.speed;
    stepGait(gait, dt, ground, speed, clamp(off * 1.5, -WALK.turn, WALK.turn));
    w.along += w.way * speed * dt;
  }

  /** A step of `dt`: before the shots move, so they meet it where it is now. */
  function step(dt) {
    const was = gait.yaw;
    walk(dt);
    if (barrel) {
      if (felt++ % EVERY === 0) least = Math.max(clearing(0), clearing(((gait.yaw - was) / dt) * AHEAD)); // where it is, and where it turns to
      w.aim[0].pitch += clamp(Math.max(0, least) - w.aim[0].pitch, -RAISE * dt, RAISE * dt);
    }
    stand();
  }
  return w;
}
