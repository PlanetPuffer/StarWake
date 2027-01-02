// What counts as your fire on a part that hardens (src/sim/parthold.js), each thing of yours held once; and where a hold begins anew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { multiplier } from '../src/sim/matchups.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { FADES } from '../src/sim/parthold.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { harden } from '../src/sim/staying.js';
import { arena, controls, DT } from './simkit.js';
import { baseSim } from './basefightkit.js';

const EIGHT = { number: 8, curve: 8, boss: null, stage: 'space', planet: false, hull: null, score: 0, slot: 0 }, AWAY = new Vector3(0, 0, -1);
const shipFor = (side) => shipStats({ ...startingProgress(0), side });
const bolt = (sim, pos, vel, damage, more) => sim.projectiles.spawn({ pos, vel, damage, owner: 'player', life: 1, radius: 0.6, ...more });

/** Your things that hurt: `at`, how far ahead of you the destroyer stands; `start(sim, ship)` sets it off, `each(sim)` is what you hold down. */
const YOURS = {
  'a shot': { at: 700, start: (sim, e) => bolt(sim, e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), new Vector3(0, -400, 0), 900) },
  'the splash of a blast that strikes nothing': { at: 700, start: (sim, e) => bolt(sim, e.flight.position.clone().add(new Vector3(-90, e.radius + 12, 0)), new Vector3(400, 0, 0), 1500, { near: 60 }) },
  'your drone': { at: 500, start: (sim) => sim.player.modules.push({ id: 'drone', active: 9, cooldown: 0, stats: { range: 3000, fireRate: 1, damage: 900 } }), each: (sim, e) => { sim.player.target = e; return {}; } },
  'your ram': { at: 190, kind: ITEMS.ramprow.damageKind, // (what its kind is worth on a ship this size counts after the hold)
    loadout: { abilities: { hegemony: { id: 'ramprow', level: 3 } } }, each: (sim, e, i) => ({ ability: i === 2, boost: true, throttle: 1 }) },
};

/** What `way` takes off a destroyer with its first blow, its hull hardening (`held`) or not, and the record it left. */
function blow({ at, loadout, start, each }, held) {
  const sim = arena(loadout, {}, 5, { sector: EIGHT, ship: shipFor('hegemony') }), { player } = sim;
  const e = sim.spawnEnemy('destroyercompact', player.flight.position.clone().addScaledVector(AWAY, at), undefined, 3, { side: 'compact' });
  const was = { ...e.dmg.staying, spare: 0 };
  Object.assign(e.dmg, { shield: 0, staying: held ? { ...was } : null });
  start?.(sim, e);
  for (let i = 0; i < 240 && e.dmg.hull === e.dmg.hullMax; i++) {
    e.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, each?.(sim, e, i)));
    e.dmg.shield = 0;
    if (held && e.dmg.hull === e.dmg.hullMax) Object.assign(e.dmg.staying, was); // nothing of its free share comes back meanwhile
  }
  return { did: e.dmg.hullMax - e.dmg.hull, was, now: e.dmg.staying, cls: e.class };
}

for (const [name, way] of Object.entries(YOURS)) {
  test(`${name} is held as your fire, and once`, () => {
    const { did: bare, cls } = blow(way, false), { did, was, now } = blow(way, true), worth = multiplier(way.kind, cls), once = worth * harden({ ...was }, bare / worth);
    assert.ok(bare > 0 && once < 0.97 * bare, `${bare} ${once}`);
    assert.ok(Math.abs(did / once - 1) < 0.01, `${did} of ${bare}, once held ${once}`);
    assert.ok(now.heat > 0.9 * bare / worth, `it heats by the whole blow: ${now.heat}`);
  });
}

test('your own side\'s destroyer never hardens under you: your shot passes it, and what an enemy lands on it is whole', () => {
  const hit = (owner, held) => {
    const sim = arena({}, {}, 5, { sector: EIGHT, ship: shipFor('hegemony') });
    const e = sim.spawnEnemy('destroyerhegemony', sim.player.flight.position.clone().addScaledVector(AWAY, 700), undefined, 3, { side: 'hegemony' });
    assert.ok(e.friendly);
    e.dmg.shield = 0;
    if (!held) e.dmg.staying = null;
    YOURS['a shot'].start(sim, e);
    sim.projectiles.forEachActive((b) => Object.assign(b, { owner, side: owner === 'enemy' ? 'compact' : null }));
    for (let i = 0; i < 30; i++) { sim.step(DT, controls(sim)); e.dmg.shield = 0; }
    return [e.dmg.hullMax - e.dmg.hull, e.dmg.staying?.heat ?? 0];
  };
  assert.deepEqual(hit('player', true), [0, 0]);
  const [bare] = hit('enemy', false), [did, heat] = hit('enemy', true);
  assert.ok(bare > 0 && did === bare && heat === 0, `${did} of ${bare}, ${heat}`);
});

test('flying for the Bloom, either navy\'s parts harden for you', () => {
  const ship = shipStats(mergeProgress({ side: 'bloom' }, 0)), sim = createSim({ seed: 3, sector: EIGHT, environment: 'belt', ship });
  for (const side of ['hegemony', 'compact']) {
    const e = sim.spawnEnemy(`destroyer${side}`, sim.player.flight.position.clone().addScaledVector(AWAY, 900), undefined, 3, { side });
    assert.ok(!e.friendly && e.dmg.staying.full === e.dmg.hullMax, side);
  }
  const { parts } = sim.callCruiser('bombard', AWAY);
  assert.ok(parts.some((p) => p.dmg.staying) && !parts.some((p) => p.friendly));
});

test('a hold is the fight\'s own: no run carries it to the next leg, so no save does, and the next leg\'s ships come cool', () => {
  let run = { ...createRun(3, [], 'fighter', 'hegemony'), sector: 8 };
  const destroyer = (sim) => sim.spawnEnemy('destroyercompact', sim.player.flight.position.clone().addScaledVector(AWAY, 900), undefined, 3, { side: 'compact' });
  const sim = createSim(sectorOptions(run)), hot = destroyer(sim);
  harden(hot.dmg.staying, hot.dmg.hullMax);
  run = foldLeg(run, sim, 'space');
  assert.doesNotMatch(JSON.stringify(run), /staying|"heat"|"knee"/);
  const { staying, hullMax } = destroyer(createSim(sectorOptions(JSON.parse(JSON.stringify(run))))).dmg;
  assert.ok(staying.heat === 0 && staying.full === hullMax && staying.spare > 0);
});

test('at your own base the run\'s sector counts, on the ground and over it', () => {
  for (const above of [false, true]) {
    for (const [sector, weight] of [[FADES.none, null], [5, 2 / 3], [8, 1]]) {
      const sim = baseSim({ above, sector, by: 'compact', side: 'hegemony' });
      const { staying } = sim.spawnEnemy('destroyercompact', sim.player.flight.position.clone().add(new Vector3(0, 300, -900)), undefined, 3, { side: 'compact' }).dmg;
      assert.equal(staying?.weight.toFixed(3) ?? null, weight?.toFixed(3) ?? null, `${above} ${sector}`);
    }
  }
});
