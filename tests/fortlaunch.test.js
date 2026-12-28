// What the sky fortress launches (src/sim/fortlaunch.js): how many, of what kinds, how they leave its jaws, what holds a launch up,
// what is left aboard, what they pay, and that each kind is asked for before the fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { FORT } from '../src/gen/fortplan.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { raidersAhead } from '../src/render/raidersahead.js';
import { hullGap } from '../src/sim/boss.js';
import { CARRIES, LAUNCH, planLaunches } from '../src/sim/fortlaunch.js';
import { MAX_ENEMIES } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';
import { breakFans, hangBeside, openSky, stay, strike, told } from './fortkit.js';

const FAR = [850, 2, 80];
const plans = (sector, n = 60) => Array.from({ length: n }, (_, i) => planLaunches(createRng(i).fork('t'), sector));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Woken over a sky with nothing else in it; `more` as openSky's. */
function woken(more = {}) { const sim = openSky(more); strike(sim, sim.fort.fans[0], 1); return sim; }

test('it carries eight launches of 2 to 6, small early and larger late, at least two kinds in three ships or more, never one mix twice running', () => {
  const met = new Set(), kinds = new Set(), sizes = {};
  for (const sector of [5, 6, 8, 10, 12, 18]) {
    const all = plans(sector);
    for (const plan of all) {
      assert.equal(plan.length, 8);
      plan.forEach((load, i) => {
        assert.ok(load.length >= 2 && load.length <= 6, `${load.length} in a launch`);
        met.add(load.length);
        load.forEach((role) => kinds.add(role));
        if (load.length > 2) assert.ok(new Set(load).size > 1, `${load} is all one kind`);
        for (const [role, { most }] of Object.entries(CARRIES)) assert.ok(load.filter((r) => r === role).length <= most, `${load}: too many of ${role}`);
        assert.ok(load.filter((r) => CARRIES[r].odd).length <= 1, `${load}: two of the odd ones`);
        if (i) assert.notDeepEqual([...load].sort(), [...plan[i - 1]].sort(), 'the same again');
      });
    }
    sizes[sector] = all.flat().map((l) => l.length);
  }
  assert.deepEqual([...met].sort(), [2, 3, 4, 5, 6]);
  assert.deepEqual([...kinds].sort(), Object.keys(CARRIES).sort());
  assert.ok(Math.max(...sizes[5]) <= 4 && Math.min(...sizes[12]) >= 3, 'early are 2 to 4, late 3 to 6');
  assert.ok(mean(sizes[5]) < mean(sizes[8]) && mean(sizes[8]) < mean(sizes[12]));
  assert.deepEqual(plans(8, 3), plans(8, 3), 'a seed gives another plan the second time');
});

test('they run out of its jaws one or two abreast, from behind its hangar wall, its jaws open all the while; none meets its hull, another of them or a wall', () => {
  for (const sky of [{ sector: 12 }, { biome: 'city', seed: 3, sector: 12 }]) {
    const sim = woken(sky), { fort } = sim, own = new Set(), at = new Vector3(), seen = new Map();
    let most = 0;
    stay(sim, 60, hangBeside(sim, ...FAR), (now) => {
      for (const e of now) if (e.type === 'fort' && e.what === 'launched') own.add(sim.enemies.find((s) => s.id === e.ship));
      const out = [...own].filter((s) => s.alive && s.onStrip);
      most = Math.max(most, out.length);
      if (out.length) assert.ok(fort.launching, 'its jaws shut on them');
      for (const s of out) {
        fort.within(s.flight.position, at);
        if (!seen.has(s.id)) { seen.set(s.id, at.z); assert.ok(at.z - s.radius > -92, `${s.role} is made in the open, at ${at.z}`); }
        assert.ok(Math.abs(at.x) + s.radius < 24 && at.y + s.radius < 14 && at.y - s.radius > -28, `${s.role} is through the side of its mouth: ${at.toArray()}`);
        for (const o of out) if (o !== s) assert.ok(o.flight.position.distanceTo(s.flight.position) > (o.radius + s.radius) * 0.95, `${o.role} and ${s.role} touch`);
      }
      for (const s of own) if (s.alive && !s.onStrip) { s.freed ??= sim.time; if (sim.time - s.freed > 3) s.alive = false; else assert.ok(hullGap(fort.body, s.flight.position) > s.radius, `${s.role} meets its hull ${sim.time - s.freed} s out`); }
    });
    assert.ok(own.size >= 8 && most >= 3, `${own.size} ships, ${most} on the rails at once`);
  }
});

