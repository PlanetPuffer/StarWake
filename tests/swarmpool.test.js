// The Swarm in the runs (docs/superpowers/specs/2026-12-24-swarm-design.md §8 and §10): its place in the boss pool and
// the difficulty model, what its command drones pay, what counts as a kill, and what the comms and the HUD say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { bossPool, BOSS_DRAW } from '../src/sim/run.js';
import { bossPay } from '../src/sim/bosspay.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { SWARM, droneCount } from '../src/sim/droneswarm.js';
import { SWARM_SAYS, messageFor } from '../src/ui/messages.js';
import { phaseLabel } from '../src/ui/hud.js';
import { bossSoak } from './curvekit.js';
import { DT, arena, controls } from './simkit.js';

test('it is in the pool from sector 5, and drawn', () => {
  assert.ok(!bossPool(4).includes('droneswarm'));
  assert.ok(bossPool(5).includes('droneswarm'));
  assert.ok(BOSS_DRAW.droneswarm > 0);
});

test('the model reads it as three command drones and then the fourth, their drones soft work, a seal each', () => {
  const b = bossSoak(8).pool.find((x) => x.role === 'droneswarm'), body = ROLE_STATS.commanddrone;
  assert.equal(b.share, 3);
  assert.equal(b.hull, body.hull);
  assert.equal(b.soft, droneCount(8) * SWARM.hull);
  assert.equal(b.seals, 3);
  assert.deepEqual([b.knee, b.free], [body.knee, body.free]);
  assert.equal(ROLE_STATS.droneswarm.hull, 3 * body.hull, 'its hull is theirs');
  const { flagdrone } = ROLE_STATS;
  assert.deepEqual([b.last.hull, b.last.share, b.last.seals, b.last.knee], [flagdrone.hull, 1, 1, flagdrone.knee], 'and the fourth after them');
});

/** A Swarm arrived in sector 8, and `down()`, which brings its next command drone down by your shot: the events since. */
function fight({ look } = {}) {
  const sim = arena({}, {}, 3);
  sim.sector = 8;
  sim.swarmWay = 'surprise';
  const boss = sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm', look);
  const events = [];
  const step = () => { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); };
  while (boss.arrival > 0) step();
  const down = () => {
    const ship = boss.split.bodies.find((b) => b.alive);
    const from = events.length;
    for (let i = 0; i < 2000 && ship.alive; i++) {
      ship.dmg.floor = 0;
      ship.dmg.hull = Math.min(ship.dmg.hull, 1);
      if (ship.dmg.staying) ship.dmg.staying.seal = 0;
      sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 4, 0)), vel: new Vector3(0, -500, 0), damage: 1e9, owner: 'player', life: 1, radius: 3 });
      step();
    }
    assert.equal(ship.alive, false);
    return events.slice(from);
  };
  return { sim, boss, events, step, down };
}

test('each command drone pays its part of what the clear does not, the fourth two, and its fall as a whole is no kill of its own', () => {
  const t = fight(), half = (10 * bossPay('droneswarm', 8)) / 2, kills = [];
  for (let k = 0; k < 4; k++) { kills.push(...t.down().filter((e) => e.type === 'kill')); t.step(); }
  assert.equal(t.boss.alive, false);
  assert.deepEqual(kills.map((e) => e.role), ['commanddrone', 'commanddrone', 'commanddrone', 'flagdrone']);
  for (const e of kills) assert.ok(Math.abs(e.points - (half * (e.role === 'flagdrone' ? 2 : 1)) / 5) <= 1, `${e.points} of ${half}`);
  assert.equal(t.sim.kills, 4);
  assert.equal(t.sim.defeated.droneswarm, 1, 'the Swarm itself is down all the same');
});

test('the comms: as it arrives, at its first change, its first Defend, and as two command drones fall', () => {
  const t = fight();
  const said = (events) => events.map((e) => (e.type === 'bossArrive' || e.type === 'swarm' ? messageFor(e, t.sim)?.news?.text : null)).filter(Boolean);
  const [arrive] = said(t.events);
  assert.ok(SWARM_SAYS.arrive.includes(arrive), arrive);
  for (let i = 0; i < 40 / DT; i++) t.step();
  const early = said(t.events).slice(1);
  assert.equal(early.filter((l) => SWARM_SAYS.orders.includes(l)).length, 1, `${early}`);
  for (const what of ['cover', 'drill', 'peels']) assert.ok(early.filter((l) => SWARM_SAYS[what].includes(l)).length <= 1, `${what} said once: ${early}`);
  assert.ok(early.every((l) => ['orders', 'cover', 'drill', 'peels'].some((what) => SWARM_SAYS[what].includes(l))), `${early}`);
  const first = said(t.down()), second = said(t.down()), last = said(t.down());
  assert.ok(first.some((l) => SWARM_SAYS.two.includes(l)), `${first}`);
  assert.ok(second.some((l) => SWARM_SAYS.one.includes(l)), `${second}`);
  assert.ok(![...SWARM_SAYS.two, ...SWARM_SAYS.one].some((l) => last.includes(l)), 'SWARM DOWN says the last');
  t.sim.drainEvents();
});

test('no drones are said to come when a command drone falls with none left', () => {
  const t = fight(), { swarm } = t.sim;
  while (swarm.launch) t.step();
  for (let k = 0; k < 400 && swarm.alive > 0; k++) {
    const i = swarm.nearestDrone(t.sim.player.flight.position);
    swarm.blast(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]), 30, 1000, t.sim.player.id);
  }
  const said = (events) => events.filter((e) => e.type === 'swarm' && e.what === 'fell').map((e) => messageFor(e, t.sim).news.text);
  assert.ok(SWARM_SAYS.twoLeft.includes(said(t.down())[0]));
  assert.ok(SWARM_SAYS.oneLeft.includes(said(t.down())[0]));
  assert.ok(SWARM_SAYS.oneLeft.every((l) => !/RAM|DRONES/.test(l)), 'the last one may yet throw its own');
});

test('a first Defend is said once', () => {
  const t = fight();
  const from = t.events.length;
  t.sim.swarm.begin('wall');
  t.sim.swarm.begin('defend', t.sim.swarm.commands[0]);
  t.sim.swarm.begin('defend', t.sim.swarm.commands[1]);
  t.step();
  const lines = t.events.slice(from).filter((e) => e.type === 'swarm').map((e) => messageFor(e, t.sim)?.news?.text).filter(Boolean);
  assert.equal(lines.filter((l) => SWARM_SAYS.cover.includes(l)).length, 1, `${lines}`);
});

test('another fight may say it another way', () => {
  const seen = new Set();
  for (const look of [1, 2, 3]) seen.add(messageFor({ type: 'bossArrive', role: 'droneswarm' }, { boss: { look } }).news.text);
  assert.equal(seen.size, 3);
});

test('its corner of the HUD reads BOSS in the boss stage, as any boss\'s does', () => {
  const t = fight();
  t.sim.phase = 'boss';
  assert.equal(phaseLabel(t.sim), 'BOSS');
});
