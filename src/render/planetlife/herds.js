// Herds in the scene: the few nearest you, each on land of its own (land.js) and going about it by itself (roam.js); a frame sends the GPU where each beast
// stands, and its shader steps it. Their shadows are the same beasts laid flat along the sun: one more draw.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { GRAZERS } from './beasts.js';
import { createHomes, createSlots, surveyLand } from './land.js';
import { CROWD_GLSL, crowd, living } from './living.js';
import { createHerd } from './roam.js';

/**
 * Per planet: how many herds near you and of how many; how long a beast is, nose to tail (`young`: the share that is smaller); how fast it walks and
 * runs; `stride`, a step's length by its own; how wide they stand apart, or `gap`, one behind another in a line; the steepest it walks; how far over the
 * liquid it keeps (lava's ground glows with cracks for some way up); how much open ground a herd must have, in points of the land; its dust.
 */
export const HERDS = Object.freeze({
  rocky: { herds: 3, of: 12, long: [7, 9.5], young: 0.2, walk: 2.2, run: 30, stride: 1.1, spread: 30, steep: 0.5, dry: 2, needs: 260, dust: 0xb0a488 },
  ice: { herds: 2, of: 13, long: [7.5, 9.8], young: 0.15, walk: 5, run: 25, stride: 1.0, gap: 13, steep: 0.5, dry: 2, needs: 300, dust: 0xf4f8ff },
  desert: { herds: 2, of: 8, long: [8.5, 10], walk: 5.5, run: 23, stride: 1.3, gap: 17, steep: 0.45, dry: 2, needs: 260, dust: 0xe4c08c },
  lava: { herds: 2, of: 11, long: [6.5, 9], young: 0.2, walk: 2, run: 21, stride: 1.0, spread: 28, steep: 0.5, dry: 38, needs: 200, dust: 0x6a5c58 },
  alien: { herds: 3, of: 1, long: [54, 64], walk: 5, run: 5, stride: 0.62, spread: 0, steep: 0.75, dry: 6, needs: 90, shy: false },
});
const REACH = 1150;  // a herd is there when you are this near its home…
const OFF = 200;     // …which is at least this far from every target's ground
const HALF = 240;    // and has this much land each way
const ROCKS = 0.33;  // the loose stones near a herd are looked for anew this often, in seconds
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

