// How ships get about among the great pieces of the rogues' space (gen/roguespace.js), beside a wreck field: a squadron
// sector flown there by a scripted pilot, and of every ship in it how long it sat still, how long it was inside something
// solid, its crashes a minute, and how often one flew through a ring. `shore`: over the rogues' planet (gen/shore.js). For a change to the pieces' solids or to how ships steer.
//   node tests/tools/amongwrecks.mjs [--skies rogue,wrecks,shore] [--seeds 6] [--sectors 4,9] [--seconds 60] [--side compact]
import { DT } from '../simkit.js';
import { PILOTS, roundPieces, squadronSim } from '../handskit.js';
import { surfacePilot, surfaceSim } from '../surfacekit.js';
import { arriving } from '../../src/sim/hyperspace.js';
import { ROLE_STATS } from '../../src/sim/ai.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const STILL = 4, STUCK_IN = 12; // seconds, and how far a ship moves in them at the least if it is not stuck

/** One sector flown `seconds`: `{ ships, minutes (flown by all of them), stuck, inside, crashes, stuckWho }`; "still" are also what sits still by nature: a barbshell, a feeding scavenger. */
function amongWrecks({ sky = 'rogue', seed = 1, number = 8, side = 'compact', seconds = 60, hands = 'average', wing = 4 }) {
  const shore = sky === 'shore', sim = shore ? surfaceSim({ biome: 'shore', side, number, seed, wing: true }) : squadronSim({ side, number, seed, sky, wing }), fly = (shore ? surfacePilot : (h, s) => roundPieces(PILOTS[h](s)))(hands, seed), was = new Map(), near = [];
  const out = { ships: 0, minutes: 0, stuck: 0, inside: 0, deepest: 0, crashes: 0, stuckWho: [], rings: 0 };
  const rings = (sim.plan.litter?.ships ?? []).flatMap((s) => s.pieces.filter((p) => /slice|cage/.test(p.name)));
  const inRing = new Set();
  for (let i = 0; i < seconds / DT && !sim.cleared; i++) {
    const speeds = new Map([sim.player, ...sim.wing, ...sim.enemies].map((s) => [s, s.flight.velocity.length()]));
    sim.step(DT, fly(sim));
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.drainEvents();
    for (const s of [sim.player, ...sim.wing, ...sim.enemies]) {
      if (!s.alive || arriving(s) || s.grounded || s.mount || ROLE_STATS[s.role]?.moored) continue;
      out.minutes += DT / 60;
      const at = s.flight.position;
      if ((speeds.get(s) ?? 0) - s.flight.velocity.length() > 40) out.crashes++;
      near.length = 0;
      let deep = 0;
      for (const o of sim.obstacleGrid.query(at, 1, near)) if (o.alive && !o.box) deep = Math.max(deep, o.radius - o.pos.distanceTo(at));
      if (deep > 1) { out.inside += DT; out.deepest = Math.max(out.deepest, deep); }
      for (const r of rings) if (Math.hypot(at.x - r.pos[0], at.y - r.pos[1], at.z - r.pos[2]) < 45 && !inRing.has(`${s.id} ${rings.indexOf(r)}`)) { inRing.add(`${s.id} ${rings.indexOf(r)}`); out.rings++; }
      const seen = was.get(s) ?? { ships: out.ships++, from: at.clone(), since: sim.time };
      if (at.distanceTo(seen.from) > STUCK_IN) { seen.from.copy(at); seen.since = sim.time; }
      if (sim.time - seen.since > STILL) { if (!seen.told) { seen.told = true; out.stuckWho.push(`${s === sim.player ? 'you' : s.role ?? 'mate'} at ${at.toArray().map(Math.round)} speed ${s.flight.velocity.length().toFixed(0)}`); } out.stuck += DT; }
      was.set(s, seen);
    }
  }
  return out;
}

await holdSlot();
for (const sky of opt('skies', 'rogue,wrecks').split(',')) for (const number of opt('sectors', '4,9').split(',').map(Number)) {
  const all = Array.from({ length: +opt('seeds', 6) }, (_, i) => amongWrecks({ sky, seed: i + 1, number, side: opt('side', 'compact'), seconds: +opt('seconds', 60) }));
  const sum = (k) => all.reduce((n, a) => n + a[k], 0), minutes = sum('minutes');
  console.log(`${sky} ${number}: ${sum('ships')} ships, ${minutes.toFixed(0)} ship minutes; still ${sum('stuck').toFixed(1)} s; inside a piece ${sum('inside').toFixed(2)} s, ${Math.max(...all.map((a) => a.deepest)).toFixed(1)} deep; ${(sum('crashes') / minutes).toFixed(2)} crashes a minute; ${sum('rings')} times through a ring`);
  for (const who of all.flatMap((a, i) => a.stuckWho.map((w) => `  seed ${i + 1}: ${w}`)).slice(0, 12)) console.log(who);
}
