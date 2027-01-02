#!/usr/bin/env node
// Whole missions flown by scripted hands over a laid out land (src/gen/places/) and over the same biome's ground without it:
// whether each ends, how often the ships in it strike what stands and the ground, how many die of it, who stays stuck, and
// whether the dropships come down and the walker and the sky fortress go on.
//
//   node tests/tools/landflights.mjs [--kinds open,navy,bloom,field,wing,push,hold,walker,fort] [--seeds 1,2,3,4,5,9] [--lands new,today] [--cap 400] [--rows]
//
// Of each kind and land: the minutes flown, then strikes a minute (`solid`: what stands, for good, `built`: of it, the land's own; `ground`) of the enemy's fliers,
// of your side's, and of the great hulls of either; `died`: of a strike, within a third of a second; `stuck`: in touch with what stands for over 6 s on end.
import { planLava } from '../../src/gen/places/lava.js';
import { holdSlot } from '../../scripts/test-slots.mjs';
import { flySurface, surfacePilot } from '../surfacekit.js';
import { warSim } from '../groundwarkit.js';
import { DT } from '../simkit.js';

await holdSlot();
const args = process.argv.slice(2), value = (name, or) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : or);
const seeds = value('seeds', '1,2,3,4,5,9').split(',').map(Number), cap = Number(value('cap', 400)), rows = args.includes('--rows');
const KINDS = {
  open: {}, navy: { held: 'rival1' }, bloom: { held: 'rival2' }, field: { airfield: true }, wing: { wing: true }, walker: { walker: 'siege' }, fort: { walker: 'fort' },
  push: { war: { role: 'push' } }, hold: { war: { role: 'defend', walker: true, sector: 12 } },
};
const TOUCH = 0.8, NEAR = 1.5, LONG = 6; // (ships ride the ground and what stands at so much of their radius; in touch so near)
const GREAT = (e) => Boolean(e.hull) || e.radius > 20;

/** What `see(sim)`, called after every step, has counted of strikes, by who. */
function watch() {
  const who = () => ({ solid: 0, built: 0, ground: 0, died: 0, stuck: 0 }), out = { foes: who(), yours: who(), great: who(), names: {}, drops: 0, landed: 0 }, by = new Map(), near = [], seen = new Set(), drops = new Map();
  let built = null;
  return {
    out,
    see(sim) {
      built ??= new Set(sim.countryWorks.map((w) => w.plan));
      for (const e of sim.enemies) if (e.role === 'dropship') { const low = e.flight.position.y - sim.terrain.surfaceAt(e.flight.position.x, e.flight.position.z) < e.radius + 15; if (!drops.has(e)) { drops.set(e, false); out.drops++; } if (low && !drops.get(e)) { drops.set(e, true); out.landed++; } }
      for (const e of [...sim.enemies, ...sim.wing]) {
        if (e.grounded || e.mount || e.driven || seen.has(e) || e === sim.player) continue;
        const k = by.get(e) ?? { solid: false, ground: false, at: -9, since: null, long: false }, n = GREAT(e) ? out.great : sim.wing.includes(e) || e.friendly ? out.yours : out.foes;
        by.set(e, k);
        if (!e.alive) { seen.add(e); if (sim.time - k.at < 0.33) { n.died++; out.names[`${e.role ?? 'mate'} died`] = (out.names[`${e.role ?? 'mate'} died`] ?? 0) + 1; } continue; }
        const p = e.flight.position, r = e.radius * TOUCH + NEAR;
        near.length = 0;
        sim.obstacleGrid.query(p, r, near);
        const hit = near.find((o) => o.hp === Infinity && !o.box && o.alive !== false && o.pos.distanceTo(p) < o.radius + r), low = p.y - sim.terrain.surfaceAt(p.x, p.z) < r;
        if (hit && !k.solid) { n.solid++; if (sim.countryWorks.some((w) => w.plan === hit.whole?.plan || w === hit.whole || w.moving === hit.whole)) { n.built++; const name = `${e.role ?? 'mate'} built`; out.names[name] = (out.names[name] ?? 0) + 1; } }
        if (low && !k.ground) n.ground++;
        if (hit || low) k.at = sim.time;
        k.since = hit ? k.since ?? sim.time : null;
        if (k.since !== null && sim.time - k.since > LONG && !k.long) { k.long = true; n.stuck++; out.names[`${e.role ?? 'mate'} stuck`] = (out.names[`${e.role ?? 'mate'} stuck`] ?? 0) + 1; }
        k.solid = Boolean(hit); k.ground = low;
      }
    },
  };
}

function war(country, seed, { role, walker = false, sector = 6 }, see) {
  const sim = warSim({ seed, sector, role, walker, biome: 'lava', country }), pilot = surfacePilot('average', seed, { wants: (e) => e.grounded && e.alive && !e.friendly }), p = sim.player;
  let gone = 0;
  const from = sim.walker?.ship.flight.position.clone() ?? null;
  for (; sim.time < cap && !sim.cleared && !sim.objective?.done;) { p.dmg.hull = p.dmg.hullMax; if (!p.alive) { p.alive = true; p.flight.position.y += 120; } sim.step(DT, pilot(sim)); sim.drainEvents(); see(sim); }
  if (from) gone = sim.walker.ship.flight.position.distanceTo(from);
  return { sim, time: sim.time, done: Boolean(sim.cleared || sim.objective?.done), walked: gone };
}

for (const kind of value('kinds', Object.keys(KINDS).join(',')).split(',')) for (const land of value('lands', 'new,today').split(',')) {
  const sum = { min: 0, ended: 0, crashes: 0, foes: {}, yours: {}, great: {}, names: {}, drops: 0, landed: 0, walked: [] };
  for (const seed of seeds) {
    const country = land === 'new' ? planLava(seed) : null, w = watch(), { war: fight, ...with_ } = KINDS[kind];
    let from = null, walked = 0;
    const each = (sim) => { w.see(sim); const g = (sim.walker ?? sim.fort)?.ship?.flight.position; if (g) { from ??= g.clone(); walked = Math.max(walked, g.distanceTo(from)); } };
    const f = fight ? war(country, seed, fight, w.see) : flySurface({ biome: 'lava', seed, country, cap, each, ...with_ });
    walked = f.walked ?? walked;
    sum.min += f.time / 60; sum.ended += f.done ? 1 : 0; sum.crashes += f.crashes ?? 0; sum.drops += w.out.drops; sum.landed += w.out.landed; sum.walked.push(Math.round(walked));
    for (const k of ['foes', 'yours', 'great', 'names']) for (const [a, n] of Object.entries(w.out[k])) sum[k][a] = (sum[k][a] ?? 0) + n;
    if (rows) console.log(`  ${kind} ${land} ${seed} ${f.time.toFixed(0)} s ${f.done ? 'ended' : `left ${f.sim.objective?.left}`} ${JSON.stringify(w.out.names)}`);
  }
  const a = (o) => `solid ${(o.solid / sum.min).toFixed(2)} built ${(o.built / sum.min).toFixed(2)} ground ${(o.ground / sum.min).toFixed(2)} died ${o.died} stuck ${o.stuck}`;
  console.log(`${kind} ${land}: ended ${sum.ended}/${seeds.length}, ${sum.min.toFixed(1)} min, you crashed ${sum.crashes} | foes ${a(sum.foes)} | yours ${a(sum.yours)} | great ${a(sum.great)} | dropships ${sum.drops}, set down ${sum.landed} | went ${sum.walked.join(' ')}\n   ${JSON.stringify(sum.names)}`);
}
