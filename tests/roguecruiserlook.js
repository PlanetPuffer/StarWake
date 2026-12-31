// The rogues' cruiser as it is drawn, for its tests (roguecruiser.test.js, roguecruiserview.test.js): its triangles however it stands, what room a
// line has by them, and one flown by the sim and drawn frame by frame.
import * as THREE from 'three';
import { GUNS, MUZZLE, PEAKS, UNIT, boreOf, muzzleAt, noseAt, peakAt } from '../src/gen/roguecruiserplan.js';
import { rogueCruiser } from '../src/gen/shipkit/roguecruiser.js';
import { SLOTS, createKit } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the hull's panel lines are drawn on a canvas
const { createCruisers } = await import('../src/render/cruiser.js');
const { createCruiserFight } = await import('../src/render/cruiserfight.js');

const V = (...p) => new THREE.Vector3(...p);
export const EYE = V(0, 0, 400);
/** Its hull as near by and as far off: the kit it is of, and what is drawn. */
export const [fine, far] = [true, false].map((f) => { const k = createKit({ fine: f }); rogueCruiser(k); return { k, geometry: k.finish({ shade: false }) }; });

/** Every triangle of her as it stands in `state`, less what is `gone` and the plates of her return: { part, slot, p: [a, b, c] }. */
export function stood(state, { gone = [], of = fine } = {}) {
  const { part, slot, round, position } = of.geometry.attributes, moves = createMoves(of.k.parts), out = [];
  moves.set({ ...restState(), lean: 0, parted: 0, guns: [], ...state });
  for (const name of [...gone, ...of.k.parts.map((p) => p.name).filter((n) => n.startsWith('rough'))]) moves.hide(name);
  for (let v = 0; v < part.count; v += 3) {
    if (round.getX(v) || moves.gone(part.getX(v), 0)) continue;
    out.push({ part: of.k.parts[part.getX(v)]?.name ?? 'hull', slot: SLOTS[slot.getX(v)], p: [0, 1, 2].map((i) => moves.carry(V().fromBufferAttribute(position, v + i), part.getX(v))) });
  }
  return out;
}
/** `tris` with the ball round each, as `room` wants them. */
export const balled = (tris) => tris.map((t) => ({ ...t, ball: new THREE.Box3().setFromPoints(t.p).getBoundingSphere(new THREE.Sphere()) }));
/** The least room between the line from `a` to `b` and the triangles of `tris` (their edges, and where it goes through one); `through`: told of each it goes through, and how far on. */
export function room(a, b, tris, through = null) {
  let least = Infinity;
  const ray = new THREE.Ray(a, b.clone().sub(a).normalize()), long = a.distanceTo(b), hit = V(), p = V(), q = V();
  for (const t of tris) {
    const { p: [u, v, w], ball } = t;
    ray.closestPointToPoint(ball.center, p);
    if (p.distanceTo(ball.center) - ball.radius > Math.min(least, 6)) continue;
    if (ray.intersectTriangle(u, v, w, false, hit) && hit.distanceTo(a) < long) {
      if (!through) return 0;
      least = 0;
      through(t, hit.distanceTo(a));
    }
    for (const [c, d] of [[u, v], [v, w], [w, u]]) if (ray.distanceSqToSegment(c, d, p, q) < least * least && p.distanceTo(a) < long) least = p.distanceTo(q);
  }
  return least;
}

/** It, called in to sector `sector` on a sim with `wing` of yours, and drawn: `frame(step, extra)` steps the sim, if it is to, and draws it. `hull(ship)`: how a ship of yours stands (else as it flies). `ahead`: made ready, and not come till `call()`. `dark`: it lies asleep there (`{ position, quaternion }`). */
export function called({ hull = null, sector = 11, seed = 5, wing = 0, ahead = false, dark = null } = {}) {
  const sim = wing ? squadronSim({ wing, seed }) : arena({}, {}, seed), root = new THREE.Group(), counts = {};
  sim.invincible = true;
  const effects = new Proxy({}, { get: (_, name) => () => { counts[name] = (counts[name] ?? 0) + 1; return 0; } });
  const cruisers = createCruisers(root, effects, V(0, 0, -5000)), fight = createCruiserFight(sim, root, effects, cruisers, (ship) => (hull ? hull(ship) : ship.flight));
  const call = () => sim.callRogueCruiser(sector, dark ? { dark } : {});
  if (ahead) for (const _ of fight.prepare('sheath'));
  let c = ahead ? null : call(), time = 0;
  const frame = (step = true, extra) => {
    fight.beforeStep();
    if (step) sim.step(DT, controls(sim, extra));
    for (const e of sim.drainEvents()) fight.handle(e);
    fight.sync(DT, 1, EYE);
    cruisers.update(DT, (time += DT), 'high', EYE);
  };
  if (ahead) return { sim, root, fight, cruisers, counts, frame, call: () => { c = call(); }, get c() { return c; } };
  frame();
  return { sim, root, c, fight, cruisers, counts, frame, ship: cruisers.ships.find((s) => s.design === 'sheath') };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
/** Each line and beam the ship of `kit` (`called`) is drawn firing this frame, in its own frame: from `a` to `b`, `wide` across its half, out of `own` (none: it begins out on its way; a run of light along a thorn's way does so, but is out of the row's gun); its lightning as straight as it is aimed. */
export function firing({ root, c, ship: { object, state } }) {
  const mouths = [[noseAt(state.act), 'prow'], ...PEAKS.map((p, i) => [peakAt(i, state.act), p.name]), ...GUNS.flatMap((g, i) => MUZZLE[g.kind].at.map((_, m) => [muzzleAt(i, m, state.act, state.guns[i]), g.name]))], out = [];
  const inIt = (p) => p.clone().sub(object.position).applyQuaternion(_q.copy(object.quaternion).invert()).divideScalar(UNIT);
  const lay = (from, to, wide, flame = false) => {
    const a = inIt(from), b = inIt(to), last = out.at(-1), of = flame ? mouths.filter(([, name]) => name === 'gun 2' || name === 'gun 4') : mouths, [at, name] = of.reduce((x, y) => (y[0].distanceTo(a) < x[0].distanceTo(a) ? y : x));
    out.push({ a, b, wide: wide / UNIT, own: at.distanceTo(a) < (flame ? 8 : 0.2) ? name : last?.b.distanceTo(a) < 0.01 ? last.own : c.arms.row.fill > 0 ? GUNS[c.arms.row.gun].name : null }); // (a rocket's flame is still by its barrel as it leaves it)
  };
  for (const name of ['lines', 'crescent beams']) {
    const mesh = root.getObjectByName(name);
    for (let i = 0; i < (mesh?.visible ? mesh.count : 0); i++) {
      mesh.getMatrixAt(i, _m);
      const from = V(), way = V(0, 0, 1);
      _m.decompose(from, _q, _s);
      lay(from, way.applyQuaternion(_q).multiplyScalar(_s.z).add(from), name === 'lines' ? _s.x : PEAKS[0].r * UNIT, name === 'lines' && _s.x > 0.2 * boreOf(1) * UNIT);
    }
  }
  for (const l of c.arms.lines) if (l.spec.storm) lay(noseAt(state.act).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position), l.to, 0);
  return out;
}
