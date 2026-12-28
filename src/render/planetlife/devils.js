// Dust devils over the desert: thin turning columns of dust that wander over open sand for a while and are gone. Each keeps inside the largest circle of
// open ground at its home (land.js), so it is never at a cliff, a rock, a village or a target. Knee-high beside
// the storm's tornadoes (sim/hazards.js, 470 high), which throw you: these are not to be taken for one.
import * as THREE from 'three';
import { createHomes, createSlots, surveyLand } from './land.js';
import { createPlumes } from './plume.js';
import { createPuffs } from './puffs.js';

/** One in a square of `apart` at most, `near` you; how high; how wide at the foot and the top; how far one wanders at most, how fast; how long it lasts and rests; how far from a target's ground. */
export const DEVILS = Object.freeze({ apart: 1000, near: 2, high: [15, 22], foot: 0.5, top: [2.2, 3.4], wander: 60, speed: 5, lasts: 34, rests: 14, off: 150 });
const SEEN = { reach: 1000, fade: 200 }, HALF = 110, KEEP = 12, NEEDS = 90, COMES = 4, DUST = 0xd8c09c; // (KEEP: its top is that wide, and leans)
const ease = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

/** Where the devil of `home` is at `time`: { x, z }, how much of it there is, and which way it goes. */
export function devilAt({ x, z, wander, luck }, time) {
  const w = DEVILS.speed / Math.max(wander, 1), a = time * w + luck * 40, b = time * w * 0.62 + luck * 90, r = wander * 0.7, round = DEVILS.lasts + DEVILS.rests, t = (((time + luck * round) % round) + round) % round;
  return { x: x + r * Math.cos(a), z: z + r * Math.sin(b), vx: -Math.sin(a), vz: 0.62 * Math.cos(b), share: Math.min(ease(t / COMES), ease((DEVILS.lasts - t) / COMES)) };
}

export function createDevils({ terrain, seed, shared, cut, fought, barsNear, takenNear }) {
  const group = new THREE.Group(), { near } = DEVILS, plumes = createPlumes(shared, near, { colour: DUST, flare: 1.7, snake: 1.3, rise: 9, spin: 0.6 }), puffs = createPuffs(shared, near, { colour: DUST, rise: 2.5, life: 2, size: [1, 3.6] });
  group.name = 'dust devils';
  group.add(plumes.mesh, puffs.mesh);
  const homes = createHomes(terrain, seed, 'devils', {
    cell: DEVILS.apart, round: 50, fought: (x, z) => fought(x, z, DEVILS.off), likely: (x, z, y, rough) => (rough < 32 ? rough : null),
    *settle({ x, z, rng }) {
      const land = yield* surveyLand(terrain, x, z, { half: HALF, bars: [...barsNear(x, z, HALF * Math.SQRT2, 55), ...yield* takenNear(x, z, HALF * Math.SQRT2)], cut, steep: 0.5, dry: 3, keep: KEEP }), { mid } = land, wander = Math.min(DEVILS.wander, land.roomAt(mid.x, mid.z) - 2);
      return land.area < NEEDS || wander < 12 || fought(mid.x, mid.z, DEVILS.off) ? null : { x: mid.x, z: mid.z, land, wander, high: rng.range(...DEVILS.high), top: rng.range(...DEVILS.top), luck: rng.next() };
    },
  });
  const shown = new Array(near).fill(null);
  group.userData.shown = shown; // (for the films)
  const slots = createSlots(homes, near, SEEN, (i, home) => { shown[i] = home; }, (i) => { shown[i] = null; plumes.set(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); plumes.send(); puffs.off(i); });
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      plumes.mesh.visible = shown.some(Boolean);
      if (!plumes.mesh.visible) return void puffs.show();
      const time = shared.uLifeTime.value;
      shown.forEach((home, i) => {
        if (!home) return;
        const at = devilAt(home, time), big = at.share * slots.size[i], y = home.land.heightAt(at.x, at.z);
        plumes.set(i, at.x, y - 0.5, at.z, home.high * (0.35 + 0.65 * big), DEVILS.foot, home.top, -at.vx * 2.5, -at.vz * 2.5, 0.62 * big, home.luck);
        puffs.set(i, at.x, y + 0.6, at.z, 1.6, 0.4 * big);
      });
      plumes.send();
      puffs.show();
    },
    dispose() { plumes.dispose(); puffs.dispose(); },
  };
}
