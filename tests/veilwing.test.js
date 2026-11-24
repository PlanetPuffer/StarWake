// The veilwing: a broad glider that flies veiled to your rear quarter, shows itself, rakes across you and veils again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { forwardOf } from '../src/sim/flight.js';
import { ROLE_STATS, VEIL_AFTER, VEIL_EVERY, VEIL_EXPOSE, VEIL_TELL } from '../src/sim/ai.js';
import { planWaves, roleMix } from '../src/sim/run.js';
import { POINTS, RAKE_DAMAGE, VEIL_NEAR, createSim } from '../src/sim/world.js';
import { DT, arena, controls, placeAhead } from './simkit.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;

/** A quiet arena with a mortal player (a deep hull and shield, no regen) held still; `loadout` as arena's. */
function quiet(loadout = {}) {
  const sim = arena(loadout);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  return sim;
}

const health = (sim) => sim.player.dmg.shield + sim.player.dmg.hull;
const ahead = (sim, d) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(d).add(sim.player.flight.position);

/** Step `seconds`, the player still, calling `each(t)` before each step; returns every event. */
function hold(sim, seconds, each = () => {}, extra = {}, until = () => false) {
  const events = [];
  for (let t = 0; t < seconds - 1e-9 && !until(); t += DT) {
    sim.player.flight.velocity.set(0, 0, 0);
    each(t);
    sim.step(DT, controls(sim, extra));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Pin `e` `d` ahead of the player, with no strike due, so only what is tested shows it. */
const pinned = (sim, e, d) => () => { placeAhead(sim, e, d); if (e.ai.mode === 'glide') e.ai.timer = 100; };

test('veilwings join nebulas (0.10) and coronas (0.06) from sector 4; the other creatures keep their shares', () => {
  assert.equal(share(roleMix(3, 'nebula'), 'veilwing'), 0);
  assert.equal(share(roleMix(4, 'nebula'), 'veilwing'), 0.1);
  assert.equal(share(roleMix(6, 'corona'), 'veilwing'), 0.06);
  assert.equal(share(roleMix(6, 'nebula'), 'jelly'), 0.25);
  assert.equal(share(roleMix(6, 'nebula'), 'leech'), 0.15);
  assert.equal(share(roleMix(6, 'corona'), 'needlefin'), 0.08);
  assert.equal(share(roleMix(6, 'belt'), 'veilwing'), 0);
  for (const env of ['nebula', 'corona']) assert.ok(Math.abs(roleMix(6, env).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test('a wave holds at most one veilwing', () => {
  let seen = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'nebula')) {
      const n = wave.filter((g) => g.role === 'veilwing').reduce((k, g) => k + g.count, 0);
      assert.ok(n <= 1, `${n} veilwings in a wave`);
      seen += n;
    }
  }
  assert.ok(seen > 30, `${seen} veilwings in 300 sectors`);
});

test('a veilwing is a creature of hull 140 for 260 points, and starts veiled: never the target, even dead ahead', () => {
  const s = ROLE_STATS.veilwing;
  assert.deepEqual([s.class, s.hull, POINTS.veilwing], ['creature', 140, 260]);
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  assert.equal(v.hidden, true);
  hold(sim, 2, pinned(sim, v, 300));
  assert.equal(sim.player.target, null);
  assert.equal(v.hidden, true);
});

test('veiled, it flies to your rear quarter', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  const at = v.flight.position.clone();
  hold(sim, 5, () => { if (v.ai.mode === 'glide') v.ai.timer = 100; });
  assert.equal(v.hidden, true);
  assert.ok(v.flight.position.distanceTo(at) > 100, 'it flies while veiled');
  const back = v.flight.position.clone().sub(sim.player.flight.position);
  assert.ok(back.dot(forwardOf(sim.player.flight.quaternion, new Vector3())) < 0, 'it sits behind you');
  assert.ok(back.length() > VEIL_NEAR, `it sits ${back.length().toFixed(0)} off, inside its reveal range`);
});

test('it shows itself through the tell, rakes across you once a pass for 22 and a shove, and veils again 3 s later', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  const rake = RAKE_DAMAGE * sim.difficulty.damage;
  let veiledAt = 0, longest = 0, passes = 0, hits = 0, shove = 0, wasHidden = true;
  let mode = v.ai.mode, start = health(sim), rakeEnd = null;
  const shownAfter = [];
  for (let t = 0; t < 40; t += DT) {
    const before = sim.player.flight.velocity.clone();
    const h = health(sim);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (health(sim) < h - 1e-9) shove = Math.max(shove, sim.player.flight.velocity.clone().sub(before).length());
    sim.player.flight.velocity.set(0, 0, 0);
    if (v.ai.mode === 'tell') assert.equal(v.hidden, false, 'veiled in its tell');
    if (v.ai.mode === 'rake') assert.equal(v.hidden, false, 'veiled in its rake');
    if (mode === 'glide' && v.ai.mode === 'tell') longest = Math.max(longest, t - veiledAt);
    if (mode === 'rake' && v.ai.mode !== 'rake') {
      passes++;
      const lost = start - health(sim);
      assert.ok(lost < 2 * rake - 1e-6, `a pass took ${lost} (${rake} a rake)`);
      if (lost > rake - 1e-6) hits++;
      rakeEnd = t;
    }
    if (mode === 'tell' && v.ai.mode === 'rake') start = health(sim);
    if (rakeEnd !== null && t - rakeEnd > VEIL_AFTER - 0.5 && t - rakeEnd < VEIL_AFTER - 0.4 && v.ai.mode === 'glide') shownAfter.push(v.hidden);
    if (v.ai.mode === 'glide' && v.ai.shown <= 0) assert.equal(v.hidden, true, 'shown with nothing left of its showing');
    if (v.hidden && !wasHidden) veiledAt = t;
    wasHidden = v.hidden;
    mode = v.ai.mode;
  }
  assert.ok(passes >= 2, `${passes} passes in 40 s`);
  assert.ok(hits >= 1, 'no pass hit a still player');
  assert.ok(longest > 0 && longest < 12, `${longest.toFixed(1)} s veiled before a strike`);
  assert.ok(shove > 20, `shoved ${shove.toFixed(1)}`);
  assert.ok(shownAfter.length > 0 && shownAfter.every((h) => h === false), 'it veiled before its 3 s were up');
  assert.ok(VEIL_EVERY > VEIL_AFTER && VEIL_TELL === 0.7);
});

test('it veils again once its showing is over', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  v.ai.shown = 1;
  hold(sim, 0.5, pinned(sim, v, 300));
  assert.equal(v.hidden, false);
  hold(sim, 0.6, pinned(sim, v, 300));
  assert.equal(v.hidden, true);
});

