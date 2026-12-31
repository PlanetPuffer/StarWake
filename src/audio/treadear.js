// What is heard of the Bloom's shield walkers as they walk (render/bulwarks.js): of the walls that come down in one frame the nearest alone, near by only, and never so often that it patters.
const NEAR = 190, GAP = 0.45; // units; s from one to the next, however many walk

/** `heard` is createHearing's. `listen(trodden, sim)`, every frame: `trodden`, where walls have come down since the last, which it empties. */
export function createTreadEar(audio, heard) {
  let last = null, next = 0;
  return {
    listen(trodden, sim) {
      if (sim !== last) { last = sim; next = 0; }
      let nearest = null, off = NEAR;
      for (const p of trodden) { const far = p.distanceTo(sim.player.flight.position); if (far < off) { nearest = p; off = far; } }
      trodden.length = 0;
      if (!nearest || sim.time < next) return;
      next = sim.time + GAP;
      audio.wallTreads(heard(nearest));
    },
  };
}
