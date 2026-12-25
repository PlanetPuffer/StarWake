// The barbshell: a shell creature clamped to a hulk or a big rock; it opens, looses a fan of barbs and shuts again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { ROLE_STATS, SHELL_EVERY, SHELL_OPEN, SHELL_RANGE, SHELL_TELL, clamped } from '../src/sim/ai.js';
import { applyBreach } from '../src/sim/breach.js';
import { planWaves, roleMix } from '../src/sim/run.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BARB_COUNT, BARB_DAMAGE, BARB_SPEED, POINTS, SHELL_TAKES, createSim } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;

test('barbshells join wreck fields (0.12) and belts (0.08) from sector 3; the other creatures keep their shares', () => {
  assert.equal(share(roleMix(2, 'wrecks'), 'barbshell'), 0);
  assert.equal(share(roleMix(2, 'belt'), 'barbshell'), 0);
  assert.equal(share(roleMix(3, 'wrecks'), 'barbshell'), 0.12);
  assert.equal(share(roleMix(6, 'belt'), 'barbshell'), 0.08);
  assert.equal(share(roleMix(6, 'wrecks'), 'leech'), 0.2);
  assert.equal(share(roleMix(6, 'wrecks'), 'mimic'), 0.1);
  assert.equal(share(roleMix(6, 'belt'), 'mimic'), 0.1);
  assert.equal(share(roleMix(6, 'nebula'), 'barbshell'), 0);
  for (const env of ['wrecks', 'belt']) assert.ok(Math.abs(roleMix(6, env).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test('a wave holds at most two barbshells', () => {
  let seen = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'wrecks')) {
      const n = wave.filter((g) => g.role === 'barbshell').reduce((k, g) => k + g.count, 0);
      assert.ok(n <= 2, `${n} barbshells in a wave`);
      seen += n;
    }
  }
  assert.ok(seen > 30, `${seen} barbshells in 300 sectors`);
});

test('a barbshell is a creature of hull 75 for 220 points', () => {
  const s = ROLE_STATS.barbshell;
  assert.deepEqual([s.class, s.hull, s.creature, POINTS.barbshell], ['creature', 75, true, 220]);
});

// ---- The perch ----

/** A quiet arena with a mortal player (a deep hull and shield, no regen) held still. */
function quiet(loadout = {}) {
  const sim = arena(loadout);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  return sim;
}

const ahead = (sim, d) => forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(d).add(sim.player.flight.position);

/** One of the arena's rocks, brought `d` ahead of the player at `radius` (a rock, not a derelict). */
function rockAhead(sim, d, radius) {
  const rock = sim.asteroids.find((a) => !a.satellite);
  rock.pos.copy(ahead(sim, d));
  rock.radius = radius;
  rock.hp = rock.hpMax = 5000;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  return rock;
}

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

/** A barbshell clamped to a rock of `radius` `d` ahead. */
function shellAhead(sim, d = 300, radius = 24) {
  const rock = rockAhead(sim, d, radius);
  const [b] = sim.spawnGroup('barbshell');
  return { rock, b };
}

const mouth = (b) => forwardOf(b.flight.quaternion, new Vector3());

test('a barbshell clamps to a big rock: on its surface, its mouth out from the rock and toward you, and held there', () => {
  const sim = quiet();
  const { rock, b } = shellAhead(sim);
  assert.ok(b, 'none spawned');
  assert.equal(b.ai.perch, rock);
  assert.equal(clamped(b), true);
  const out = b.flight.position.clone().sub(rock.pos);
  assert.ok(out.length() > rock.radius && out.length() < rock.radius + b.radius, `${out.length().toFixed(1)} from a rock of ${rock.radius}`);
  assert.ok(mouth(b).dot(out.normalize()) > 0.999, 'its mouth is not out from the rock');
  assert.ok(mouth(b).dot(sim.player.flight.position.clone().sub(b.flight.position).normalize()) > 0.3, 'its mouth faces away from you');
  const at = b.flight.position.clone();
  hold(sim, 4);
  assert.ok(b.flight.position.distanceTo(at) < 1e-9, 'it moved');
});

test('a small rock is no perch: with none near it spawns loose, and drifts', () => {
  const sim = quiet();
  rockAhead(sim, 300, 10);
  const [b] = sim.spawnGroup('barbshell');
  assert.ok(b, 'none spawned');
  assert.equal(b.ai.perch, null);
  assert.equal(clamped(b), false);
  const at = b.flight.position.clone();
  hold(sim, 4);
  assert.ok(b.flight.position.distanceTo(at) > 1, 'a loose barbshell never moved');
});

test('in a wreck field it clamps to a hulk, clear of the hulk\'s other spheres and the rocks', () => {
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'wrecks' });
    sim.invincible = true;
    const h = sim.hulks[0];
    sim.player.flight.position.copy(h.pos).add(new Vector3(0, h.radius + 320, 0));
    const [b] = sim.spawnGroup('barbshell');
    assert.ok(b && sim.hulks.includes(b.ai.perch), `seed ${seed}: not on a hulk`);
    const at = b.flight.position;
    for (const o of [...sim.hulks, ...sim.asteroids]) {
      if (o === b.ai.perch || !o.alive) continue;
      assert.ok(at.distanceTo(o.pos) >= o.radius + b.radius - 1e-6, `seed ${seed}: inside an obstacle`);
    }
    const d = at.distanceTo(sim.player.flight.position);
    assert.ok(d > 150 && d < 700, `seed ${seed}: ${d.toFixed(0)} from you`);
  }
});