export function createHerds({ terrain, seed, shared, puffs, sun, fill, cut, barsNear, looseStones }) {
  const { biome } = terrain.plan, kind = HERDS[biome];
  if (!kind) return null;
  const giant = biome === 'alien', geometry = GRAZERS[biome](), count = kind.herds * kind.of, told = crowd(geometry, count), group = new THREE.Group(), keep = kind.long[1] * 0.5 + 7;
  const place = `mat3 turn = standing(); vec3 local = stepped(position, ${giant ? '1.0' : '0.0'});`;
  const material = living(shared, {
    name: giant ? 'giant' : 'beast', fill, pars: giant ? `${STEP_GLSL}\nvarying float vAlong;` : STEP_GLSL,
    place: `${place} ${giant ? 'vAlong = position.z;' : ''} vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w;`,
    glow: giant ? 'totalEmissiveRadiance += vColor.rgb * vColor.g * smoothstep(0.35, 0.6, vColor.g) * (0.5 + 0.25 * sin(uLifeTime * 0.9 + vAlong * 9.0));' : '',
  });
  if (giant) { const lit = material.onBeforeCompile; material.onBeforeCompile = (s) => { lit(s); s.fragmentShader = `varying float vAlong;\n${s.fragmentShader}`; }; }
  const beasts = new THREE.Mesh(geometry, material);
  const dark = radialFog(new THREE.MeshBasicMaterial({ color: 0x06080c, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), fogged = dark.onBeforeCompile, lay = { value: new THREE.Vector2() };
  dark.onBeforeCompile = (s) => {
    fogged(s);
    Object.assign(s.uniforms, { uLifeTime: shared.uLifeTime, uLay: lay });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CROWD_GLSL}\nuniform vec2 uLay;\n${STEP_GLSL}`)
      .replace('#include <begin_vertex>', `${place} vec3 w = turn * local * aAt.w; vec2 q = w.xz + uLay * max(0.0, w.y); vec3 transformed = aAt.xyz + vec3(q.x, dot(q, aHow.zw) + 0.3, q.y);`);
  };
  dark.customProgramCacheKey = () => `herd shade ${giant}`;
  const shades = new THREE.Mesh(geometry, dark);
  for (const m of [beasts, shades]) m.frustumCulled = false; // they lie all round you
  shades.renderOrder = -3.5; // on the ground, under every other see-through thing
  group.name = 'herds'; group.userData.of = kind.of; // (for the films and the tools)
  group.add(beasts, shades);

  const homes = createHomes(terrain, seed, 'herd', {
    cell: 640, off: OFF, round: 60,
    likely: (x, z, y, rough) => (rough < 60 * kind.steep * 2 && y > (terrain.plan.liquid?.level ?? -Infinity) + kind.dry ? rough : null),
    *settle({ x, z, rng }) {
      const land = yield* surveyLand(terrain, x, z, { half: HALF, bars: barsNear(x, z, HALF * Math.SQRT2, 14 + (giant ? 50 : 0)), cut, steep: kind.steep, dry: kind.dry, keep });
      if (land.area < kind.needs || terrain.pads.some((p) => Math.hypot(p.x - land.mid.x, p.z - land.mid.z) < p.radius + OFF)) return null;
      return { x: land.mid.x, z: land.mid.z, land, rng };
    },
  });
  const slots = createSlots(kind.herds), herds = new Array(kind.herds).fill(null), stones = herds.map(() => []), up = herds.map(() => 0);
  const runs = (b) => b.speed > kind.run * 0.45;
  let stoneTurn = 0, since = 0;
  /** How strongly the sun shines, and which way what stands under it throws its shadow. */
  function shadows() {
    const flat = Math.hypot(sun.way.x, sun.way.z) || 1, lean = Math.min(LEAN, flat / Math.max(0.05, sun.way.y));
    lay.value.set((-sun.way.x / flat) * lean, (-sun.way.z / flat) * lean);
    dark.opacity = SHADE * Math.min(1, Math.max(sun.color.r, sun.color.g, sun.color.b));
  }
  function draw(herd, i) {
    const { land } = herd;
    herd.beasts.forEach((b, k) => {
      const fx = Math.cos(b.dir), fz = Math.sin(b.dir), r = b.long * 0.3, y = land.heightAt(b.x, b.z), fore = land.heightAt(b.x + fx * r, b.z + fz * r), aft = land.heightAt(b.x - fx * r, b.z - fz * r);
      const side = (land.heightAt(b.x - fz * r, b.z + fx * r) - land.heightAt(b.x + fz * r, b.z - fx * r)) / (2 * r), rise = (fore - aft) / (2 * r);
      const haste = Math.min(1, Math.max(0, (b.speed - kind.walk * 1.5) / Math.max(1, kind.run - kind.walk * 1.5)));
      told.set(i * kind.of + k, b.x, (y * 2 + fore + aft) / 4, b.z, b.long * up[i], fx, rise, fz, (b.gone / (kind.stride * b.long)) * 2 * Math.PI, haste, Math.min(1, b.speed / kind.walk), rise * fx - side * fz, rise * fz + side * fx);
    });
  }
  return {
    object: group, herds,
    update(dt, ship, steps) {
      slots.turn(homes.near(ship.x, ship.z, kind.herds, REACH, steps), (i, home) => {
        herds[i] = home.herd ??= createHerd(home.land, kind, home.rng); // (one you come back to is as you left it)
        up[i] = 0;
        stones[i] = [];
      }, (i) => { herds[i] = null; for (let k = 0; k < kind.of; k++) told.hide(i * kind.of + k); if (puffs) puffs.off(i); });
      group.visible = herds.some(Boolean);
      if (!group.visible) return;
      if ((since += dt) > ROCKS / kind.herds) {
        since = 0;
        stoneTurn = (stoneTurn + 1) % kind.herds;
        const herd = herds[stoneTurn];
        if (herd) stones[stoneTurn] = looseStones(herd.beasts);
      }
      shadows();
      herds.forEach((herd, i) => {
        if (!herd) return;
        up[i] = Math.min(1, up[i] + dt * 1.5);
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
    dispose() { geometry.dispose(); material.dispose(); dark.dispose(); },
  };
}