test('its launches keep their pause, never put more than so many up, and one with the sky full waits and is not lost; the eight are all it has, and then its mouth goes dark', () => {
  const sim = woken({ sector: 12 }), { fort } = sim, plan = fort.loads.map((l) => l.length), begun = [], own = [];
  let most = 0, free = false, dark = null;
  const see = (now) => {
    for (const e of now) if (e.type === 'fort') {
      if (e.what === 'jaws') begun.push([sim.time, e.count]);
      if (e.what === 'launched') own.push(sim.enemies.find((s) => s.id === e.ship));
      if (e.what === 'spent') dark = sim.time;
    }
    most = Math.max(most, own.filter((s) => s.alive).length);
    if (free) for (const s of own) if (!s.onStrip) s.alive = false;
  };
  stay(sim, 60, hangBeside(sim, ...FAR), see);
  assert.ok(most <= LAUNCH.late && most > LAUNCH.late - 6, `${most} up`);
  const held = begun.length;
  assert.ok(held < 60 / LAUNCH.every, 'the sky is full, and it launches still');
  const early = woken({ sector: 8 }), up = [];
  stay(early, 60, hangBeside(early, ...FAR), () => up.push(early.fort.attacks.ships.filter((s) => s.alive).length));
  assert.ok(Math.max(...up) <= LAUNCH.up);
  free = true;
  stay(sim, 9 * LAUNCH.every, hangBeside(sim, ...FAR), see);
  assert.deepEqual(begun.map(([, n]) => n), plan, 'a launch was lost, or came twice');
  assert.equal(own.length, plan.reduce((a, b) => a + b, 0));
  for (let i = held + 2; i < 8; i++) assert.ok(Math.abs(begun[i][0] - begun[i - 1][0] - LAUNCH.every) < 0.1, `${begun[i][0] - begun[i - 1][0]} s apart`);
  assert.ok(dark !== null && fort.loads.length === 0 && !fort.launching);
});

test('the game\'s own limit of enemies in the air holds: others up there, it waits for room', () => {
  const sim = openSky({ sector: 12 }), { fort } = sim;
  stay(sim, 0.1, hangBeside(sim, ...FAR));
  const others = Array.from({ length: MAX_ENEMIES - 1 }, () => sim.spawnEnemy('dart', new Vector3(600, 500, 600)));
  strike(sim, fort.fans[0], 1);
  const keep = () => others.forEach((s, i) => { s.dmg.hull = s.dmg.hullMax; s.flight.position.set(1200, 600, i * 60 - 200); });
  assert.equal(told(stay(sim, 30, hangBeside(sim, ...FAR), keep), 'jaws').length, 0);
  assert.equal(fort.loads.length, 8);
  for (const s of others) s.alive = false;
  assert.equal(told(stay(sim, 3, hangBeside(sim, ...FAR)), 'jaws').length, 1);
});

test('two fans gone it launches no more, and those on their way out get out; the fortress gone, what is still under its roof goes with it', () => {
  for (const how of ['falls', 'dies']) {
    const sim = woken({ sector: 12 }), { fort } = sim, own = [], see = (now) => { for (const e of now) if (e.type === 'fort' && e.what === 'launched') own.push(sim.enemies.find((s) => s.id === e.ship)); };
    for (let t = 0; t < 20 && own.length < 2; t += 0.1) stay(sim, 0.1, hangBeside(sim, ...FAR), see);
    assert.ok(own.length >= 2 && own.every((s) => s.onStrip));
    if (how === 'dies') { fort.core.alive = false; fort.down(fort.core, 'player'); stay(sim, 0.1, hangBeside(sim, ...FAR), see); assert.ok(own.every((s) => !s.alive), 'one flies out of a wreck'); continue; }
    breakFans(sim, 2, see);
    stay(sim, 20, hangBeside(sim, ...FAR), see);
    const all = own.length;
    assert.ok(own.every((s) => !s.onStrip && !s.idle) && !fort.launching);
    stay(sim, 20, hangBeside(sim, ...FAR), see);
    assert.equal(own.length, all);
    assert.ok(fort.loads.length > 0, 'what it had aboard is gone');
  }
});

