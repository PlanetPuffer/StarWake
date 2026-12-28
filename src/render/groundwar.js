// What stands and burns at a front line's posts (sim/groundwar.js) beside its guns and vehicles, which are drawn as every ship is:
// the masts, their lamps in the colour of whoever holds the place and dark while nobody does, and the ruin of every gun and
// bunker that is gone, burning, its smoke standing over it for as long as you stay: from the air it says how far the war has come.
import * as THREE from 'three';
import { PLACES } from '../gen/battlefield.js';
import { MAST_LAMP, mast, ruin } from '../gen/shipkit/posts.js';
import { createKit, SLOTS } from '../gen/shipkit/kit.js';
import { radialFog } from './fog.js';
import { createWreckFire } from './wreckfire.js';

const TALL = 1.5;            // a mast is this much larger than its numbers, to be seen from 150 up
const LAMP = 4.5;            // its lamp's half width (units)
const LIT = Object.freeze({ compact: [0.35, 1.3, 3.4], hegemony: [3.4, 1.05, 0.2] }), DARK = [0.03, 0.03, 0.035];
const PAINT = Object.freeze({ patch: 0x77726a, metal: 0x4a4c50, dark: 0x26262a }), BURNT = Object.freeze({ patch: 0x2c2724, dark: 0x171412 });
const BLINKS = 3;            // a lamp blinks so many times a second while someone is taking its place
const RUIN = Object.freeze({ tongues: 4, long: 9, trail: 135, wide: 7, sinks: 40 }); // what burns on a ruin: flames, their length, its smoke's, how far apart they stand, and how long the flames take to burn low (s)
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** What `draw` draws, as one plain geometry in `paints`. */
function plain(draw, paints) {
  const k = createKit();
  draw(k);
  const g = k.finish(), { slot } = g.attributes, colour = new Float32Array(slot.count * 3), of = SLOTS.map((name) => new THREE.Color(paints[name] ?? 0x808080));
  for (let v = 0; v < slot.count; v++) of[slot.getX(v)].toArray(colour, v * 3);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position.clone());
  if (g.index) out.setIndex(g.index.clone());
  out.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  out.computeVertexNormals();
  g.dispose();
  return out;
}

/** The posts of `sim`'s battle in `root`, lit from `sun`: `update(dt, time, quality)`. */
export function createWarView(sim, root, sun) {
  const { places } = sim.groundFight, ground = (x, z) => sim.terrain.surfaceAt(x, z), material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const masts = new THREE.InstancedMesh(plain(mast, PAINT), material, PLACES), lamps = new THREE.InstancedMesh(new THREE.OctahedronGeometry(LAMP, 1), radialFog(new THREE.MeshBasicMaterial({ toneMapped: false })), PLACES), ruins = new THREE.InstancedMesh(plain(ruin, BURNT), material, 2 * PLACES);
  for (const mesh of [masts, lamps, ruins]) { mesh.frustumCulled = false; root.add(mesh); } // (one draw each, and they stand from end to end of the strip)
  masts.name = 'masts';
  places.forEach((p, i) => {
    const y = ground(p.mast.x, p.mast.z);
    masts.setMatrixAt(i, _m.compose(_s.set(p.mast.x, y, p.mast.z).clone(), _q.setFromAxisAngle(UP, i * 1.7), _s.setScalar(TALL)));
    lamps.setMatrixAt(i, _m.makeTranslation(p.mast.x, y + MAST_LAMP * TALL + LAMP * 0.6, p.mast.z));
    lamps.setColorAt(i, _c.setRGB(...DARK));
  });
  ruins.count = 0;
  const stood = places.flatMap((p) => [[p, 'gun'], [p, 'bunker']]).filter(([p, of]) => p[of]), fires = [];
  const fire = createWreckFire(root, stood.length * (RUIN.tongues + 1), sun);

  /** What is left of the gun or bunker (`of`) of place `p`. */
  function wreck([p, of]) {
    const { x, z } = p.from[of], size = of === 'gun' ? 0.6 : 1, i = ruins.count++, frame = new THREE.Object3D();
    ruins.setMatrixAt(i, _m.compose(_s.set(x, ground(x, z), z).clone(), _q.setFromAxisAngle(UP, i * 2.1), _s.setScalar(size)));
    ruins.instanceMatrix.needsUpdate = true;
    frame.position.set(x, ground(x, z) + 1.5, z);
    frame.updateMatrixWorld();
    fires.push({
      mesh: frame, wind: new THREE.Vector3(0.32, 1, 0.14).normalize(), age: 0,
      tongues: Array.from({ length: RUIN.tongues }, (_, k) => { const a = k * 2.4 + i; return { at: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(k ? RUIN.wide * size : 0), out: UP, long: RUIN.long * (k ? 0.7 : 1), full: RUIN.long * (k ? 0.7 : 1), seed: (k * 0.37 + i * 0.21) % 1 }; }),
      trails: [{ at: new THREE.Vector3(), long: RUIN.trail * (0.8 + 0.4 * ((i * 0.61) % 1)), seed: (i * 0.43) % 1 }],
    });
  }

  return {
    update(dt, time, quality) {
      for (let i = stood.length - 1; i >= 0; i--) if (!stood[i][0][stood[i][1]].alive) wreck(stood.splice(i, 1)[0]);
      places.forEach((p, i) => {
        const by = p.by !== null && Math.sin(time * BLINKS * 2 * Math.PI) > 0 ? p.by : p.by === null ? p.side : null;
        lamps.setColorAt(i, _c.setRGB(...(LIT[by] ?? DARK)));
      });
      lamps.instanceColor.needsUpdate = true;
      for (const f of fires) {
        f.age += dt;
        for (const t of f.tongues) t.long = t.full * (0.35 + 0.65 * Math.exp(-f.age / RUIN.sinks));
      }
      fire.sync(fires, time, quality);
    },
  };
}
