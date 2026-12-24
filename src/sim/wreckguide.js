// Scratch: how an enemy finds its way round and through a dead ship (see gen/deadshipplan.js): a graph of points in its
// ways and outside its openings, which can see which worked out once, the next one toward any other looked up. A pilot in it
// or on course for it flies from point to point until it sees its quarry, slowed to what the ways take.
import { Vector3 } from 'three';
import { shipHit, toLocal } from './boss.js';
import { hullAvoidance } from './capital.js';
import { forwardOf } from './flight.js';
import { avoidance, quarry, steerToward } from './ai.js';
const PAD = 7, EVERY = 0.25, NEAR = 60, SLOW = 45, AHEAD = 1.4;
const _at = new Vector3(), _end = new Vector3(), _dir = new Vector3();

export function buildGuide(cap) {
  const plan = cap.plan, pts = [];
  const add = (v) => pts.push(v.clone());
  plan.line.forEach(add);
  for (const r of plan.rooms) { // out through each opening: over the roofless, beside the sideless, all round the ribs
    const out = (x, y) => { const v = new Vector3(x, y, 0); if (r.turn) v.applyQuaternion(r.turn); add(v.add(r.center)); };
    for (const n of r.nodes.slice(1)) add(n);
    if (r.kind === 'roofless' || r.kind === 'heart') { out(r.kind === 'heart' ? 0 : -r.flip * 30, 62); out(r.kind === 'heart' ? 0 : -r.flip * 30, 130); }
    if (r.kind === 'sideless') { out(-r.flip * 60, 22); out(-r.flip * 160, 30); }
    if (r.kind === 'ribs') { out(0, 130); out(160, 0); out(-160, 0); }
  }
  for (const x of [-190, 190]) for (const y of [-150, 150]) for (const z of [-0.5, -0.17, 0.17, 0.5]) add(new Vector3(x, y, z * plan.length)); // round the outside
  const q = cap.flight.quaternion, o = cap.flight.position, world = pts.map((p) => p.clone().applyQuaternion(q).add(o)), n = pts.length;
  const D = Array.from({ length: n }, () => new Float32Array(n).fill(Infinity)), next = Array.from({ length: n }, () => new Int16Array(n).fill(-1));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && shipHit(cap, world[i], world[j], PAD, 1) === null) { D[i][j] = world[i].distanceTo(world[j]); next[i][j] = j; }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) { D[i][j] = D[i][k] + D[k][j]; next[i][j] = next[i][k]; }
  return { cap, world, D, next, half: plan.length / 2, seenBy: new WeakMap() };
}
const sees = (g, a, b, pad) => shipHit(g.cap, a, b, pad, 1) === null;
/** The points `p` sees, asked again only after it has moved or EVERY has gone by; the nearest few. */
function seen(g, key, p, time) {
  let s = g.seenBy.get(key);
  if (s && time - s.at < EVERY) return s.list;
  const near = g.world.map((w, i) => [w.distanceTo(p), i]).filter(([d]) => d < 260).sort((a, b) => a[0] - b[0]), list = [];
  for (const [, i] of near) { if (sees(g, p, g.world[i], 4)) list.push(i); if (list.length === 4) break; }
  s = { at: time, list };
  g.seenBy.set(key, s);
  return list;
}
export function guided(g, ship, sim, controls) {
  const f = ship.flight, local = toLocal(g.cap, f.position, _at);
  const near = Math.abs(local.x) < 105 + NEAR && Math.abs(local.y) < 75 + NEAR && Math.abs(local.z) < g.half + NEAR;
  if (!near && shipHit(g.cap, f.position, _end.copy(f.velocity).multiplyScalar(3).add(f.position), ship.radius + 6, 1) === null) return controls;
  const inside = Math.abs(local.x) < 115 && Math.abs(local.y) < 85 && Math.abs(local.z) < g.half + 10;
  const t = quarry(ship, sim), ai = ship.ai;
  if ((ai.guideAt ?? -1) <= sim.time) {
    ai.guideAt = sim.time + EVERY;
    // the way its nose or its course points is clear for the next moment: it is left to its own flying
    const free = shipHit(g.cap, f.position, _end.copy(f.velocity).multiplyScalar(AHEAD).add(f.position), ship.radius + 5, 1) === null;
    ai.toward = null;
    if (!(free && sees(g, f.position, t.position, ship.radius + 3))) {
      const from = seen(g, ship, f.position, sim.time), to = seen(g, t, t.position, sim.time);
      let best = Infinity;
      for (const a of from) for (const b of to) {
        const d = g.world[a].distanceTo(f.position) + (a === b ? 0 : g.D[a][b]) + g.world[b].distanceTo(t.position);
        if (d < best) { best = d; ai.toward = g.world[a].distanceTo(f.position) < 16 && a !== b ? g.world[g.next[a][b]] : g.world[a]; }
      }
    }
  }
  if (!ai.toward && !inside) return controls;
  const v = f.velocity.length(), out = { ...controls, boost: false };
  let cap = SLOW;
  if (ai.toward) { _dir.copy(ai.toward).sub(f.position).normalize();
    const off = forwardOf(f.quaternion, _end).angleTo(_dir);
    cap = off > 0.9 ? 14 : off > 0.45 ? 26 : SLOW; // it brakes into a turn
    if (inside) hullAvoidance(ship, g.cap, 0.8, 5, 1.1, _dir);
    else _dir.addScaledVector(avoidance(ship, sim, _end), 1.5); // rocks and all, on its way there
    Object.assign(out, steerToward(f, _dir.normalize())); if (!sees(g, f.position, t.position, 0)) out.fire = false; }
  if (inside || near) { if (v > cap) { out.throttle = -1; } else if (v < cap * 0.7) out.throttle = 0.6;
    if (v > cap * 1.4) out.brake = true; }
  return out;
}
