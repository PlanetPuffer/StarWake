// What throws a shadow on a planet's ground (groundshade.js) and is no part of the land: your ship, the ground targets, a
// convoy's vehicles and a great walker. What stands still is drawn into the land's own picture till it falls; what moves is laid as thick lines.
import { Vector3 } from 'three';
import { forwardOf } from '../sim/flight.js';
import { FORT } from '../gen/fortplan.js';
import { LINE, LINES } from './groundshade.js';

const STIRS = 0.5;  // a target that has moved this far since it was drawn into the land's picture is one that drives…
const RESTS = 90;   // …and one that has stood still for this many frames is drawn into it again
const DARK = 0.92, PALE = Object.freeze({ ice: 0.4 }); // how dark a line is; and a convoy's on a ground whose paint stands out from it by little: a full one would hide it
const LONG = 0.62, WIDE = 0.42; // a vehicle's half length and half width as a shadow, by its radius
const LIMB = 6, BODY = 0.72;    // a walker's leg's half width, and its body's by its girth
const TOGETHER = 220, SEEN = 1500; // the lines share one picture: a vehicle farther than this from the walker, or from the vehicle nearest you, has none; nor has a walker this far off

const _f = new Vector3();

/**
 * The line a walker `plan`ned so has for its body, in the body's own frame: along `axis` (0 its x, 1 up) from where to what, and its half width. A tower from the foot of its drums
 * up to its `crest`; a bridge from one end to the other, as far as its `long`; null: neither, and it is a long low body between its hips.
 */
function lineOf({ body = [], crest, long }) {
  if (crest) {
    const drums = body.filter((s) => s.type === 'cylinder'), wide = drums.reduce((sum, d) => sum + d.radius, 0) / drums.length;
    return { axis: 1, from: Math.min(...drums.map((d) => d.center[1] - d.half)) + wide, to: crest - wide, wide };
  }
  if (!long) return null;
  const wide = body.reduce((sum, b) => sum + b.half[2], 0) / body.length;
  return { axis: 0, from: wide - long, to: long - wide, wide };
}
const bodies = new WeakMap(); // by plan

/**
 * The shadow lines of the great walker `it` (sim/walkerfight.js) written into `out`, as groundshade.js's `lines` reads them: its tower or its bridge as it
 * leans, or its long body between its hips; and each leg's thigh and shin. How many.
 */
export function walkerLines({ gait: { legs, pos, m }, plan }, out) {
  const n = legs.length;
  if (!bodies.has(plan)) bodies.set(plan, lineOf(plan));
  const line = bodies.get(plan);
  let at = 0;
  for (let k = 0; k < 3; k++) {
    out[k] = line ? pos[k] + m[3 * k + line.axis] * line.from : (legs[0].hip[k] + legs[1].hip[k]) / 2;
    out[3 + k] = line ? pos[k] + m[3 * k + line.axis] * line.to : (legs[n - 2].hip[k] + legs[n - 1].hip[k]) / 2;
  }
  out[6] = line ? line.wide : plan.girth * BODY;
  out[7] = DARK;
  for (const { hip, knee, foot } of legs) {
    at += LINE;
    for (let k = 0; k < 3; k++) { out[at + k] = hip[k]; out[at + 3 + k] = out[at + LINE + k] = knee[k]; out[at + LINE + 3 + k] = foot[k]; }
    out[at + 6] = out[at + LINE + 6] = LIMB;
    out[at + 7] = out[at + LINE + 7] = DARK;
    at += LINE;
  }
  return 1 + 2 * n;
}

/** …and of the diving warship `it` (sim/diverfight.js), up: its long hull, and its tower. */
export function diverLines({ body: { flight: { position: p } }, place }, out) {
  const [s, c] = [Math.sin(place.yaw), Math.cos(place.yaw)];
  DIVER_CASTS.forEach(([z0, y0, z1, y1, wide], i) => {
    const at = i * LINE;
    out[at] = p.x + s * z0; out[at + 1] = p.y + y0; out[at + 2] = p.z + c * z0;
    out[at + 3] = p.x + s * z1; out[at + 4] = p.y + y1; out[at + 5] = p.z + c * z1;
    out[at + 6] = wide; out[at + 7] = DARK;
  });
  return DIVER_CASTS.length;
}
const DIVER_CASTS = [[-104, 4, 104, 4, 11], [-14, 12, -10, 36, 6]]; // along it and up from its waterline, to the same, and half how wide

/** …and of the sky fortress `it` (sim/fort.js): its hull, and each of its fans as it hangs. */
export function fortLines({ body: { flight: { position: p, quaternion } }, fans }, out) {
  let count = 0;
  const line = (a, b, wide) => { for (const v of [a, b]) { _f.fromArray(v).applyQuaternion(quaternion).add(p).toArray(out, count * LINE + (v === a ? 0 : 3)); } out[count * LINE + 6] = wide; out[count++ * LINE + 7] = DARK; };
  line([0, 0, -118], [0, 0, 102], 30);
  FORT.fans.forEach(({ at: [x, y, z], r, side }, i) => { if (fans[i].alive) line([x - side, y, z], [x + side, y, z], r + 13); });
  return count;
}