test('coming within 90 unveils it, for 6 s', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  hold(sim, 1, pinned(sim, v, 120));
  assert.equal(v.hidden, true, 'shown from 120');
  hold(sim, DT * 2, pinned(sim, v, 85));
  assert.equal(v.hidden, false, 'still veiled at 85');
  hold(sim, VEIL_EXPOSE - 0.3, pinned(sim, v, 300));
  assert.equal(v.hidden, false, 'veiled before its 6 s');
  hold(sim, 0.6, pinned(sim, v, 300));
  assert.equal(v.hidden, true);
});

test('a bolt or a flak burst that catches it unveils it', () => {
  {
    const sim = quiet();
    const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
    hold(sim, DT, pinned(sim, v, 300));
    sim.projectiles.spawn({ pos: v.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -500, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
    hold(sim, 0.2, pinned(sim, v, 300));
    assert.equal(v.hidden, false, 'a bolt left it veiled');
    hold(sim, VEIL_EXPOSE - 0.5, pinned(sim, v, 300));
    assert.equal(v.hidden, false);
  }
  {
    const sim = quiet();
    const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
    hold(sim, DT, pinned(sim, v, 300));
    sim.ordnance.spawn({ kind: 'flak', pos: v.flight.position.clone().add(new Vector3(8, 0, 0)), vel: new Vector3(0, 0, -1), damage: 30, blast: 30, fuse: 0, life: 0.001, owner: 'player' });
    hold(sim, 0.1, pinned(sim, v, 300));
    assert.ok(v.dmg.hull < v.dmg.hullMax, 'the burst missed');
    assert.equal(v.hidden, false, 'a flak burst left it veiled');
  }
});

test('an EMP that reaches it unveils and stuns it for 6 s', () => {
  const sim = quiet({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] });
  const v = sim.spawnEnemy('veilwing', ahead(sim, 140));
  hold(sim, DT, pinned(sim, v, 140), { secondary: true });
  assert.equal(v.hidden, false);
  assert.ok(v.stun > 0, 'not stunned');
  hold(sim, VEIL_EXPOSE - 0.3, pinned(sim, v, 300));
  assert.equal(v.hidden, false);
  hold(sim, 0.6, pinned(sim, v, 300));
  assert.equal(v.hidden, true);
});

test('a stun ends a tell, and the next strike still comes', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  hold(sim, 12, () => {}, {}, () => v.ai.mode === 'tell');
  assert.equal(v.ai.mode, 'tell');
  v.stun = 1;
  hold(sim, DT);
  assert.equal(v.ai.mode, 'glide', 'the stun left it in its tell');
  let tells = 0;
  let mode = v.ai.mode;
  hold(sim, 12, () => {
    if (mode !== 'tell' && v.ai.mode === 'tell') tells++;
    mode = v.ai.mode;
  });
  assert.ok(tells >= 1, 'it never struck again after a stun');
});

