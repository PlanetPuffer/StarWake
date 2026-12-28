// What your capital's turrets land on the waves in a squadron sector, the figure curvekit.js COVER_LANDED takes (and
// src/sim/yourcapital.js COVER_EVERY is tuned to hold): bolts landed a second, by design. A wing of three launched from
// it, both playable sides, sectors 4, 8 and 12, defence and attack, five seeds each, 90 s of the wave phase, the pilot
// holding still at its start. Also the bolts fired a second.
//
//   node tests/tools/coverlanded.mjs [--src <folder>] [--seeds n] [--levels '{"defences":2}'] [--still]
//
// With no hand on its throttle that pilot drifts at cruise into its own capital, 450 ahead, and where the hull throws or holds
// it decides how much of the fight comes near the guns; `--still` brakes it, for two shapes of hull to be compared (the
// model's COVER_LANDED is measured without).
//
// `--src` is another checkout's `src`, to compare; `--levels`, your capital's improvements (its gun platforms: PLATFORMS_LANDED). About a minute.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, otherwise) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : otherwise; };
const src = resolve(opt('--src', join(import.meta.dirname, '../../src'))), seeds = Number(opt('--seeds', 5));
const levels = JSON.parse(opt('--levels', '{}')), hand = args.includes('--still') ? { throttle: -1 } : {};
const load = (path) => import(pathToFileURL(join(src, path)));
const { createRun, sectorOptions } = await load('sim/run.js');
const { capitalPerks } = await load('sim/capitalstate.js');
const { createSim } = await load('sim/world.js');
const { shipStats, startingProgress } = await load('sim/progress.js');
const { controls, DT } = await import(pathToFileURL(join(import.meta.dirname, '../simkit.js')));

for (const [side, design] of [['compact', 'meridian'], ['hegemony', 'bastion']]) {
  let fired = 0, landed = 0, seconds = 0;
  for (const role of ['defence', 'attack']) {
    const territory = { kind: role === 'defence' ? 'yours' : 'rival', sides: [side === 'compact' ? 'hegemony' : 'compact'] };
    for (const number of [4, 8, 12]) {
      for (let seed = 1; seed <= seeds; seed++) {
        const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory, mix: { kind: 'squadron', role, wing: 3, capital: design } };
        const options = sectorOptions(run);
        const sim = createSim({ ...options, sector: { ...options.sector, yours: capitalPerks({ broken: [], levels }) }, ship: shipStats({ ...startingProgress(seed), side }) });
        sim.invincible = true;
        const bolts = new Map(); // a cover bolt in flight: what it had hit
        let waved = 0;
        for (let t = 0; t < 180 && waved < 90; t += DT) {
          const wave = sim.phase === 'wave';
          sim.step(DT, controls(sim, hand));
          for (const e of sim.drainEvents()) if (wave && e.type === 'shot' && e.owner === 'cover') fired++;
          sim.projectiles.forEachActive((b) => { if (b.owner === 'cover' && !bolts.has(b)) bolts.set(b, 0); });
          for (const [b, was] of bolts) {
            if (b.hits.length > was) { if (wave) landed++; bolts.set(b, b.hits.length); }
            if (!b.active) bolts.delete(b);
          }
          if (wave) waved += DT;
        }
        seconds += waved;
      }
    }
  }
  console.log(`${design.padEnd(9)} fired ${(fired / seconds).toFixed(2)}/s  landed ${(landed / seconds).toFixed(3)}/s  (${seconds.toFixed(0)} s of waves)`);
}

// The Hive-ark's, in a Bloom pilot's home sector (a brood of two beside them, attacked by each navy): its cover, and its
// skimmers' bolts with what each does before the hull it hits (curvekit.js HIVE_SKIMMERS).
{
  const brood = [
    { id: 'a', name: 'A', kind: 'skimmer', stage: 'grown', temperament: 'loyal', look: 11 },
    { id: 'b', name: 'B', kind: 'veilwing', stage: 'grown', temperament: 'loyal', look: 12 },
  ];
  let fired = 0, landed = 0, spat = 0, dealt = 0, seconds = 0;
  for (const attacker of ['compact', 'hegemony']) {
    for (const number of [4, 8, 12]) {
      for (let seed = 1; seed <= seeds; seed++) {
        const run = { ...createRun(seed, [], 'wayfarer', 'bloom'), sector: number, planet: false, twist: null, territory: { kind: 'yours', sides: [attacker] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' } };
        const options = sectorOptions(run);
        const sim = createSim({ ...options, sector: { ...options.sector, brood }, ship: shipStats({ ...startingProgress(seed), side: 'bloom' }) });
        sim.invincible = true;
        const bolts = new Map();
        let waved = 0;
        const sent = new Set();
        for (let t = 0; t < 180 && waved < 90; t += DT) {
          const wave = sim.phase === 'wave';
          sim.step(DT, controls(sim));
          for (const e of sim.drainEvents()) if (wave && e.type === 'shot' && e.owner === 'cover') fired++;
          for (const e of sim.enemies) if (e.keeps) sent.add(e.id);
          sim.projectiles.forEachActive((b) => { if ((b.owner === 'cover' || sent.has(b.source)) && !bolts.has(b)) bolts.set(b, 0); });
          for (const [b, was] of bolts) {
            if (b.hits.length > was) {
              if (wave && b.owner === 'cover') landed++;
              else if (wave) { spat++; dealt += b.damage; }
              bolts.set(b, b.hits.length);
            }
            if (!b.active) bolts.delete(b);
          }
          if (wave) waved += DT;
        }
        seconds += waved;
      }
    }
  }
  console.log(`hiveark   fired ${(fired / seconds).toFixed(2)}/s  landed ${(landed / seconds).toFixed(3)}/s  skimmers landed ${(spat / seconds).toFixed(3)}/s at ${(dealt / Math.max(1, spat)).toFixed(2)} a bolt  (${seconds.toFixed(0)} s of waves)`);
}
