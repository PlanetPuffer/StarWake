// The ground defenses: the missile battery, the mine mortar, the beam tower, point defense and the radar dish.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, controls, run } from './simkit.js';

/** A quiet surface sim (no sector, so nothing spawns), the player invincible unless asked. */
function field(biome = 'ice', seed = 3, { invincible = true } = {}) {
  const sim = createSim({ seed, surface: { biome } });
  sim.invincible = invincible;
  return sim;
}
function holdPlayer(sim, pos) {
  sim.player.flight.position.copy(pos);
  sim.player.flight.velocity.set(0, 0, 0);
}
/** Dry ground near the centre. */
function dryX(sim, from = 0) {
  for (let x = from; x < 1800; x += 25) if (!sim.terrain.liquidAt(x, 0)) return x;
  throw new Error('no dry ground');
}
/** Steps `seconds` with the player held at `pos`, returning the events seen. */
function watch(sim, seconds, pos) {
  return run(sim, seconds, () => { holdPlayer(sim, pos); return controls(sim); });
}
const liveOrdnance = (sim, test) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (test(o)) out.push(o); });
  return out;
};

test('a battery fires a salvo of three homing missiles at a player within 600, and none beyond', () => {
  const sim = field();
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  const near = battery.flight.position.clone().add(new Vector3(0, 250, 300));
  const salvos = watch(sim, 8, near).filter((e) => e.type === 'missile' && e.owner === 'enemy');
  assert.ok(salvos.length >= 1, 'no salvo');
  for (const s of salvos) assert.equal(s.count, 3);
  assert.ok(liveOrdnance(sim, (o) => o.kind === 'missile' && o.owner === 'enemy').every((o) => o.target === sim.player));
  const far = field();
  const lone = far.spawnGround('battery', dryX(far), 0);
  assert.equal(watch(far, 10, lone.flight.position.clone().add(new Vector3(0, 400, 700))).filter((e) => e.type === 'missile').length, 0);
});

test('battery missiles take a flare', () => {
  const sim = field();
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  const near = battery.flight.position.clone().add(new Vector3(0, 250, 300));
  battery.ai.timer = DT;
  watch(sim, 0.1, near);
  const missiles = liveOrdnance(sim, (o) => o.kind === 'missile' && o.owner === 'enemy');
  assert.equal(missiles.length, 3);
  sim.flares.spawn({ pos: near.clone().add(new Vector3(0, -40, -60)), vel: new Vector3(), life: 6, lure: 250 });
  watch(sim, 2, near);
  for (const m of missiles) assert.ok(!m.active || m.lured, 'a battery missile ignored the flare');
});

test('a battery holds fire at a cloaked player', () => {
  const sim = field();
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  sim.player.cloaked = true;
  const events = run(sim, 10, () => {
    holdPlayer(sim, battery.flight.position.clone().add(new Vector3(0, 250, 300)));
    sim.player.cloaked = true;
    return controls(sim);
  });
  assert.equal(events.filter((e) => e.type === 'missile').length, 0);
});

test("a mortar's mines hang 30 to 120 over its site, at most six of its own", () => {
  const sim = field();
  const mortar = sim.spawnGround('mortar', dryX(sim), 0);
  const near = mortar.flight.position.clone().add(new Vector3(0, 300, 350));
  const puffs = watch(sim, 30, near).filter((e) => e.type === 'mineDrop' && e.owner === 'enemy');
  assert.ok(puffs.length >= 6, `${puffs.length} launches`);
  const mines = liveOrdnance(sim, (o) => o.kind === 'mine' && o.source === mortar.id);
  assert.ok(mines.length >= 1 && mines.length <= 6, `${mines.length} live mines`);
  for (const m of mines) {
    if (m.vel.length() > 1) continue; // still on its way up
    const over = m.pos.y - sim.terrain.surfaceAt(m.pos.x, m.pos.z);
    assert.ok(Math.hypot(m.pos.x - mortar.flight.position.x, m.pos.z - mortar.flight.position.z) <= 60, 'a mine far off its site');
    assert.ok(over >= 29 && over <= 121, `a mine ${over.toFixed(1)} over the ground`);
  }
});

test('a destroyed mortar lobs no more', () => {
  const sim = field();
  const mortar = sim.spawnGround('mortar', dryX(sim), 0);
  mortar.dmg.hull = 0;
  mortar.alive = false;
  const near = mortar.flight.position.clone().add(new Vector3(0, 300, 350));
  assert.equal(watch(sim, 10, near).filter((e) => e.type === 'mineDrop').length, 0);
});