/** Whether `e` stands over the ground now: a pop-up gun is under it but to fire. */
const stands = (e) => e.role !== 'popup' || e.ai.up > 0.5;

/**
 * The casters of `sim` on `shade`, `meshOf(ship)` its mesh as drawn, `standing` the meshes of what is built there, whose
 * shape is another once some of it falls: `sync(quality)` each frame, once the ships are placed, and `lay(quality)` once
 * the shade has been updated: what moves can be laid only on what is there.
 */
export function createShadowCasters(sim, shade, meshOf, standing = [], drawn = (e) => e.alive) {
  const known = new Map(); // by ship, where it last stood, for how many frames, and what takes it out of the land's picture (null: it is not in it)
  const built = standing.map((mesh) => ({ mesh, shape: null, lift: null }));
  const lines = new Float32Array(LINES * LINE), moving = [], pale = PALE[sim.terrain?.plan.biome] ?? DARK;
  const inConvoy = (e) => sim.convoy?.ships.includes(e) || e === sim.convoy?.gun;
  const off = (p, x, z) => Math.hypot(p.x - x, p.z - z);
  /** The thick line of vehicle `e` as the `k`th. */
  function vehicle(e, k) {
    const { flight: { position: p, quaternion: q }, plan: { radius } } = e;
    const at = k * LINE, long = radius * LONG;
    forwardOf(q, _f);
    lines[at] = p.x - _f.x * long; lines[at + 1] = p.y - _f.y * long; lines[at + 2] = p.z - _f.z * long;
    lines[at + 3] = p.x + _f.x * long; lines[at + 4] = p.y + _f.y * long; lines[at + 5] = p.z + _f.z * long;
    lines[at + 6] = radius * WIDE;
    lines[at + 7] = inConvoy(e) ? pale : DARK;
  }
  /** Where `e` stands followed: in the land's picture while it is still, among the `moving` while it is not. */
  function follow(e) {
    const p = e.flight.position;
    let k = known.get(e);
    if (!k) known.set(e, k = { x: p.x, z: p.z, still: RESTS, lift: null });
    if (off(p, k.x, k.z) > (k.lift ? STIRS : 0.01)) { k.x = p.x; k.z = p.z; k.still = 0; } else k.still++;
    const settled = k.still >= RESTS && !(pale < DARK && inConvoy(e)), up = stands(e);
    if (k.lift && (k.still === 0 || !up)) { k.lift(); k.lift = null; }
    if (!k.lift && settled && up) { const mesh = meshOf(e); if (mesh) k.lift = shade.cast(mesh); }
    if (!k.lift && !settled) moving.push(e);
  }
  let count = 0;
  return {
    sync(quality) {
      if (quality === 'low') return;
      const { walker, diver, fort } = sim, you = sim.player.flight.position;
      for (const b of built) if (b.mesh.geometry !== b.shape) { b.lift?.(); b.shape = b.mesh.geometry; b.lift = shade.cast(b.mesh); }
      for (const [e, { lift }] of known) if (!drawn(e) || e.hidden) { lift?.(); known.delete(e); }
      moving.length = 0;
      for (const e of sim.enemies) if (e.grounded && e.alive && !e.hidden && !walker?.has(e)) follow(e);
      count = 0;
      let mid = null;
      if (walker && off(you, walker.gait.pos[0], walker.gait.pos[2]) < SEEN) { count = walkerLines(walker, lines); mid = { x: lines[0], z: lines[2] }; }
      else if (diver && !diver.under && diver.mode !== 'dead' && off(you, diver.body.flight.position.x, diver.body.flight.position.z) < SEEN) { count = diverLines(diver, lines); mid = diver.body.flight.position; }
      else if (fort && fort.mode !== 'dead' && off(you, fort.body.flight.position.x, fort.body.flight.position.z) < SEEN) { count = fortLines(fort, lines); mid = fort.body.flight.position; }
      else for (const { flight: { position: p } } of moving) if (!mid || off(p, you.x, you.z) < off(mid, you.x, you.z)) mid = p;
      for (const e of moving) if (count < LINES && off(e.flight.position, mid.x, mid.z) < TOGETHER) vehicle(e, count++);
    },
    lay(quality) {
      if (quality === 'low') return;
      shade.lines(lines, count);
      const mesh = meshOf(sim.player), { position, quaternion } = mesh ?? sim.player.flight;
      shade.ship(mesh, position, quaternion, sim.player.alive && mesh?.visible !== false);
    },
  };
}