test('a sector\'s barbshell comes clamped, even as its first group', () => {
  const sim = createSim({ seed: 4, environment: 'wrecks', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  sim.waves[0].splice(0, Infinity, { role: 'barbshell', count: 1 });
  hold(sim, 12, () => {}, {}, () => sim.enemies.some((e) => e.role === 'barbshell'));
  const b = sim.enemies.find((e) => e.role === 'barbshell');
  assert.ok(b, 'none came');
  assert.equal(clamped(b), true);
});

test('a barbshell drawn first leaves the sector\'s first contact to the group after it: that one still comes from ahead', () => {
  for (const seed of [4, 5, 6, 7]) {
    const sim = createSim({ seed, environment: 'wrecks', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    sim.invincible = true;
    sim.waves[0].splice(0, Infinity, { role: 'barbshell', count: 1 }, { role: 'dart', count: 3 });
    hold(sim, 20, () => {}, {}, () => sim.enemies.some((e) => e.role === 'dart'));
    const lead = sim.enemies.find((e) => e.role === 'dart');
    assert.ok(lead, `seed ${seed}: no darts came`);
    const q = sim.player.flight.quaternion, off = lead.flight.position.clone().sub(sim.player.flight.position);
    assert.ok(off.dot(forwardOf(q, new Vector3())) >= 349, `seed ${seed}: the lead is not out ahead`);
    assert.ok(Math.abs(Math.abs(off.dot(rightOf(q, new Vector3()))) - 120) < 1, `seed ${seed}: the lead is not off to one side`);
    assert.ok(Math.abs(forwardOf(lead.flight.quaternion, new Vector3()).dot(forwardOf(q, new Vector3()))) < 0.1, `seed ${seed}: the lead is not crossing`);
  }
});

test('a surface never sends a barbshell (it has nothing to clamp to)', () => {
  const sim = createSim({ seed: 2, environment: 'wrecks', surface: { biome: 'rocky' }, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  const roles = [];
  for (let i = 0; i < 60; i++) {
    sim.spawnTimer = 0;
    for (const e of sim.enemies) if (!e.grounded && !e.hidden) e.alive = false;
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'spawn') roles.push(ev.ship.role);
  }
  assert.ok(roles.includes('leech'), `no creatures came: ${roles.join(' ')}`);
  assert.ok(!roles.includes('barbshell'), 'a barbshell came to a surface');
});

// ---- How it fights ----

const health = (sim) => sim.player.dmg.shield + sim.player.dmg.hull;
const barbs = (sim) => {
  const out = [];
  sim.projectiles.forEachActive((p) => { if (p.kind === 'barb') out.push(p); });
  return out;
};

/** What one bolt of `damage` (of `damageKind`) fired into `b`'s mouth takes off its hull, and the hit it reads as. */
function bite(sim, b, damage, damageKind = null) {
  const before = b.dmg.hull;
  const from = b.flight.position.clone().addScaledVector(mouth(b), 12);
  sim.projectiles.spawn({ pos: from, vel: mouth(b).multiplyScalar(-600), damage, owner: 'player', life: 0.1, radius: 0.6, damageKind });
  const events = hold(sim, 0.05);
  return { lost: before - b.dmg.hull, effect: events.find((e) => e.type === 'hit' && e.targetId === b.id)?.effect ?? null };
}

/** Hold `b` in `mode` with nothing due. */
const keep = (b, mode) => Object.assign(b.ai, { mode, timer: 100 });

test('shut, its shell takes a quarter of a hit and reads weak; open (and opening) it takes the whole', () => {
  const sim = quiet();
  const { b } = shellAhead(sim);
  keep(b, 'shut');
  const shut = bite(sim, b, 20);
  assert.ok(Math.abs(shut.lost - 20 * SHELL_TAKES) < 1e-6, `shut it lost ${shut.lost}`);
  assert.equal(shut.effect, 'weak');
  keep(b, 'tell');
  assert.ok(Math.abs(bite(sim, b, 20).lost - 20) < 1e-6, 'opening, the shell still held');
  keep(b, 'open');
  const open = bite(sim, b, 20);
  assert.ok(Math.abs(open.lost - 20) < 1e-6, `open it lost ${open.lost}`);
  assert.equal(open.effect, null);
  assert.ok(Math.abs(bite(sim, b, 20, 'kinetic').lost - 30) < 1e-6, 'kinetic is not its best answer');
  assert.equal(SHELL_TAKES, 0.25);
});

test('a breach lets damage through the closed shell while it holds', () => {
  const sim = quiet();
  const { b } = shellAhead(sim);
  keep(b, 'shut');
  assert.ok(applyBreach(b.breach, 2, 6, false));
  assert.ok(Math.abs(bite(sim, b, 10).lost - 20) < 1e-6, 'the shell held against a breach');
});

test('the shell takes a quarter of the world\'s damage too: a star\'s heat', () => {
  const burn = (mode) => {
    const sim = quiet();
    const star = sim.bodies.find((x) => x.kind === 'star');
    const b = sim.spawnEnemy('barbshell', star.pos.clone().add(new Vector3(star.radius * 1.4, 0, 0)));
    hold(sim, 2, () => { keep(b, mode); b.flight.position.copy(star.pos).add(new Vector3(star.radius * 1.4, 0, 0)); b.flight.velocity.set(0, 0, 0); });
    return b.dmg.hullMax - b.dmg.hull;
  };
  const shut = burn('shut'), open = burn('open');
  assert.ok(open > 0, 'the heat missed it');
  assert.ok(Math.abs(shut - open * SHELL_TAKES) < 1e-6, `shut ${shut}, open ${open}`);
});

test('with you in front within 500 it opens for 1 s, looses a fan of five slow barbs, stays open 2 s and shuts for 5', () => {
  const sim = quiet();
  sim.invincible = true;
  const { b } = shellAhead(sim);
  const seen = [];
  let mode = b.ai.mode, since = 0, volleys = 0;
  for (let t = 0; t < 30; t += DT) {
    hold(sim, DT);
    since += DT;
    if (b.ai.mode !== mode) {
      seen.push([mode, since]);
      if (mode === 'tell') {
        const fan = barbs(sim);
        assert.equal(fan.length, BARB_COUNT, `${fan.length} barbs`);
        for (const p of fan) {
          assert.ok(p.owner === 'enemy' && Math.abs(p.vel.length() - BARB_SPEED) < 1, 'not an enemy barb at its speed');
          assert.ok(p.life * BARB_SPEED > SHELL_RANGE, 'a barb falls short of its range');
        }
        volleys++;
      }
      mode = b.ai.mode;
      since = 0;
    }
  }
  assert.ok(volleys >= 3, `${volleys} volleys in 30 s`);
  assert.ok(BARB_SPEED < 0.5 * TUNING_DEFAULTS.enemyBoltSpeed, 'barbs are not slow');
  const lasted = (m) => seen.filter(([k]) => k === m).map(([, s]) => s);
  for (const s of lasted('tell')) assert.ok(Math.abs(s - SHELL_TELL) < 0.05, `a tell of ${s}`);
  for (const s of lasted('open')) assert.ok(Math.abs(s - SHELL_OPEN) < 0.05, `open ${s}`);
  for (const s of lasted('shut').slice(1)) assert.ok(Math.abs(s - SHELL_EVERY) < 0.05, `shut ${s}`);
  assert.deepEqual([SHELL_TELL, SHELL_OPEN, SHELL_EVERY, SHELL_RANGE, BARB_COUNT], [1, 2, 5, 500, 5]);
});

test('it stays shut with you behind its shell, or beyond 500 before it', () => {
  for (const where of ['behind', 'far']) {
    const sim = quiet();
    const { rock, b } = shellAhead(sim);
    const out = mouth(b);
    const spot = where === 'behind'
      ? rock.pos.clone().addScaledVector(out, -(rock.radius + 150))
      : b.flight.position.clone().addScaledVector(out, SHELL_RANGE + 40);
    hold(sim, 12, () => sim.player.flight.position.copy(spot));
    assert.equal(b.ai.mode, 'shut', `it opened with you ${where}`);
    assert.equal(barbs(sim).length, 0);
  }
});

test('its fan spreads evenly about its aim at you, and a barb hurts by the damage scale', () => {
  const sim = quiet();
  sim.difficulty = { ...sim.difficulty, damage: 1.5 };
  const { b } = shellAhead(sim, 250);
  hold(sim, 12, () => {}, {}, () => barbs(sim).length > 0);
  const dirs = barbs(sim).map((p) => p.vel.clone().normalize());
  const aim = sim.player.flight.position.clone().sub(b.flight.position).normalize();
  const angles = dirs.map((d) => d.angleTo(aim)).sort((x, y) => x - y);
  assert.ok(angles[0] < 0.01, 'no barb aimed at you');
  assert.ok(Math.abs(angles[1] - angles[2]) < 0.01 && Math.abs(angles[3] - angles[4]) < 0.01 && angles[4] > angles[2] + 0.05, angles.map((a) => a.toFixed(3)).join(' '));
  const before = health(sim);
  hold(sim, 4);
  const lost = before - health(sim);
  const per = BARB_DAMAGE * 1.5;
  assert.ok(lost > 0 && Math.abs(lost / per - Math.round(lost / per)) < 1e-6, `lost ${lost}, ${per} a barb`);
});

test('barbs are enemy shots: a flare on their path sets them off', () => {
  const sim = quiet();
  sim.invincible = true;
  const { b } = shellAhead(sim, 300);
  hold(sim, 12, () => {}, {}, () => barbs(sim).length > 0);
  const fan = barbs(sim);
  const centre = fan.reduce((best, p) => (p.vel.clone().normalize().angleTo(sim.player.flight.position.clone().sub(b.flight.position)) < best.vel.clone().normalize().angleTo(sim.player.flight.position.clone().sub(b.flight.position)) ? p : best));
  const on = centre.pos.clone().addScaledVector(centre.vel.clone().normalize(), 60);
  sim.flares.spawn({ pos: on, vel: new Vector3(), life: 5 });
  const events = hold(sim, 1);
  assert.ok(!centre.active || centre.kind !== 'barb', 'the barb flew through the flare');
  assert.ok(events.some((e) => e.type === 'flareOut' && e.soaked), 'no flare went off');
});

test('if its rock breaks it drifts loose, still fighting', () => {
  const sim = quiet();
  sim.invincible = true;
  const { rock, b } = shellAhead(sim, 300);
  keep(b, 'shut');
  const behind = rock.pos.clone().addScaledVector(mouth(b), -(rock.radius + 5));
  sim.projectiles.spawn({ pos: behind, vel: rock.pos.clone().sub(behind).normalize().multiplyScalar(420), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  hold(sim, 0.1);
  assert.equal(rock.alive, false, 'the rock stands');
  assert.ok(b.alive, 'it died with its rock');
  assert.equal(clamped(b), false);
  b.ai.timer = 0;
  const at = b.flight.position.clone();
  let fired = false;
  hold(sim, 10, () => { if (barbs(sim).length > 0) fired = true; });
  assert.ok(b.flight.position.distanceTo(at) > 5, 'it never drifted');
  assert.ok(fired, 'loose, it never fired');
});

test('a stun as it opens spoils its volley and leaves it open; the next volley still comes', () => {
  const sim = quiet();
  sim.invincible = true;
  const { b } = shellAhead(sim);
  hold(sim, 12, () => {}, {}, () => b.ai.mode === 'tell');
  assert.equal(b.ai.mode, 'tell');
  b.stun = 1;
  hold(sim, 1.5);
  assert.equal(barbs(sim).length, 0, 'it loosed its volley stunned');
  assert.equal(b.ai.mode, 'open');
  let fired = false;
  hold(sim, 12, () => { if (barbs(sim).length > 0) fired = true; });
  assert.ok(fired, 'it never fired again after a stun');
});

// ---- Its look, colour and entry ----

test('a barbshell is two valves, the upper one hinged at the back, over glowing flesh; its mouth is at the front', async () => {
  const { planShip } = await import('../src/gen/shipplan.js');
  for (let seed = 0; seed < 10; seed++) {
    const plan = planShip(createRng(seed), 'barbshell');
    const valves = plan.parts.filter((p) => p.kind === 'valve');
    assert.equal(valves.length, 2);
    assert.equal(valves.filter((p) => p.hinged).length, 1, 'not one hinged valve');
    assert.ok(plan.parts.some((p) => p.material === 'glow'), 'no glow within');
    assert.ok(plan.hinge && plan.hinge[2] > 0, 'its hinge is not at the back');
    assert.ok(plan.guns.length === 1 && plan.guns[0][2] < 0, 'its mouth is not at the front');
  }
});

test('drawn, its upper valve swings open on the hinge: shut, opening through the tell, open after the volley', async () => {
  const { buildShipMesh, shellOpen } = await import('../src/render/ships.js');
  const { planShip } = await import('../src/gen/shipplan.js');
  const { pickPalette } = await import('../src/gen/palettes.js');
  const plan = planShip(createRng(2), 'barbshell');
  const mesh = buildShipMesh(plan, pickPalette(createRng(2), 'creature', 'barbshell'));
  const [shell] = mesh.children, { uShape } = shell.material.userData.creature;
  assert.ok(shell.geometry.attributes.aShell.array.some((s) => s === 1), 'nothing on it hinges');
  mesh.userData.setLid(0.6);
  assert.ok(Math.abs(uShape.value.y * 0.5 - 0.6) < 1e-9);
  const ship = (mode, timer) => ({ ai: { mode, timer } });
  assert.equal(shellOpen(ship('shut', 3)), 0);
  assert.equal(shellOpen(ship('open', 1)), 1);
  assert.equal(shellOpen(ship('tell', SHELL_TELL)), 0);
  assert.ok(shellOpen(ship('tell', SHELL_TELL / 2)) === 1, 'not open by the middle of its tell');
  const quarter = shellOpen(ship('tell', SHELL_TELL - 0.1));
  assert.ok(quarter > 0 && quarter < 1, 'it snaps open');
});

test('barbs draw in the bolt instancing with a look of their own', async () => {
  const { boltShape } = await import('../src/render/effects.js');
  assert.notEqual(boltShape('barb', 'enemy'), boltShape('bolt', 'enemy'));
});

test('a barbshell is red and a Creature; its arrow shows at any range and warns of its tell', async () => {
  const { typeColor } = await import('../src/gen/palettes.js');
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  const { arrowRange, dangerous } = await import('../src/ui/hud.js');
  assert.equal(typeColor('barbshell').name, 'Red');
  assert.ok(ENCOUNTER_SECTIONS.find((s) => s.title === 'Creatures').ids.includes('barbshell'));
  const facts = encounterFacts('barbshell');
  assert.equal(facts.name, 'Barbshell');
  assert.ok(/kinetic/i.test(facts.tip) && /breach|penetrat/i.test(facts.tip), facts.tip);
  assert.equal(arrowRange({ role: 'barbshell' }), Infinity);
  assert.ok(arrowRange({ role: 'dart' }) < Infinity);
  assert.equal(dangerous({ role: 'barbshell', ai: { mode: 'tell' } }), true);
  assert.equal(dangerous({ role: 'barbshell', ai: { mode: 'shut' } }), false);
});
