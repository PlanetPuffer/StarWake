// A leviathan's acid wake: puffs laid along the path its head flies, each shrinking and thinning as it fades over
// CLOUD_LIFE (or the life it was laid with: a spore pod's cloud, see the world's stepSpores). A preallocated pool:
// slots are reused, nothing is allocated per puff or per step. The slots are written in turn, so a full cloud's next
// puff takes the oldest's (every puff of one cloud lives about as long). The cloud only lays and fades its puffs; the
// world drains whoever is inside one (see the world's stepCloud and stepSpores).
import { Vector3 } from 'three';

export const CLOUD_STEP = 30;  // a puff every this far along the path…
export const WAKE_PUFF = 13.5; // …this big when laid (27 across)…
export const GLOB_PUFF = 18;   // (a leviathan's glob bursts into one puff this big,
export const LOB_PUFF = 9;     // an ovarch's lob into several this big)
export const CLOUD_LIFE = 5;   // …each shrinking to nothing over this long
export const MAX_PUFFS = 64;   // a 5 s wake with two lunges in it is about 40 puffs, two spits 8, a lob's burst 7: room to spare

/** Out of a boss's acid (this cloud, an ovarch's stream) it clings to you for `time`, burning on at this `share` of the cloud's rate (see the world's stepCloud). */
export const CLING = Object.freeze({ time: 3, share: 1 / 3 });

/** How far a puff reaches now: its radius when laid, shrinking evenly to nothing at the end of its life. */
export const puffReach = (puff) => puff.radius * Math.max(0, 1 - puff.age / puff.life);

export function createCloud(max = MAX_PUFFS) {
  // serial counts the puffs laid into a slot, so a view can tell a new one from the one before it.
  const puffs = Array.from({ length: max }, (_, index) => ({ index, serial: 0, active: false, pos: new Vector3(), radius: 0, age: 0, life: CLOUD_LIFE }));
  let next = 0;           // the slot the next puff takes: the free one, or the oldest
  const last = new Vector3(); // where the path traced so far last laid a puff (or began)
  let tracing = false;

  const api = {
    max,
    activeCount: 0,
    /** A puff at `pos` (copied) of `radius` living `life`, in the next slot: the oldest goes when the cloud is full. Returns it. */
    lay(pos, radius, life = CLOUD_LIFE) {
      const p = puffs[next];
      next = (next + 1) % max;
      if (!p.active) api.activeCount++;
      p.active = true;
      p.serial++;
      p.pos.copy(pos);
      p.radius = radius;
      p.age = 0;
      p.life = life;
      return p;
    },
    /**
     * The path goes on to `pos`: a WAKE_PUFF every CLOUD_STEP along it from where the last was laid, however far it moved
     * this step. Its first point begins the path, and lays nothing.
     */
    trace(pos) {
      if (!tracing) {
        last.copy(pos);
        tracing = true;
        return;
      }
      for (let d = last.distanceTo(pos); d >= CLOUD_STEP; d -= CLOUD_STEP) api.lay(last.lerp(pos, CLOUD_STEP / d), WAKE_PUFF);
    },
    /** Every puff ages; those past their life are gone. */
    step(dt) {
      for (const p of puffs) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          api.activeCount--;
        }
      }
    },
    /** Whether a sphere at `pos` of `radius` reaches into any puff. */
    touches(pos, radius) {
      return api.touching(pos, radius) !== null;
    },
    /**
     * The first puff a sphere at `pos` of `radius` reaches into, or null; given `score`, the one of those it reaches
     * that scores highest, never one scoring 0 or less (a puff a dome stops, say).
     */
    touching(pos, radius, score = null) {
      let best = null, top = 0;
      for (const p of puffs) {
        if (!p.active || p.pos.distanceTo(pos) >= puffReach(p) + radius) continue;
        if (!score) return p;
        const v = score(p);
        if (v > top) { best = p; top = v; }
      }
      return best;
    },
    forEachActive(fn) {
      for (const p of puffs) if (p.active) fn(p);
    },
    /** Every puff gone, and the path ended: the next trace begins a new one. */
    clear() {
      for (const p of puffs) p.active = false;
      api.activeCount = 0;
      next = 0;
      tracing = false;
    },
  };
  return api;
}
