// Herds in the scene: the few nearest you, each on land of its own (land.js) and going about it by itself (roam.js); a frame sends the GPU where each beast
// stands, and its shader steps it. Their shadows are the same beasts laid flat along the sun: one more draw.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { GRAZERS } from './beasts.js';
import { createHomes, createSlots, surveyLand } from './land.js';
import { crowd, CROWD_GLSL, daylight, letGo, living } from './living.js';
import { createHerd } from './roam.js';

/**
 * Per planet: `apart`, the side of the squares with one home each at most (less where fewer have the ground for it); how many herds near you and of how many; how long a beast is, nose to tail (`young`: the share that is smaller); how fast it walks and
 * runs; `stride`, a step's length by its own; how wide they stand apart, or `gap`, one behind another in a line; the steepest it walks; how far over the
 * liquid it keeps (lava's ground glows with cracks for some way up); how much open ground a herd must have, in points of the land; its dust.
 */
export const HERDS = Object.freeze({
  rocky: { apart: 750, herds: 3, of: 12, long: [7, 9.5], young: 0.2, walk: 2.2, run: 30, stride: 1.1, spread: 30, steep: 0.5, dry: 2, needs: 260, dust: 0xb0a488 },
  forest: { apart: 900, herds: 2, of: 7, long: [6, 8], young: 0.25, walk: 2, run: 30, stride: 1.1, spread: 24, steep: 0.5, dry: 2, needs: 260 },
  ice: { apart: 1000, herds: 2, of: 13, long: [7.5, 9.8], young: 0.15, walk: 5, run: 25, stride: 1.0, gap: 13, steep: 0.5, dry: 2, needs: 300, dust: 0xf4f8ff },
  desert: { apart: 1000, herds: 2, of: 8, long: [8.5, 10], walk: 5.5, run: 23, stride: 1.3, gap: 17, steep: 0.45, dry: 2, needs: 260, dust: 0xe4c08c },
  lava: { apart: 620, herds: 2, of: 11, long: [6.5, 9], young: 0.2, walk: 2, run: 21, stride: 1.0, spread: 28, steep: 0.5, dry: 38, needs: 200, dust: 0x6a5c58 },
  alien: { apart: 1400, herds: 3, of: 1, long: [54, 64], walk: 5, run: 5, stride: 0.62, spread: 0, steep: 0.75, dry: 6, needs: 90, shy: false },
});
const SEEN = { reach: 800, fade: 140 }, SEEN_GIANT = { reach: 1300, fade: 260 }; // how near you are to a herd's home when it is there (land.js createSlots)…
const OFF = 200;     // …and a home is at least this far from every target's ground (index.js)
const HALF = 240;    // and has this much land each way
const ROCKS = 0.33;  // the stones near a herd are looked for anew this often, in seconds
const SHADE = 0.5, LEAN = 2.4; // how dark its shadow is at noon, and how long at most, by its height

/** A beast's own walk: how far a leg swings and lifts, how far it nods to graze, by its length. */
const STEP_GLSL = /* glsl */ `
vec3 stepped(vec3 p, float big) {
  float haste = aHow.x, walks = aHow.y, luck = fract(aAt.w * 7.31), beat = aWay.w, swing = mix(0.24, 0.62, haste) * walks, a = beat + limb.x;
  float leg = big > 0.5 ? 0.24 : 0.27;
  p.z += sin(a) * swing * limb.y * leg; p.y += max(0.0, cos(a)) * swing * 0.45 * limb.y * leg; p.y += haste * 0.08 * leg * sin(beat);
  p.y -= limb.z * (1.0 - walks) * leg * (0.9 + 0.5 * sin(uLifeTime * 0.8 + luck * 30.0));
  return p;
}`;

/**
 * What the herds' shadows are drawn with: each beast laid flat along `lay`. Made out here, for it outlasts its planet (living.js `letGo`):
 * its functions may see nothing of it.
 */