test('the first two of each launch pay, as its eight did; the rest pay nothing, no bounty of a rogue\'s either, drop nothing and leave the combo alone', () => {
  const sim = woken({ sector: 12 }), { fort } = sim, all = [], kills = [], bounties = [], free = [];
  let drops = 0;
  assert.equal(fort.side, 'rogue');
  stay(sim, 9 * LAUNCH.every, hangBeside(sim, ...FAR), (now) => {
    for (const e of now) {
      if (e.type === 'fort' && e.what === 'launched') {
        const { place, plan } = sim.enemies.find((s) => s.id === e.ship);
        all.push(e.ship);
        assert.equal(plan.parts.some((p) => p.bounty), place?.paid !== true, 'it wears the ring of a bounty it does not pay, or none for one it does');
      }
      if (e.type === 'kill') {
        kills.push(e.points);
        if (!e.points) free.push(e.pos);
        assert.ok(e.combo <= Math.max(1, kills.filter((p) => p > 0).length), `a combo of ${e.combo}`);
      }
      if (e.type === 'drop') { drops++; assert.ok(free.every((p) => p.distanceTo(e.pos) > 1), 'one that pays nothing drops something'); }
      if (e.type === 'bounty') bounties.push(e.credits);
    }
    for (const s of fort.attacks.ships) if (s.alive) { s.dmg.shield = 0; s.dmg.hull = 0.1; sim.projectiles.spawn({ pos: s.flight.position.clone(), vel: s.flight.velocity.clone(), damage: 50, owner: 'player', life: 0.3, radius: 2 }); }
  });
  assert.ok(all.length > 20 && kills.length > 0.8 * all.length, `${kills.length} shot of ${all.length}`);
  assert.ok(kills.filter((p) => p > 0).length <= LAUNCH.pays && kills.some((p) => p > 0), `${kills}`);
  assert.ok(bounties.length <= LAUNCH.pays, `${bounties.length} bounties`);
  assert.ok(drops <= LAUNCH.pays, `${drops} dropped`);
});

test('turned away from in mid-launch, it sends no more: those on their way get out, the rest is its next launch; what is on its rails counts toward the field', () => {
  const sim = woken({ sector: 12 }), { fort } = sim, own = [], see = (now) => { for (const e of now) if (e.type === 'fort' && e.what === 'launched') own.push(sim.enemies.find((s) => s.id === e.ship)); };
  while (fort.loads[0].length < 3) fort.loads.shift();
  const planned = fort.loads[0].length;
  for (let t = 0; t < 20 && !own.length; t += 0.02) stay(sim, 0.02, hangBeside(sim, ...FAR), see);
  let room = 0; // with two on the rails, as many fewer may be made
  while (sim.spawnEnemy('dart', new Vector3(900, 700, 40 * room))) room++;
  assert.equal(room, MAX_ENEMIES - 2);
  for (const e of sim.enemies) if (!own.includes(e) && !fort.has(e)) e.alive = false;
  fort.mode = 'work';
  fort.attacks.end();
  stay(sim, 6, hangBeside(sim, ...FAR), see);
  assert.equal(own.length, 2);
  assert.ok(own.every((s) => !s.idle && !s.onStrip) && !fort.launching);
  assert.equal(fort.loads[0].length, planned - 2);
});

test('the comms say each launch in one line, and that the last is out', () => {
  const sim = woken({ sector: 12 }), { fort } = sim, said = [];
  stay(sim, 9 * LAUNCH.every, hangBeside(sim, ...FAR), (now) => {
    for (const e of now) if (e.type === 'fort' && ['jaws', 'launched', 'spent'].includes(e.what)) { const line = messageFor(e, sim)?.news?.text; if (line) said.push(line); }
    for (const s of fort.attacks.ships) s.alive = false;
  });
  assert.equal(said.length, 9);
  assert.ok(said.slice(0, 8).every((line) => /^(TWO|THREE|FOUR|FIVE|SIX) COMING OUT OF ITS BOW$/.test(line)), said.join(' / '));
  assert.equal(said[8], 'ITS BOW IS DARK · NOTHING LEFT TO LAUNCH');
});

test('every kind it carries is asked for before the fight, in its navy\'s own build, and comes through its mouth', () => {
  for (const sector of [5, 12]) {
    const sim = openSky({ sector }), ahead = raidersAhead(sim, []);
    for (const role of new Set(sim.fort.loads.flat())) assert.ok(ahead.some((g) => g.role === role && g.side === sim.fort.side), `${role} is built as it comes`);
  }
  for (const role of Object.keys(CARRIES)) assert.ok(ROLE_RADIUS[role][1] <= FORT.jaws.widest, `${role} is too wide for its jaws`);
});
