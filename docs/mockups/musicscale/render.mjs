// Renders each instrument to a stem, in the hall but without its tail. Dear: some minutes, two instruments at a time.
//   node docs/mockups/musicscale/render.mjs <folder> [instrument,instrument] [--notes <folder of recorded notes>] [--score loops.mjs]
// A score may bring `players` of its own. <folder>/<instrument>.f32: near left, near right and what goes to the tail, one after the other. Then mix.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { RATE } from './dsp.mjs';

// How much of each comes straight, the rest is the room: the far ones are mostly room.
const DRY = { farHorn: 0.3, choir: 0.35, voices: 0.4, organ: 0.5, horns: 0.6, trombones: 0.75, tubas: 0.75, violins: 0.85, violas: 0.85, cellos: 1, basses: 1, drums: 0.9, metal: 0.6, tick: 1, drone: 1, floor: 1.3, pulse: 1.2, air: 1, harp: 0.7 };

if (isMainThread) {
  const args = process.argv.slice(2), score = args.includes('--score') ? args.splice(args.indexOf('--score'), 2)[1] : 'score.mjs', notes = args.includes('--notes') ? args.splice(args.indexOf('--notes'), 2)[1] : null, [out, only] = args;
  mkdirSync(out, { recursive: true });
  const jobs = only ? only.split(',') : Object.keys((await import(`./${score}`)).parts()), begun = Date.now();
  const next = () => {
    const name = jobs.shift();
    if (!name) return;
    const at = Date.now(), w = new Worker(fileURLToPath(import.meta.url), { workerData: { name, out, notes, score } });
    w.on('message', () => { console.log(name, ((Date.now() - at) / 1000).toFixed(1), 's'); next(); });
    w.on('error', (e) => { console.error(name, e); process.exitCode = 1; next(); });
  };
  for (let i = 0; i < 2; i++) next();
  process.on('exit', () => console.log('in all', ((Date.now() - begun) / 1000).toFixed(0), 's'));
} else {
  const { name, out, notes, score } = workerData, { LENGTH, parts, players, NEAR = {} } = await import(`./${score}`), length = LENGTH * RATE, player = name.split('.').at(-1);
  const band = { ...await import('./blown.mjs'), ...await import('./bowed.mjs'), ...await import('./struck.mjs'), ...await import('./wind.mjs'), ...await import('./plucked.mjs'), ...(notes ? (await import('./recorded.mjs')).recorded(notes) : {}), ...players };
  const { seated } = await import('./hall.mjs');
  const { near, far } = seated(band[player](parts()[name], length), length, { dry: NEAR[name] ?? DRY[player], seed: name.length });
  for (const part of [...near, far]) for (let i = 0; i < length; i += 997) if (!Number.isFinite(part[i])) throw new Error(`${name} is broken at ${i / RATE} s`);
  writeFileSync(`${out}/${name}.f32`, Buffer.concat([...near, far].map((b) => Buffer.from(b.buffer))));
  parentPort.postMessage('done');
}
