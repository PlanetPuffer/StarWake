// What a Ricochet slug really lands (the new primaries design, §3 and "Built: PR 3"), in the sim: how often a bounce
// finds a second ship in still packs of 1, 2, 4 and 6 and in a squadron sector's waves flown by scripted hands
// (tests/handskit.js), for the model's BOUNCE_FINDS (src/sim/guns.js); and whether a dead-on aim hits what it points
// at, by distance. tests/ricochetsim.test.js holds the rules.
//
//   node tests/tools/ricochet.mjs ['<overrides>'] [--packs n] [--seeds n] [--seconds 90] [--sectors 4,8,12] [packs|fights|range]
//
// The first argument overrides the gun's numbers in memory, `<part>.<stat>` (`{"base.bounceCone":60}`).
import { Vector3 } from 'three';
import { createRng } from '../../src/core/rng.js';
import { ITEMS } from '../../src/sim/arsenal.js';
import { createPrimary } from '../../src/sim/guns.js';
import { PILOTS, squadronSim } from '../handskit.js';
import { DT, arena, controls, landed } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => {
  const i = args.indexOf(name);
  return i < 0 ? or : args.splice(i, 2)[1];
};
const packs = Number(option('--packs', 150)), seeds = Number(option('--seeds', 6)), seconds = Number(option('--seconds', 90));
const sectors = option('--sectors', '4,8,12').split(',').map(Number);
if (args[0]?.startsWith('{')) for (const [k, v] of Object.entries(JSON.parse(args.shift()))) {
  const [part, key] = k.split('.');
  ITEMS.ricochet[part][key] = v;
}
const only = args[0];

/** A dart held at `at`, stunned, with no shield and a deep hull. */
function held(sim, at) {
  const e = landed(sim.spawnEnemy('dart', at.clone()));
  e.stun = 1e6;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.dmg.shield = e.dmg.shieldMax = 0;
  return { e, at };
}

/** One slug fired dead on at the nearest of `spots` (offsets from you, -Z ahead) held still: ships hurt, and bounces that found one. */
function volley(spots) {
  const sim = arena({ primary: { id: 'ricochet', level: 1 } });
  const f = sim.player.flight, from = f.position.clone();
  const pack = spots.map((s) => held(sim, from.clone().add(s)));
  const aimed = pack.reduce((a, b) => (b.at.distanceTo(from) < a.at.distanceTo(from) ? b : a));
  const facing = f.quaternion.clone().setFromUnitVectors(new Vector3(0, 0, -1), aimed.at.clone().sub(from).normalize());
  let bounces = 0, found = 0;
  for (let i = 0; i < 90; i++) {
    for (const { e, at } of pack) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); }
    f.quaternion.copy(facing); f.position.copy(from); f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { fire: i === 0 }));
    for (const ev of sim.drainEvents()) if (ev.type === 'ricochet') { bounces++; if (ev.found) found++; }
  }
  return { hurt: pack.filter(({ e }) => e.dmg.hull < 1e6).length, bounces, found };
}

if (!only || only === 'packs') {
  console.log('still packs, one slug dead on at the nearest (level 1, one bounce):');
  for (const [ships, across] of [[1, 0], [2, 200], [4, 250], [6, 300]]) {
    const rng = createRng(7).fork(`pack${ships}`);
    let hit = 0, second = 0;
    for (let k = 0; k < packs; k++) {
      const { hurt } = volley(Array.from({ length: ships }, () => new Vector3(rng.range(-across, across) / 2, rng.range(-across, across) / 6, -200 + rng.range(-across, across) / 2)));
      if (hurt) hit++;
      if (hurt > 1) second++;
    }
    console.log(`  ${ships} ships within ${across}: hit ${hit}/${packs}, a second ship ${(second / Math.max(1, hit)).toFixed(2)}`);
  }
}

if (!only || only === 'range') {
  console.log('one still dart dead on, by distance (slugs that hit of 20, from alternate guns):');
  const out = [];
  for (const d of [100, 200, 400, 800]) {
    let hit = 0;
    for (let k = 0; k < 20; k++) hit += volley([new Vector3(0, 0, -d)]).hurt;
    out.push(`${d}: ${hit}/20`);
  }
  console.log(`  ${out.join(', ')}`);
}

/** A squadron attack of three in `sector` flown by `hands` on the gun at `level`: what each slug did. */
function fight(side, number, hands, seed) {
  const level = hands === 'good' ? 5 : 3;
  const sim = squadronSim({ side, number, wing: 3, level, seed });
  sim.player.primary = createPrimary('ricochet', level);
  const fly = PILOTS[hands](seed), p = sim.player;
  const tally = { slugs: 0, hit: 0, second: 0, third: 0, bounces: 0, found: 0 };
  const kill = sim.projectiles.kill;
  sim.projectiles.kill = (s, at) => { // every slug ends here: what it struck is read as it does
    if (s.active && s.kind === 'ricochet' && s.owner === 'player') {
      tally.slugs++;
      if (s.hits.length > 0) tally.hit++;
      if (s.hits.length > 1) tally.second++;
      if (s.hits.length > 2) tally.third++;
    }
    kill(s, at);
  };
  for (let i = 0; i < Math.round(seconds / DT) && !sim.cleared; i++) {
    sim.step(DT, fly(sim));
    p.dmg.hull = p.dmg.hullMax;
    for (const ev of sim.drainEvents()) if (ev.type === 'ricochet' && ev.owner === 'player') { tally.bounces++; if (ev.found) tally.found++; }
  }
  return tally;
}

if (!only || only === 'fights') {
  for (const hands of ['average', 'good']) {
    const all = {};
    for (const side of ['compact', 'hegemony']) for (const number of sectors) for (let seed = 1; seed <= seeds; seed++) {
      for (const [k, v] of Object.entries(fight(side, number, hands, seed))) all[k] = (all[k] ?? 0) + v;
    }
    console.log(`${hands} hands, squadron attacks of 3 at sectors ${sectors}: ${all.slugs} slugs, ${(all.hit / all.slugs).toFixed(2)} hit a ship; of the bounces off anything ${(all.found / all.bounces).toFixed(2)} had a foe to go to; of the slugs that hit, a second ship ${(all.second / all.hit).toFixed(2)}, a third ${(all.third / all.hit).toFixed(2)}`);
  }
}
