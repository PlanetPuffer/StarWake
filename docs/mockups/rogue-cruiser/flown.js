// The sheath as it flies (flight.js) in a scene of the game's own: the rough model, each fin its own piece that heats, leans and can come
// off, and the jets, all stood by the flight's state. For its clip: scripts/film/scenes/rogue-cruiser.mjs.
import * as THREE from 'three';
import { SLOTS, createKit } from '../../../src/gen/shipkit/kit.js';
import { assembleKitShip, paintsOf } from '../../../src/render/kitship.js';
import { flamesOf } from '../../../src/render/kitflames.js';
import { FX, put } from '../starwake-boss/fx.js';
import { FINS, GUNS, sheath, sheathFin, slid } from './guns-sheath.js';
import { lies } from './guns-fins.js';
import { HEATS, MUZZLE, WORN, turnTo } from './hot.js';
import { UNIT } from './parts.js';

const BASE = paintsOf(WORN), painted = (heat) => ({ ...BASE, ...Object.fromEntries(Object.entries(heat).map(([slot, c]) => [slot, new THREE.Color(c)])) });
const STEPS = HEATS.map(painted), COLD = painted({ ...HEATS[0], lamp: 0xc42a1c, vein: 0xce2d1e, fibre: 0xd8301f }), OUT = Math.atan2(1, 0.16);
/** The paint of slot `n` of a fin `heat` hot, 0 (its red skin) to 1 (white hot), into `out`. */
function heatOf(slot, heat, out) { const at = Math.min(2.999, heat * 3), i = Math.floor(at), a = (i ? STEPS[i] : COLD)[slot], b = STEPS[i + 1][slot]; if (a && b) out.copy(a).lerp(b, at - i); return out; }
function built(draw, paints, flame = 16) {
  const k = createKit();
  draw(k);
  return assembleKitShip({ geometry: k.finish(), flames: k.engines.length ? flamesOf(k.engines) : null, parts: k.parts }, { palette: WORN, paints, radius: 36, flame });
}
const V = (p) => new THREE.Vector3(...p), hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

