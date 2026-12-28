// No frame of a capital ship's death is held up by drawing its pieces: they are drawn a little each frame before it breaks. A stopwatch on single frames
// (docs/superpowers/specs/2026-12-24-capital-look-design.md, "Its death, moment by moment"), so a timing test, run alone; what the deaths do is in
// bastiondeath.test.js and talondeath.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { AWAY, beside, shoot, shown } = await import('./deathkit.js');
const { BREAKUP_TIME } = await import('../src/sim/capitalbreak.js');
const { raidSector, watch } = await import('./capitalkit.js');
const { DT } = await import('./simkit.js');
const { held } = await import('./benchkit.js');

for (const [name, side, pieces] of [['the Bastion', 'hegemony', 5], ['the Talon', 'compact', 6]]) test(`${name}, done for in one go: all ${pieces} of its pieces are drawn before it splits, a little each frame, so the break holds no frame up`, () => {
  const sim = raidSector(3, 8, side);
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap);
  view.step(0.5, AWAY);
  sim.skipWave();
  view.step(2, AWAY);
  sim.finisher.finish();
  let slowest = 0, at = 0;
  for (let t = 0; t < BREAKUP_TIME + 0.3; t += DT) {
    const was = performance.now();
    view.step(DT, AWAY);
    if (view.sections().length && !at) at = performance.now() - was;
    else if (!at) slowest = Math.max(slowest, performance.now() - was);
  }
  assert.equal(view.sections().length, pieces);
  assert.ok(at > 0, 'it split');
  held(`the frame ${name} splits in (ms)`, at, 2 * slowest + 5, `the slowest before it ${slowest.toFixed(1)}`);
});

for (const [open, when] of [[9, 'once its finisher lies open'], [0.5, 'at once as it opens, its guns still sagging']]) test(`the Talon's shells are drawn ${when}, a little each frame, so one torn loose holds no frame up either`, () => {
  const sim = raidSector(3, 8, 'compact');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap), took = [];
  const timed = (at) => { const was = performance.now(); view.step(DT, at); return performance.now() - was; };
  view.step(0.5, AWAY);
  sim.skipWave();
  view.step(2 * DT, AWAY);
  let slowest = 0;
  for (let t = 0; t < open; t += DT) slowest = Math.max(slowest, timed(AWAY));
  for (const i of [0, 1, 2]) {
    view.step(0.5, beside(i));
    shoot(sim, i);
    for (let k = 0; k < 3; k++) {
      const had = view.sections().length, ms = timed(beside(i));
      if (view.sections().length > had) took.push(ms);
    }
  }
  assert.equal(took.length, 3);
  held(`a frame a shell comes away in, ${when} (ms)`, Math.max(...took), 2 * slowest + 5, `${took.map((t) => t.toFixed(1)).join(', ')} ms, the slowest before them ${slowest.toFixed(1)}`);
});