function shadeMaterial(shared, lay, place, giant) {
  const dark = radialFog(new THREE.MeshBasicMaterial({ color: 0x06080c, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), fogged = dark.onBeforeCompile;
  dark.onBeforeCompile = (s) => {
    fogged(s);
    Object.assign(s.uniforms, { uLifeTime: shared.uLifeTime, uLay: lay });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CROWD_GLSL}\nuniform vec2 uLay;\n${STEP_GLSL}`)
      .replace('#include <begin_vertex>', `${place} vec3 w = turn * local * aAt.w; vec2 q = w.xz + uLay * max(0.0, w.y); vec3 transformed = aAt.xyz + vec3(q.x, dot(q, aHow.zw) + 0.3, q.y);`);
  };
  dark.customProgramCacheKey = () => `herd shade ${giant}`;
  return dark;
}

export function createHerds({ terrain, seed, shared, puffs, sun, fill, cut, fought, barsNear, thingsNear, looseStones, takenNear, clears, settled }) {
  const { biome } = terrain.plan, kind = HERDS[biome];
  if (!kind) return null;
  const giant = biome === 'alien', geometry = GRAZERS[biome](), count = kind.herds * kind.of, told = crowd(geometry, count), group = new THREE.Group(), keep = kind.long[1] * 0.5 + 7;
  const place = `mat3 turn = standing(); vec3 local = stepped(position, ${giant ? '1.0' : '0.0'});`;
  const material = living(shared, {
    name: giant ? 'giant' : 'beast', fill, both: giant ? 'varying float vAlong;' : '', pars: STEP_GLSL,
    place: `${place} ${giant ? 'vAlong = position.z;' : ''} vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w;`,
    glow: giant ? 'totalEmissiveRadiance += vColor.rgb * vColor.g * smoothstep(0.35, 0.6, vColor.g) * (0.5 + 0.25 * sin(uLifeTime * 0.9 + vAlong * 9.0));' : '',
  });
  const beasts = new THREE.Mesh(geometry, material);
  const lay = { value: new THREE.Vector2() }, dark = shadeMaterial(shared, lay, place, giant);
  const shades = new THREE.Mesh(geometry, dark);
  for (const m of [beasts, shades]) m.frustumCulled = false; // they lie all round you
  shades.renderOrder = -3.5; // on the ground, under every other see-through thing
  group.name = 'herds'; group.userData.of = kind.of; // (for the films and the tools)
  group.add(beasts, shades);

  const homes = createHomes(terrain, seed, 'herd', {
    cell: kind.apart, fought: (x, z) => fought(x, z, OFF), round: 60,
    likely: (x, z, y, rough) => (rough < 60 * kind.steep * 2 && y > (terrain.plan.liquid?.level ?? -Infinity) + kind.dry ? rough : null),
    *settle({ x, z, rng }) {
      const land = yield* surveyLand(terrain, x, z, { half: HALF, bars: [...barsNear(x, z, HALF * Math.SQRT2, 14 + (giant ? 50 : 0)), ...yield* takenNear(x, z, HALF * Math.SQRT2)], cut, steep: kind.steep, dry: kind.dry, keep });
      if (land.area < kind.needs || fought(land.mid.x, land.mid.z, OFF)) return null;
      settled.push({ x: land.mid.x, z: land.mid.z, r: HALF * 0.75, glade: 58 });
      return { x: land.mid.x, z: land.mid.z, things: giant ? [] : yield* thingsNear(x, z, HALF), land, rng };
    },
  });
  clears(homes);
  const herds = new Array(kind.herds).fill(null), stones = herds.map(() => []);
  const slots = createSlots(homes, kind.herds, giant ? SEEN_GIANT : SEEN, (i, home) => {
    herds[i] = home.herd ??= createHerd(home.land, kind, home.rng, home.things); // (one you come back to is as you left it)
    stones[i] = giant ? [] : looseStones(herds[i].beasts, home.things);
  }, (i) => { herds[i] = null; for (let k = 0; k < kind.of; k++) told.hide(i * kind.of + k); if (puffs) puffs.off(i); });
  const runs = (b) => b.speed > kind.run * 0.45;
  let stoneTurn = 0, since = 0;
  const way = new THREE.Vector3();
  /** Which way what stands under the sun throws its shadow now, and how dark beside noon's. */
  function shadows() {
    way.subVectors(sun.position, sun.target.position).normalize();
    const flat = Math.hypot(way.x, way.z) || 1, lean = Math.min(LEAN, flat / Math.max(0.05, way.y));
    lay.value.set((-way.x / flat) * lean, (-way.z / flat) * lean);
    dark.opacity = SHADE * daylight(sun);
  }
  function draw(herd, i) {
    const { land } = herd;
    herd.beasts.forEach((b, k) => {
      const fx = Math.cos(b.dir), fz = Math.sin(b.dir), r = b.long * 0.3, y = land.heightAt(b.x, b.z), fore = land.heightAt(b.x + fx * r, b.z + fz * r), aft = land.heightAt(b.x - fx * r, b.z - fz * r);
      const side = (land.heightAt(b.x - fz * r, b.z + fx * r) - land.heightAt(b.x + fz * r, b.z - fx * r)) / (2 * r), rise = (fore - aft) / (2 * r);
      const haste = Math.min(1, Math.max(0, (b.speed - kind.walk * 1.5) / Math.max(1, kind.run - kind.walk * 1.5)));
      told.set(i * kind.of + k, b.x, (y * 2 + fore + aft) / 4, b.z, b.long * slots.size[i], fx, rise, fz, (b.gone / (kind.stride * b.long)) * 2 * Math.PI, haste, Math.min(1, b.speed / kind.walk), rise * fx - side * fz, rise * fz + side * fx);
    });
  }
  return {
    object: group, herds,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      group.visible = herds.some(Boolean);
      if (!group.visible) return;
      if ((since += dt) > ROCKS / kind.herds) {
        since = 0;
        stoneTurn = (stoneTurn + 1) % kind.herds;
        const herd = herds[stoneTurn];
        if (herd && !giant) stones[stoneTurn] = looseStones(herd.beasts, slots.held[stoneTurn].things);
      }
      shadows();
      herds.forEach((herd, i) => {
        if (!herd) return;
        herd.step(dt, ship, stones[i]);
        draw(herd, i);
        if (!puffs) return;
        let n = 0, x = 0, z = 0, wide = 0;
        for (const b of herd.beasts) if (runs(b)) { n++; x += b.x; z += b.z; }
        if (n < 3) { puffs.off(i); return; }
        x /= n; z /= n;
        for (const b of herd.beasts) if (runs(b)) wide = Math.max(wide, Math.hypot(b.x - x, b.z - z));
        puffs.set(i, x, herd.land.heightAt(x, z) + 2, z, Math.min(60, wide + 6), 0.26 * (n / kind.of));
      });
      told.send();
    },
    dispose() { geometry.dispose(); letGo(material); letGo(dark); },
  };
}
