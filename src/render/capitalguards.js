// What your capital has put out round itself (sim: `cap.guards`): shield plates, gun platforms and decoys (drawings:
// gen/shipkit/guards.js), and its small craft, the menders and the tug (gen/shipkit/crew.js): each one mesh and one more for
// its flames, a decoy's fire and a mender's torch with a glow, painted as the side's ship, the Hegemony's in orange. A flare
// is a glow alone.
import * as THREE from 'three';
import { UNIT } from '../gen/cruiserplan.js';
import { CREW_UNIT, DRAW_CREW, TORCH } from '../gen/shipkit/crew.js';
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
const FLAMES = { plate: [0.35, 1.2, 8], platform: [0.35, 1, 8], decoy: [1, 8, 8], tug: [0.5, 1, 3] };
/** World units to one of the kit's, by kind (any other: UNIT). */
const UNITS = { drone: CREW_UNIT, tug: CREW_UNIT };
/** The glows by kind, seen from far off: how wide (in the kit's units), its colour (none: the side's flames'), how bright, and where (none: at its engine). */
const GLOWS = {
  decoy: { wide: 4.6, bright: 1.6 },
  drone: { wide: 2.3, color: 0xcfe4ff, bright: 1.6, at: TORCH.map((v) => v / CREW_UNIT) },
  flare: { wide: 1.3, color: 0xfff0d2, bright: 1.6, at: [0, 0, 0] },
};

const shapes = new Map();
function shapeOf(side, kind) {
  const key = `${side} ${kind}`;
  if (!shapes.has(key)) {
    const k = createKit();
    ({ ...DRAW_GUARD[side], ...DRAW_CREW[side], flare() {} })[kind](k);
    const geometry = k.finish();
    geometry.computeBoundingSphere();
    shapes.set(key, { geometry, parts: k.parts, engines: k.engines });
  }
  return shapes.get(key);
}

/** The shapes of `side`'s crew of `kinds`, made now and not as each first comes out in a fight. */
export const readyCrew = (side, kinds) => kinds.forEach((kind) => shapeOf(side, kind));

/** One `kind` of `side`'s as an `object` to place in the world; `state.guns` how its guns look (radians), stood so by `pose()`. */
export function createGuard(side, kind) {
  const { geometry, parts, engines } = shapeOf(side, kind), look = LOOKS[side], moves = createMoves(parts);
  const state = { ...restState(), guns: [0, 1].map(() => ({ yaw: 0, pitch: 0.12, kick: 0 })) }, object = new THREE.Group();
  if (geometry.attributes.position.count > 0) { // a flare is a glow alone
    const hull = new THREE.Mesh(geometry, shipMaterial(look.paints, { moves }));
    hull.material.userData.u.uFill.value = look.fill;
    object.add(hull);
  }
  if (engines.length) {
    const [length, base, radius] = FLAMES[kind], flame = flameMesh(flamesOf(engines), look.flame, radius, base, moves);
    flame.userData.set(length);
    object.add(flame);
  }
  let glow = null;
  if (GLOWS[kind]) {
    const { wide, color = look.flame, bright, at = [engines[0][0], engines[0][1], engines[0][2] + 0.4] } = GLOWS[kind];
    glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c(color).multiplyScalar(bright), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    glow.position.set(...at);
    glow.scale.setScalar(wide);
    object.add(glow);
  }
  object.scale.setScalar(UNITS[kind] ?? UNIT);
  object.name = `guard ${side} ${kind}`;
  moves.set(state);
  return {
    object, state, glow, glowWide: GLOWS[kind]?.wide,
    pose: () => moves.set(state),
    dispose() {
      object.removeFromParent();
      for (const mesh of object.children) mesh.material.dispose();
      if (engines.length) object.children[1].geometry.dispose();
    },
  };
}

/**
 * What every capital of the sector has out, under `root`: `beforeStep()` before each sim step, and `sync(capitals, alpha)`
 * each frame stands each of its `guards` and its `crew` (`{ kind, alive, flight, guns, working }`) where it is, `alpha` of the
 * way through that step. `larger`: kinds drawn that many times their size.
 */
export function createCapitalGuards(root, larger = {}) {
  const drawn = new Map(), seen = new Set(); // both by the sim's own object, `seen` for each frame
  return {
    beforeStep() {
      for (const [g, { from }] of drawn) from.position.copy(g.flight.position), from.quaternion.copy(g.flight.quaternion);
    },
    sync(capitals, alpha = 1) {
      seen.clear();
      for (const cap of capitals) for (const list of [cap.guards, cap.crew]) if (list) for (const g of list) {
        if (!g.alive) continue;
        seen.add(g);
        if (!drawn.has(g)) {
          drawn.set(g, { ...createGuard(cap.side, g.kind), from: { position: g.flight.position.clone(), quaternion: g.flight.quaternion.clone() } });
          root.add(drawn.get(g).object);
          if (larger[g.kind]) drawn.get(g).object.scale.multiplyScalar(larger[g.kind]);
        }
        const guard = drawn.get(g);
        guard.object.position.lerpVectors(guard.from.position, g.flight.position, alpha);
        guard.object.quaternion.slerpQuaternions(guard.from.quaternion, g.flight.quaternion, alpha);
        if (g.guns) { g.guns.forEach((gun, i) => Object.assign(guard.state.guns[i], gun)); guard.pose(); }
        if (g.kind === 'drone') guard.glow.scale.setScalar(g.working ? guard.glowWide * (0.55 + 0.45 * Math.random()) : 0); // its torch, as it welds
      }
      for (const [g, guard] of drawn) if (!seen.has(g)) { guard.dispose(); drawn.delete(g); }
    },
    dispose() { for (const guard of drawn.values()) guard.dispose(); drawn.clear(); },
  };
}
