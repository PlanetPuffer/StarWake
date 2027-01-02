import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineNear } from '../src/audio/ambient.js';
import { LAST } from '../src/sim/lastfliers.js';
import { leavingLoses } from '../src/sim/run.js';
import { messageFor } from '../src/ui/messages.js';
import { createFront, radarFront } from '../src/ui/radarmodel.js';
import { warSim } from './groundwarkit.js';
import { DT, controls, killPlayer } from './simkit.js';

// A battle on the ground is won, and the way out opens, only once nobody of theirs flies any more (src/sim/lastfliers.js, as over your base).

/** `sim` flown for `s` seconds with you held high over your end, out of their reach, or at [`u`, `y`] of the strip, or till `until`; what was told. */
function fly(sim, s, until = () => false, [u, y] = [0, 900]) {
  const { at } = sim.groundFight.field, { flight } = sim.player, told = [];
  for (let t = 0; t < s && !until(); t += DT) {
    flight.position.set(at.x(u, 0), y, at.z(u, 0));
    flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents());
  }
  return told;
}
const up = (sim) => sim.groundFight.air.theirs.filter((e) => e.alive);
/** A battle with two of theirs in the air (none with `left` 0), and every place then `side`'s: what was told as it was, and `ships`, those two. */
function decided(side = 'compact', left = 2, seed = 5) {
  const sim = warSim({ seed, forces: null, role: 'attack' }), g = sim.groundFight;
  sim.invincible = true;
  fly(sim, 90, () => up(sim).length >= 2);
  for (const e of up(sim).slice(left)) e.alive = false;
  for (const { ship } of g.landings) if (ship.side === g.theirs) ship.alive = false;
  const ships = up(sim), score = sim.score;
  assert.equal(ships.length, left);
  for (const p of g.places) p.side = side;
  return { sim, g, ships, score, told: fly(sim, 0.2) };
}
const has = (told, type) => told.filter((e) => e.type === type).length;

test('the ground won with two of theirs still in the air: no gate and no win until they are shot down', () => {
  const { sim, g, ships, told } = decided();
  assert.deepEqual([sim.gate, g.over, sim.cleared], [null, null, false], 'it was over under their guns');
  assert.deepEqual([has(told, 'sectorClear'), has(told, 'warOver'), has(told, 'lastFliers')], [0, 0, 1]);
  assert.match(g.goal, /2 STILL FLYING/);
  const said = messageFor(told.find((e) => e.type === 'lastFliers'), sim).news;
  assert.match(JSON.stringify(said), /THE GROUND IS YOURS/);
  ships[0].alive = false;
  fly(sim, 0.2);
  assert.match(g.goal, /1 STILL FLYING/);
  assert.equal(sim.gate, null);
  ships[1].alive = false;
  const end = fly(sim, 0.2);
  assert.deepEqual([g.over, has(end, 'warOver'), has(end, 'sectorClear'), Boolean(sim.gate)], ['won', 1, 1, true]);
  assert.doesNotMatch(g.goal, /FLYING/);
});

test('with nobody of theirs in the air it is won at once, and nothing is said of any', () => {
  const { sim, g, told } = decided('compact', 0);
  assert.deepEqual([g.over, Boolean(sim.gate), has(told, 'lastFliers')], ['won', true, 0]);
});

test('lost, it ends at once, whoever flies', () => {
  const { sim, g, told } = decided('hegemony');
  assert.deepEqual([g.over, Boolean(sim.gate), has(told, 'lastFliers'), has(told, 'sectorClear')], ['lost', true, 0, 0]);
});

test('the last of them fight on, nobody new comes, then they turn away and are gone', () => {
  const { sim, g, ships } = decided(), ids = new Set(ships.map((e) => e.id)), shots = [];
  const share = g.reckoning.share;
  const fights = fly(sim, LAST.leaves - 2, undefined, [g.front, 160]);
  for (const e of fights) if (e.type === 'shot' && ids.has(e.id)) shots.push(e);
  assert.ok(shots.length > 0, 'they did not fire');
  assert.ok(ships.every((e) => !e.leaves && !e.raid), 'they left early, or still bomb what cannot be broken');
  assert.ok(up(sim).every((e) => ids.has(e.id)), 'more of theirs came');
  assert.equal(leavingLoses({ battle: null }, sim), false);
  fly(sim, 4);
  assert.ok(ships.every((e) => !e.alive || e.leaves), 'they did not turn away');
  fly(sim, 60, () => g.over !== null);
  fly(sim, 0.1);
  assert.deepEqual([g.over, Boolean(sim.gate), up(sim).length, g.reckoning.share], ['won', true, 0, share]);
});

test('meanwhile nothing on the ground breaks or is hurt, and the words of the win wait for it', () => {
  const { sim, g, ships, told } = decided(), v = [...g.armies[0].driven.list, ...g.armies[1].driven.list].map(({ ship }) => ship), hull = v.map((e) => e.dmg.hull);
  const line = (all) => all.filter((e) => e.type === 'callout' && /gate is open/.test(e.text)).length;
  assert.ok(v.length > 0 && g.ended === 'won');
  const mid = fly(sim, 15);
  assert.deepEqual(v.map((e) => e.dmg.hull), hull);
  assert.equal(line([...told, ...mid]), 0, 'the gate was said to be open');
  for (const e of ships) e.alive = false;
  assert.equal(line(fly(sim, 12)), 1);
});

test('a dropship of theirs in the air is waited for too', () => {
  const sim = warSim({ seed: 5, forces: null, role: 'attack' }), g = sim.groundFight, theirs = () => g.landings.filter((l) => l.ship.alive && l.ship.side === g.theirs);
  sim.invincible = true;
  fly(sim, 240, () => theirs().length > 0);
  assert.ok(theirs().length > 0, 'none came');
  for (const e of up(sim)) e.alive = false;
  for (const p of g.places) p.side = g.yours;
  fly(sim, 0.2);
  assert.deepEqual([g.over, sim.gate], [null, null]);
  fly(sim, LAST.leaves + 60, () => g.over !== null);
  assert.equal(g.over, 'won');
  assert.equal(theirs().length, 0);
});

test('shot down by the last of them, you have not won it', () => {
  const { sim, g, ships } = decided();
  sim.invincible = false;
  killPlayer(sim);
  assert.deepEqual([sim.player.alive, g.ended, g.over], [false, 'won', null]);
  for (const e of ships) e.alive = false;
  const told = fly(sim, 3);
  assert.deepEqual([g.over, sim.gate, sim.cleared, has(told, 'warOver'), has(told, 'sectorClear')], [null, null, false, 0, 0]);
});

test('meanwhile no gun of yours on the ground fires either, its noise is over, and no front lies across the radar', () => {
  const { sim, g, ships } = decided(), ours = new Set(g.places.flatMap((p) => (p.gun?.friendly ? [p.gun.id] : [])));
  assert.ok(ours.size > 0);
  fly(sim, 1); // (what was in its barrels)
  let shots = 0;
  for (let i = 0; i < 20; i++) {
    const gun = g.places.find((p) => p.gun?.friendly).gun.flight.position;
    for (const e of ships) if (e.alive) e.flight.position.set(gun.x + 60, gun.y + 150, gun.z + 60);
    shots += fly(sim, 0.5).filter((e) => e.type === 'shot' && ours.has(e.id)).length;
  }
  assert.ok(ships.some((e) => e.alive) && g.over === null);
  assert.equal(shots, 0);
  assert.deepEqual([lineNear(sim), radarFront(sim, sim.player.flight, createFront())], [null, null]);
});
