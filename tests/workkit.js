// What a height sample costs, counted rather than timed. A wall-clock ratio of two terrains swings by 15% or more
// while the suite runs its files in parallel, so the terrain cost tests count the work a sample does past the
// ground's own noise instead, and bound it. The bounds come from what each piece of work was measured to cost
// against a noise octave (the ground is 7 to 12 octaves a sample in the biomes with overlays: SHAPES in terrain.js),
// unloaded, on the bench machine:
// - a pad test (a distance, maybe a blend): 0.27 of an octave;
// - a crater test inside a crater field: 0.2;
// - the river's meander, where a sample is inside its band: 2.8.
// So, for instance, half a pad test a sample costs a 7-octave ground under 2%, and the meander on 40% of samples 16%.

/** The points a sweep samples: 40,000 spread over the arena and a little past it. */
const SAMPLES = 40000;
const point = (k) => [((k * 97) % 4000) - 2000, ((k * 61) % 4000) - 2000];

/** How many times `count` goes up a height sample, on average, over the sweep's points of `heightAt`. */
export function perSample(heightAt, count) {
  const before = count();
  for (let k = 0; k < SAMPLES; k++) heightAt(...point(k));
  return (count() - before) / SAMPLES;
}

/**
 * Copies of `items` that count each read of their `key` in `tally.n`. A height sample reads a pad's or a crater's
 * `x` once for each it tests, so this counts the tests.
 */
export function counted(items, key, tally) {
  return items.map((item) => {
    const copy = { ...item };
    Object.defineProperty(copy, key, { get() { tally.n++; return item[key]; }, enumerable: true });
    return copy;
  });
}