test('a veilwing you have locked drops off the lock as it veils', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 200));
  v.ai.shown = 1;
  hold(sim, 0.5, pinned(sim, v, 200));
  assert.equal(sim.player.target, v);
  hold(sim, 0.7, pinned(sim, v, 200));
  assert.equal(v.hidden, true);
  assert.equal(sim.player.target, null);
});

test("a veilwing's wings span twice its body's length; it is amber, a Creature, drawn half seen while veiled", async () => {
  const { planShip } = await import('../src/gen/shipplan.js');
  const { typeColor } = await import('../src/gen/palettes.js');
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const { veilOpacity } = await import('../src/render/ships.js');
  for (let seed = 0; seed < 10; seed++) {
    const plan = planShip(createRng(seed), 'veilwing');
    const body = plan.parts.find((p) => p.kind === 'body');
    const span = 2 * Math.max(...plan.parts.filter((p) => p.kind === 'wing').map((p) => Math.abs(p.pos[0]) + p.size[0] / 2));
    assert.ok(span >= 2 * body.size[2] - 1e-6, `seed ${seed}: span ${span.toFixed(2)}, body ${body.size[2].toFixed(2)}`);
  }
  assert.equal(typeColor('veilwing').name, 'Amber');
  assert.ok(ENCOUNTER_SECTIONS.find((s) => s.title === 'Creatures').ids.includes('veilwing'));
  for (const t of [0, 0.3, 1.7, 5]) {
    assert.ok(veilOpacity({ hidden: true }, t) < 0.25, 'a veiled veilwing drawn solid');
    assert.equal(veilOpacity({ hidden: false }, t), 1, 'a shown veilwing drawn see-through');
  }
});

test('a rake hurts by the damage scale', () => {
  const sim = quiet();
  sim.difficulty = { ...sim.difficulty, damage: 1.5 };
  const v = sim.spawnEnemy('veilwing', ahead(sim, 300));
  Object.assign(v.ai, { mode: 'rake', timer: 2, past: false, struck: false });
  const before = health(sim);
  hold(sim, DT * 2, () => placeAhead(sim, v, sim.player.radius + v.radius + 1));
  assert.ok(Math.abs(before - health(sim) - RAKE_DAMAGE * 1.5) < 1e-6, `a rake took ${before - health(sim)}`);
});

