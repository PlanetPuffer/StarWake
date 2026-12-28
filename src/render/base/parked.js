// The base's own ships as they stand at home: those on duty and the broken, each as its own kind and level, at its berth (gen/baseberths.js),
// and what is broken burnt. Each is the kit ship it flies as, at rest, so nothing changes as it sets out; all that are whole
// are one draw, all that are burnt another, and one that is up is left out of it by its triangles.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { berthOf } from '../../gen/baseberths.js';
import { BASE_SHIP_PAINT } from '../../gen/palettes.js';
import { restState, createMoves } from '../../gen/shipkit/motion.js';
import { planShip } from '../../gen/shipplan.js';
import { OUTPOSTS } from '../../gen/baseplan.js';
import { levelStands } from '../../sim/base.js';
import { POST_SHIPS, drawnAs, padLook, padOf, padPlace } from '../../sim/baseships.js';
import { get, kitScale, specOf } from '../kitbuild.js';
import { paintsOf, shipMaterial } from '../kitship.js';

/** What fire leaves of the base's paint, and how it lies. */
const BURNT_PAINT = Object.freeze({ ...BASE_SHIP_PAINT, body: 0x4a4340, patch: 0x37312f, accent: 0x4d2a38, dark: 0x191614, glow: 0x120d0b });
const LIES = Object.freeze({ roll: 0.2, pitch: -0.07, sinks: 0.55, scorched: 1 });
const KEEPS = ['position', 'normal', 'uv', 'slot', 'edge', 'lit'];

/** `ship` of `level`, its own number `look`, as triangles standing about the origin at its size in the world, `{ position, normal, uv, slot, edge, lit }`. */
function standing(ship, level, number) {
  const { look, loadout } = drawnAs(number, level), plan = planShip(createRng(look).fork('ship'), ship, null, loadout), built = get(specOf(plan), false);
  const { attributes } = built.geometry, n = attributes.position.count, moves = createMoves(built.parts), out = {};
  moves.set(restState(built.act));
  for (const k of KEEPS) out[k] = Float32Array.from(attributes[k].array);
  const at = new THREE.Vector3(), on = new Map(), normal = new THREE.Matrix3(), scale = kitScale(plan);
  for (let v = 0; v < n; v++) {
    const part = attributes.part.getX(v);
    at.fromArray(out.position, v * 3);
    if (part > -0.5) {
      if (moves.gone(part, attributes.round.getX(v))) at.set(0, 0, 0);
      else moves.carry(at, part);
      if (!on.has(part)) on.set(part, moves.standing(part));
      const m = on.get(part);
      if (m) new THREE.Vector3().fromArray(out.normal, v * 3).applyMatrix3(normal.getNormalMatrix(m)).normalize().toArray(out.normal, v * 3);
    }
    at.multiplyScalar(scale).toArray(out.position, v * 3);
  }
  return out;
}

/** One draw of all `list` (`{ i, look, ship, level, berth }`), in `paint`, a step for each. */
function* drawn(list, paint, burnt) {
  const made = [];
  for (const { look, ship, level } of list) {
    made.push(standing(ship, level, look));
    yield;
  }
  const counts = made.map((m) => m.position.length / 3), all = counts.reduce((a, b) => a + b, 0);
  const geometry = new THREE.BufferGeometry(), move = new THREE.Matrix4(), turn = new THREE.Matrix3(), v = new THREE.Vector3(), index = new THREE.BufferAttribute(new Uint32Array(all), 1);
  for (const k of KEEPS) {
    const size = made[0][k].length / counts[0], out = new Float32Array(all * size);
    let from = 0;
    list.forEach(({ look, berth: { at, yaw } }, j) => {
      const of = made[j][k], lean = burnt ? LIES.roll * (look % 2 ? 1 : -1) : 0;
      if (k === 'position' || k === 'normal') {
        move.makeRotationFromEuler(new THREE.Euler(burnt ? LIES.pitch : 0, yaw + Math.PI + (burnt ? 0.16 * ((look * 7) % 5 - 2) : 0), lean, 'YXZ')).setPosition(at[0], at[1] - (burnt ? LIES.sinks : 0), at[2]);
        turn.getNormalMatrix(move);
        for (let q = 0; q < of.length; q += 3) (k === 'position' ? v.fromArray(of, q).applyMatrix4(move) : v.fromArray(of, q).applyMatrix3(turn)).toArray(out, from + q);
      } else out.set(of, from);
      from += of.length;
    });
    geometry.setAttribute(k, new THREE.BufferAttribute(out, size));
  }
  geometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(all).fill(-1), 1));
  geometry.setAttribute('round', new THREE.BufferAttribute(new Float32Array(all), 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  const material = shipMaterial(paintsOf(paint), { moves: createMoves([]) }), { u } = material.userData;
  u.uFire.value = 0.25; // its engines cold
  if (burnt) Object.assign(u, { uHurt: { value: LIES.scorched }, uLamp: { value: 0 }, uFire: { value: 0 }, uFill: { value: 0.04 } });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  /** Only those are drawn that `stands` says stand there, by their place in the line; with none, all. */
  const only = (stands = null) => {
    let n = 0, from = 0;
    list.forEach(({ i }, j) => {
      if (!stands || stands[i]) for (let q = 0; q < counts[j]; q++) index.array[n++] = from + q;
      from += counts[j];
    });
    index.needsUpdate = true;
    geometry.setDrawRange(0, n);
    mesh.visible = n > 0;
  };
  only();
  return { mesh, only };
}

/** The ships of a base's state (render/base.js: `ships`), each with where its `berth` is. */
export const berthsIn = ({ ships }) => ships.map((s) => ({ ...s, berth: berthOf(s.berth) }));
/** The outposts' ships (`posts`, by side) by the levels bought, each on its pad, as `i` in what the sim says stands (baseships.js padOf). */
const padsIn = ({ posts = {} }) => OUTPOSTS.flatMap((o) => POST_SHIPS[posts[o.id]?.level ?? 0].map(([ship, level], n) => {
  const { x, y, z, yaw } = padPlace(o, n), i = padOf(o.id, n);
  return { i, ship, level, look: padLook(i), berth: { at: [x, y, z], yaw } };
}));
/** All that have a place at home, those of an outpost's broken level too: so a hit in a fight makes none of them anew. */
export const parkedIn = (state) => [...berthsIn(state), ...padsIn(state)];
/** Which of them stand there at peace, by their `i`: all but those whose level is broken. */
export const atHome = (state) => Object.fromEntries([...state.ships.map(({ i }) => [i, true]), ...OUTPOSTS.flatMap(({ id }) => POST_SHIPS[state.posts?.[id]?.level ?? 0].map((_, n) => [padOf(id, n), n < POST_SHIPS[levelStands(state.posts[id])].length]))]);
/** Those ships as they stand there: `{ meshes, only(stands) }`, a step for each. */
export function* createParked(state) {
  const all = parkedIn(state), whole = all.filter((s) => !s.broken), burnt = all.filter((s) => s.broken), parts = [];
  if (whole.length > 0) parts.push(yield* drawn(whole, BASE_SHIP_PAINT, false));
  if (burnt.length > 0) parts.push(yield* drawn(burnt, BURNT_PAINT, true));
  return { meshes: parts.map((p) => p.mesh), only: (stands) => { for (const p of parts) p.only(stands); } };
}
