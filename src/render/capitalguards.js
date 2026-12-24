// What your capital has put out round itself (sim: `cap.guards`): shield plates, gun platforms and decoys, each one mesh
// and one more for its flames, a decoy's with a glow (drawings: gen/shipkit/guards.js), painted as the side's ship, the Hegemony's in orange.
import * as THREE from 'three';
import { UNIT } from '../gen/cruiserplan.js';
import { createKit } from '../gen/shipkit/kit.js';
import { DRAW_GUARD } from '../gen/shipkit/guards.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { flameMesh, flamesOf } from './kitflames.js';
import { shipMaterial } from './kitship.js';
import { glowTexture } from './textures.js';

const c = (hex) => new THREE.Color(hex);
const paints = (look) => Object.fromEntries(Object.entries({ glass: 0x0a1118, soot: 0x07080a, flesh: 0, vein: 0, bar: 0, heat: 0, mark: look.body, ...look }).map(([k, hex]) => [k, c(hex)]));
/** Each side's paints, how much of its paint a hull gives off, its flames' colour. */
const LOOKS = {
  compact: { fill: 0.12, flame: 0x9fd8ff, paints: paints({ body: 0xe2dbc8, accent: 0x2d7fd6, patch: 0xb9b3a1, dark: 0x343a44, metal: 0x8b929b, fire: 0x9fd8ff, lamp: 0x58c8ff }) },
  hegemony: { fill: 0.3, flame: 0xffa040, paints: paints({ body: 0x6d747d, accent: 0xf07818, patch: 0x51575f, dark: 0x26292e, metal: 0x80868d, fire: 0xff8a2c, lamp: 0xff9a2a }) },
};
/** Its flames' length (flames.js) and drawn size, by kind: a decoy's are what it is thrown for. */
const FLAMES = { plate: [0.35, 1.2, 8], platform: [0.35, 1, 8], decoy: [1, 8, 8] };
const LURE = 4.6; // a decoy's fire is seen from far off: a glow this wide (in the kit's units) at its mouth, round a drive's own

const shapes = new Map();
function shapeOf(side, kind) {
  const key = `${side} ${kind}`;
  if (!shapes.has(key)) {
    const k = createKit();
    DRAW_GUARD[side][kind](k);
    const geometry = k.finish();
    geometry.computeBoundingSphere();
    shapes.set(key, { geometry, parts: k.parts, engines: k.engines });
  }
  return shapes.get(key);
}

/** One `kind` of `side`'s as an `object` to place in the world; `state.guns` how its guns look (radians), stood so by `pose()`. */
export function createGuard(side, kind) {
  const { geometry, parts, engines } = shapeOf(side, kind), look = LOOKS[side], moves = createMoves(parts);
  const state = { ...restState(), guns: [0, 1].map(() => ({ yaw: 0, pitch: 0.12, kick: 0 })) }, object = new THREE.Group();
  const hull = new THREE.Mesh(geometry, shipMaterial(look.paints, { moves }));
  hull.material.userData.u.uFill.value = look.fill;
  object.add(hull);
  if (engines.length) {
    const [length, base, radius] = FLAMES[kind], flame = flameMesh(flamesOf(engines), look.flame, radius, base, moves);
    flame.userData.set(length);
    object.add(flame);
  }
  if (kind === 'decoy') {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c(look.flame).multiplyScalar(1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    glow.position.set(engines[0][0], engines[0][1], engines[0][2] + 0.4);
    glow.scale.setScalar(LURE);
    object.add(glow);
  }
  object.scale.setScalar(UNIT);
  object.name = `guard ${side} ${kind}`;
  moves.set(state);
  return {
    object, state,
    pose: () => moves.set(state),
    dispose() {
      object.removeFromParent();
      for (const mesh of object.children) mesh.material.dispose();
      if (object.children[1]) object.children[1].geometry.dispose();
    },
  };
}

/**
 * What every capital of the sector has out, under `root`: `beforeStep()` before each sim step, and `sync(capitals, alpha)`
 * each frame stands each of its `guards` (`{ kind, alive, flight, guns }`) where it is, `alpha` of the way through that step.
 */
export function createCapitalGuards(root) {
  const drawn = new Map(), seen = new Set(); // both by the sim's own object, `seen` for each frame
  return {
    beforeStep() {
      for (const [g, { from }] of drawn) from.position.copy(g.flight.position), from.quaternion.copy(g.flight.quaternion);
    },
    sync(capitals, alpha = 1) {
      seen.clear();
      for (const cap of capitals) for (const g of cap.guards) {
        if (!g.alive) continue;
        seen.add(g);
        if (!drawn.has(g)) {
          drawn.set(g, { ...createGuard(cap.side, g.kind), from: { position: g.flight.position.clone(), quaternion: g.flight.quaternion.clone() } });
          root.add(drawn.get(g).object);
        }
        const guard = drawn.get(g);
        guard.object.position.lerpVectors(guard.from.position, g.flight.position, alpha);
        guard.object.quaternion.slerpQuaternions(guard.from.quaternion, g.flight.quaternion, alpha);
        if (g.guns) { g.guns.forEach((gun, i) => Object.assign(guard.state.guns[i], gun)); guard.pose(); }
      }
      for (const [g, guard] of drawn) if (!seen.has(g)) { guard.dispose(); drawn.delete(g); }
    },
    dispose() { for (const guard of drawn.values()) guard.dispose(); drawn.clear(); },
  };
}