test('as it veils, your swarm lets it go: no paint on it, no missiles at it, and those on their way lose it', () => {
  const sim = quiet({ secondarySlots: 1, secondaries: [{ id: 'swarm', level: 1 }] });
  const v = sim.spawnEnemy('veilwing', ahead(sim, 200));
  const swarm = sim.player.secondaries[0];
  v.ai.shown = 1;
  hold(sim, 0.5, pinned(sim, v, 200), { secondary: true });
  assert.ok(swarm.painted.includes(v), 'never painted');
  hold(sim, 1, pinned(sim, v, 200), { secondary: true });
  assert.equal(v.hidden, true);
  assert.ok(!swarm.painted.includes(v), 'still painted, veiled');
  hold(sim, DT, pinned(sim, v, 200));
  let homing = 0;
  sim.ordnance.forEachActive((o) => { if (o.target === v) homing++; });
  assert.equal(homing, 0, 'missiles sent at it veiled');

  v.ai.shown = 2;
  hold(sim, 1, pinned(sim, v, 600), { secondary: true });
  hold(sim, DT, pinned(sim, v, 600));
  sim.ordnance.forEachActive((o) => { if (o.target === v) homing++; });
  assert.ok(homing > 0, 'no missiles went at it shown');
  v.ai.shown = 0;
  hold(sim, DT * 2, pinned(sim, v, 600));
  assert.equal(v.hidden, true);
  let still = 0;
  sim.ordnance.forEachActive((o) => { if (o.target === v) still++; });
  assert.equal(still, 0, 'a missile kept homing on it veiled');
});

test('a veilwing veiling drops off the lock the step it veils', () => {
  const sim = quiet();
  const v = sim.spawnEnemy('veilwing', ahead(sim, 200));
  v.ai.shown = 0.5;
  hold(sim, 0.3, pinned(sim, v, 200));
  assert.equal(sim.player.target, v);
  hold(sim, 0.5, pinned(sim, v, 200), {}, () => v.hidden);
  assert.equal(v.hidden, true);
  assert.equal(sim.player.target, null, 'locked the step it veiled');
});

test("only your hits and blasts show it: a star's heat burns it veiled", () => {
  const sim = quiet();
  const star = sim.bodies.find((b) => b.kind === 'star');
  const v = sim.spawnEnemy('veilwing', star.pos.clone().add(new Vector3(star.radius * 1.4, 0, 0)));
  const where = v.flight.position.clone();
  hold(sim, 3, () => { v.flight.position.copy(where); v.flight.velocity.set(0, 0, 0); if (v.ai.mode === 'glide') v.ai.timer = 100; });
  assert.ok(v.dmg.hull < v.dmg.hullMax, 'the heat missed it');
  assert.equal(v.hidden, true, 'the heat showed it');
});

test('its edge arrow warns of danger through its tell and rake', async () => {
  const { dangerous } = await import('../src/ui/hud.js');
  assert.equal(dangerous({ role: 'veilwing', ai: { mode: 'tell' } }), true);
  assert.equal(dangerous({ role: 'veilwing', ai: { mode: 'rake' } }), true);
  assert.equal(dangerous({ role: 'veilwing', ai: { mode: 'glide' } }), false);
  assert.equal(dangerous({ role: 'mimic', ai: { mode: 'lunge' } }), true);
  assert.equal(dangerous({ role: 'dart', ai: {} }), false);
});

test('veiled over a surface it pulls up: a veilwing behind a player 25 over desert mesas lives', () => {
  const EAST = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
  const sim = createSim({ seed: 5, surface: { biome: 'desert' } });
  sim.invincible = true;
  const at = (x) => {
    const f = sim.player.flight;
    f.position.set(x, sim.terrain.surfaceAt(x, 0) + 25, 0);
    f.quaternion.copy(EAST);
    f.velocity.set(70, 0, 0);
  };
  at(-1200);
  const v = sim.spawnEnemy('veilwing', new Vector3(-1400, sim.terrain.surfaceAt(-1400, 0) + 40, 0), EAST);
  let veiled = 0, steps = 0;
  for (let i = 0; i < Math.round(30 / DT); i++) {
    at(-1200 + 70 * i * DT);
    if (v.ai.mode === 'glide') v.ai.timer = 100;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    steps++;
    if (v.hidden) veiled++;
  }
  assert.equal(v.alive, true, 'it flew into the ground');
  assert.ok(veiled > steps / 2, `veiled ${veiled} of ${steps} steps`);
});
