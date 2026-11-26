// Times two terrains' height samples against each other. The runs go in pairs, one sweep of each back to back, so
// both of a pair see the same load when the suite runs its files in parallel; the ratio is the median pair's, so a
// burst that slows one sweep moves it little.
const sweep = (t) => {
  const t0 = performance.now();
  let sum = 0;
  for (let k = 0; k < 40000; k++) sum += t.heightAt(((k * 97) % 4000) - 2000, ((k * 61) % 4000) - 2000);
  if (!Number.isFinite(sum)) throw new Error('not finite');
  return performance.now() - t0;
};

export function sampleRatio(base, over, pairs = 9) {
  const ratios = [];
  for (let k = 0; k < pairs; k++) {
    const b = sweep(base);
    ratios.push(sweep(over) / b);
  }
  return ratios.sort((p, q) => p - q)[pairs >> 1];
}
