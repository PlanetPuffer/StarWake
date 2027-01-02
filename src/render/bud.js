// The bud the Bloom grows over a wreck (gen/shipkit/bud.js): its plates stand open round it as the claim begins and are
// shut over it as it ends, and as what it held rises they splay and go back into the knot they grew from. It is drawn
// at four stages, and each vertex stands part of the way from one to the next (shellcoat.js BUD).
// All buds share those shapes; each has its own light.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { BUD_FOOT, BUD_SHELL, budKit } from '../gen/shipkit/bud.js';
import { SLOTS } from '../gen/shipkit/kit.js';
import { BLOOM_PAINT } from '../gen/palettes.js';
import { assembleKitShip, hurtHull, woundsOf } from './kitship.js';
import { settle, shellPaints, strike } from './shellcoat.js';

const KEYS = 4;                // how many it is drawn at, from open to shut
const GIVES = 0.34;            // the share of its paint it gives off, so its far side is not black
const DIM = 0.5, BRIGHT = 1.7; // its light: this much, and this much more at its full glow
const OPENS = 0.8;             // seconds for it to go back as what it held rises…
const SPLAY = 0.9;             // …its plates this much further out by the end, at their tips
const NEXT = { position: 'nextPosition', normal: 'nextNormal', laid: 'nextLaid', flow: 'nextFlow', lit: 'nextLit' };

let shapes = null;
/** What every bud is drawn from, built once and kept: `spans`, a geometry from each key to the next; `wounds`, where one is wounded. */
export function budShapes() {
  if (shapes) return shapes;
  const keys = Array.from({ length: KEYS }, (_, i) => budKit(i / (KEYS - 1)).finish()), shut = keys.at(-1);
  const spans = keys.slice(0, -1).map((key, i) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['slot', 'part', 'round']) g.setAttribute(name, shut.attributes[name]);
    for (const [name, next] of Object.entries(NEXT)) g.setAttribute(name, key.attributes[name]).setAttribute(next, keys[i + 1].attributes[name]);
    return g.setAttribute('shut', shut.attributes.position);
  });
  return shapes = { spans, wounds: woundsOf(shut, createRng(1)) };
}

/** A bud `radius` big in the paint of `palette`, shut until `setGrowth` says: a ship's mesh, with the handle actors.js drives one by. */
export function buildBud(radius, palette) {
  const { spans, wounds } = budShapes(), inner = BLOOM_PAINT.fire;
  const { object, hull } = assembleKitShip({ geometry: spans[0], flames: null, parts: [] }, { palette, radius: 1, paints: shellPaints(inner), wounds, shell: { inner, size: BUD_SHELL, bud: true } });
  const { u } = hull.material.userData, { paintOf } = hull.userData, plum = u.uPaint.value[SLOTS.indexOf('accent')], body = SLOTS.indexOf('body'), at = new THREE.Vector3();
  u.uShare.value.fill(GIVES);
  object.scale.setScalar(radius);
  const group = new THREE.Group().add(object);
  let grown = 0;
  /** As it stands between two keys, for its wreck to be cut from. */
  hull.userData.standing = () => null;
  hull.userData.standAt = (v, p) => {
    const { position, nextPosition } = hull.geometry.attributes, k = u.uBud.value.x;
    return p.addScaledVector(at.fromBufferAttribute(nextPosition, v).sub(_here.fromBufferAttribute(position, v)), k);
  };
  hull.userData.paintOf = (t, out) => {
    const { slot, flow, nextFlow } = hull.geometry.attributes, v = 3 * t;
    if (slot.getX(v) !== body || flow.getX(v) + (nextFlow.getX(v) - flow.getX(v)) * u.uBud.value.x >= BUD_FOOT) return paintOf(t, out);
    out.copy(plum);
    return true;
  };
  group.userData = {
    hull,
    get growth() { return grown; },
    /** `c` of the way shut, 0 to 1, its plates splayed by `splay`. */
    setGrowth(c, splay = 0) {
      grown = THREE.MathUtils.clamp(c, 0, 1);
      const along = grown * spans.length, i = Math.min(spans.length - 1, Math.floor(along));
      hull.geometry = spans[i];
      u.uBud.value.set(along - i, splay);
      u.uShell.value.x = grown; // its light runs up it as it grows
    },
    setShown(on) { object.visible = on; },
    setGlow(x) { u.uVein.value = DIM + BRIGHT * x; },
    setHurt(hurt, dt) { hurtHull(u, hurt); settle(u, dt); },
    setStruck(p) { strike(u, at.copy(p).divideScalar(radius)); },
    setEngines() {},
    dispose() { hull.material.dispose(); },
  };
  group.userData.setGrowth(1);
  group.userData.setGlow(0.5);
  return group;
}
const _here = new THREE.Vector3();

/** The buds under `group` whose wreck has risen. `take(mesh, velocity)`: `mesh` is theirs from here on, adrift at `velocity`. */
export function createSpentBuds(group) {
  const spent = [];
  const drop = (i) => { const [{ mesh }] = spent.splice(i, 1); group.remove(mesh); mesh.userData.dispose(); };
  return {
    get count() { return spent.length; },
    take(mesh, velocity) { spent.push({ mesh, velocity, age: 0 }); },
    update(dt) {
      for (let i = spent.length - 1; i >= 0; i--) {
        const b = spent[i], t = (b.age += dt) / OPENS;
        if (t >= 1) { drop(i); continue; }
        b.mesh.position.addScaledVector(b.velocity, dt);
        b.mesh.userData.setGrowth(1 - t * t, SPLAY * Math.sin(t * Math.PI / 2));
        b.mesh.userData.setGlow(1 - t);
        b.mesh.scale.setScalar(Math.min(1, 4 * (1 - t))); // the knot itself goes last
      }
    },
    dispose() { while (spent.length) drop(0); },
  };
}