/** One in `parent`. */
export function createFlown(parent) {
  const root = new THREE.Group(), hull = built((k) => sheath(k, { fins: false }), STEPS[2]), fins = FINS.map((_, i) => built((k) => sheathFin(k, i, { hot: true }), painted(HEATS[0]))), effects = FX.pieces.all.object();
  root.scale.setScalar(UNIT);
  root.add(hull.object, ...fins.map((f) => f.object));
  root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  for (const f of fins) f.hull.material.userData.u.uPaint.value = SLOTS.map((s) => (STEPS[0][s] ?? new THREE.Color(0)).clone());
  parent.add(root, effects);
  const state = { act: 0, lean: 0 }, loose = [];
  const world = (p) => p.multiplyScalar(UNIT).applyQuaternion(root.quaternion).add(root.position);
  /** Fin `i` as it stands: its hinge and the way it points, in the ship's drawing. */
  function finAt(i) {
    const { at, way, a } = FINS[i], o = [Math.sin(a), Math.cos(a), 0], turn = V(turnTo(lies([-o[0] * 0.03, -o[1] * 0.03, 1], o), lies(way, [0, 0, -1]), Math.acos(1 - (slid(state) / 36) * (1 - Math.cos(OUT))) / OUT + state.lean / OUT)), angle = turn.length();
    const q = new THREE.Quaternion().setFromAxisAngle(turn.divideScalar(angle || 1), angle);
    return { hinge: V(at).add(new THREE.Vector3(0, 0, slid(state))), way: V(lies([-o[0] * 0.03, -o[1] * 0.03, 1], o)[0]).applyQuaternion(q), q };
  }
  return {
    root, state, world,
    /** Everything of `flight` (flight.js), and what `fx` holds beside: its jets are put into it. */
    show(flight, fx, time) {
      root.position.copy(flight.pos); root.quaternion.copy(flight.q);
      state.act = flight.act; state.lean = flight.lean;
      hull.pose(state, flight.engine * (flight.state === 'run' ? 8 : 5), true);
      flight.fins.forEach((f, i) => {
        const { long, wide } = FINS[i], fin = fins[i], falls = loose.find((l) => l.i === i);
        fin.object.visible = f.on || Boolean(falls);
        if (falls) { const { vel, spin, at } = falls, age = time - at; fin.object.position.copy(falls.mid).multiplyScalar(-1).applyQuaternion(falls.turn.setFromAxisAngle(spin, age * 2.2)).add(falls.mid).add(falls.way.copy(vel).multiplyScalar(age / UNIT)); fin.object.quaternion.copy(falls.turn); }
        fin.pose(falls ? falls.state : state, 0, true);
        const u = fin.hull.material.userData.u.uPaint.value, heat = falls ? 0.3 : 0.08 + 0.3 * f.lit + 0.62 * f.fire * f.lit + 0.25 * f.lit * (1 - f.lit);
        for (const [n, slot] of SLOTS.entries()) if (['lamp', 'vein', 'fibre', 'primer'].includes(slot)) heatOf(slot, Math.min(1, heat), u[n]);
        if (!f.on) return;
        const { hinge, way, q } = finAt(i), tip = hinge.clone().addScaledVector(way, long + 1.6), o = [Math.sin(FINS[i].a), Math.cos(FINS[i].a), 0], across = V(lies([-o[0] * 0.03, -o[1] * 0.03, 1], o)[1]).applyQuaternion(q).cross(way).normalize();
        const out = way.clone().applyQuaternion(root.quaternion).toArray();
        if (f.lit > 0.05 && f.fire < 0.05) put(fx, 'glow', [world(tip.clone()).toArray(), wide * UNIT * 0.9 * f.lit, 0xff9a50, 0.55 * f.lit]);
        if (f.fire <= 0.02) return;
        // Three jets side by side out of the fin's mouth, each no thicker than the fin: white at the mouth, then the fire's colour.
        for (const [n, x] of [-0.62, 0, 0.62].entries()) {
          const p = world(tip.clone().addScaledVector(across, x * wide)).toArray(), flicker = 0.85 + 0.3 * hash(Math.floor(time * 40) + n * 7, i);
          put(fx, 'flame', [p, out, wide * UNIT * 0.3, (26 + 74 * f.fire) * flicker * (n === 1 ? 1.25 : 1), 0xff7a2c, 0.95 * (0.4 + 0.6 * f.fire)], [p, out, wide * UNIT * 0.2, (18 + 40 * f.fire) * flicker, 0xbfd8ff, 0.6 * f.fire]);
        }
        put(fx, 'glow', [world(tip.clone()).toArray(), wide * UNIT * 0.9, 0xff8a40, 0.22 * f.fire]);
      });
      effects.userData.set({ ...fx, time });
    },
    /** Where gun `i`'s muzzles are and how wide each is, in the world. */
    muzzles(i) {
      const { kind, at, up, s } = GUNS[i], u = V(up), f = new THREE.Vector3(0, 0, -1), r = new THREE.Vector3().crossVectors(f, u).normalize(), m = MUZZLE[kind];
      return m.at.map(([x, y, z]) => ({ at: world(V(at).addScaledVector(r, x * s).addScaledVector(u, y * s).addScaledVector(f, -z * s)), wide: m.r * s * UNIT }));
    },
    fin: (i) => { const { hinge, way } = finAt(i); return { hinge: world(hinge.clone()), mid: world(hinge.clone().addScaledVector(way, FINS[i].long * 0.45)) }; },
    /** Fin `i` comes away, going out and round. */
    drop(i, time) { const { hinge, way } = finAt(i), mid = hinge.clone().addScaledVector(way, FINS[i].long * 0.5); loose.push({ i, at: time, state: { ...state }, mid, vel: way.clone().multiplyScalar(34).add(new THREE.Vector3(0, 0, 26)), spin: new THREE.Vector3(0.5, 0.3, 0.8).normalize(), turn: new THREE.Quaternion(), way: new THREE.Vector3() }); },
    remove() { root.removeFromParent(); effects.removeFromParent(); },
  };
}
