// Derelict satellites: planned from the sector seed, clear of everything, per environment; broken open for one drop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { ENVIRONMENTS, STAR_HEAT_RANGE, planSector } from '../src/gen/scene.js';
import { CLEAR_RADIUS, FIELD_RADIUS, ROCK_EXTENT } from '../src/gen/field.js';
import { hulkSpheres } from '../src/gen/hulks.js';
import { SATELLITE_COUNTS, SATELLITE_DESIGNS, SATELLITE_NAMES, SATELLITE_RADIUS } from '../src/gen/satellites.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const len = (a) => Math.hypot(...a);

test('six designs, each named, and a count range for every environment', () => {
  assert.deepEqual(SATELLITE_DESIGNS, ['comsat', 'dish', 'telescope', 'sentry', 'station', 'depot']);
  assert.ok(SATELLITE_DESIGNS.every((d) => SATELLITE_NAMES[d]));
  assert.deepEqual(SATELLITE_COUNTS, { wrecks: [6, 9], ringed: [4, 6], belt: [3, 5], nebula: [2, 4], corona: [2, 3] });
  assert.deepEqual(Object.keys(SATELLITE_COUNTS).sort(), [...ENVIRONMENTS].sort());
  assert.deepEqual(SATELLITE_RADIUS, [8, 20], 'twice the size they first came at (4 to 10)');
});

test('each environment holds its count of derelicts (all of them, nearly always), twice that in a salvage field', () => {
  for (const env of ENVIRONMENTS) {
    const [lo, hi] = SATELLITE_COUNTS[env];
    let placed = 0, wanted = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const n = planSector(seed, env).satellites.length;
      const m = planSector(seed, env, { salvage: true }).satellites.length;
      assert.ok(n <= hi, `${env} ${seed}: ${n}`);
      assert.ok(m <= 2 * hi && m >= n, `${env} ${seed}: salvage ${m} against ${n}`);
      placed += n;
      wanted += lo;
    }
    assert.ok(placed >= wanted, `${env}: too few placed`);
    const salvage = Array.from({ length: 40 }, (_, i) => planSector(i + 1, env, { salvage: true }).satellites.length);
    assert.ok(Math.min(...salvage) >= 2 * lo - 1, `${env}: a salvage field ${Math.min(...salvage)}`);
  }
});

test('every derelict is one of the designs, radius 8 to 20, inside the field and clear of the spawn, the rocks, the hulks and each other', () => {
  for (const env of ENVIRONMENTS) {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = planSector(seed, env, { salvage: true });
      const hulks = hulkSpheres(plan.wrecks);
      for (const [i, s] of plan.satellites.entries()) {
        assert.ok(SATELLITE_DESIGNS.includes(s.design));
        assert.ok(s.radius >= 8 && s.radius <= 20, `${s.radius}`);
        assert.ok(len(s.pos) <= FIELD_RADIUS && len(s.pos) - s.radius >= CLEAR_RADIUS, `${env} ${seed}: out of place`);
        for (const o of [...plan.asteroids, ...hulks, ...plan.satellites.slice(i + 1)]) {
          assert.ok(dist(o.pos, s.pos) >= (o.radius + s.radius) * ROCK_EXTENT, `${env} ${seed}: a derelict touches something`);
        }
        assert.equal(s.axis.length, 3);
        assert.ok(s.spin > 0 && s.spin <= 0.25, 'a derelict tumbles slowly');
      }
    }
  }
});

test('each environment places them its own way: near hulks, in the ring plane, in the clouds, out of the heat', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const wrecks = planSector(seed, 'wrecks');
    const hulks = hulkSpheres(wrecks.wrecks);
    for (const s of wrecks.satellites) assert.ok(hulks.some((h) => dist(h.pos, s.pos) - h.radius < 250), 'a wreck-field derelict far from every hulk');
    const ringed = planSector(seed, 'ringed');
    const n = ringed.planets[0].axis; // the ringed giant's: its rings lie in the field's plane
    for (const s of ringed.satellites) assert.ok(Math.abs(s.pos[0] * n[0] + s.pos[1] * n[1] + s.pos[2] * n[2]) <= 45, 'off the ring plane');
    const nebula = planSector(seed, 'nebula');
    for (const s of nebula.satellites) assert.ok(nebula.clouds.some((c) => dist(c.pos, s.pos) <= c.radius), 'a nebula derelict outside every cloud');
    const corona = planSector(seed, 'corona');
    for (const s of corona.satellites) assert.ok(dist(corona.star.pos, s.pos) - s.radius > corona.star.radius * STAR_HEAT_RANGE, 'a corona derelict in the heat');
  }
});

test("derelicts come from their own stream: a seed's rocks, hulks, bodies and clouds are unchanged by them", () => {
  for (const env of ENVIRONMENTS) {
    for (const seed of [3, 17]) {
      const { satellites, ...plain } = planSector(seed, env);
      const { satellites: more, ...salvage } = planSector(seed, env, { salvage: true });
      assert.deepEqual(salvage, plain);
      assert.deepEqual(planSector(seed, env).satellites, satellites, 'not reproducible');
    }
  }
});

// ---- In the sim ----

import { Vector3 } from 'three';
import { createSim, rockHp } from '../src/sim/world.js';
import { DT, breakRock, controls, landed } from './simkit.js';

const derelicts = (sim) => sim.asteroids.filter((a) => a.satellite);

test("the sim's rock list carries the sector's derelicts, each a rock with its design and a rock's hit points", () => {
  for (const env of ENVIRONMENTS) {
    const sim = createSim({ seed: 9, environment: env });
    const d = derelicts(sim);
    assert.equal(d.length, sim.plan.satellites.length);
    for (const [i, a] of d.entries()) {
      const s = sim.plan.satellites[i];
      assert.equal(a.satellite, s.design);
      assert.deepEqual(a.pos.toArray(), s.pos);
      assert.equal(a.hp, rockHp(s.radius));
      assert.equal(a.alive, true);
    }
  }
  const salvage = createSim({ seed: 9, environment: 'belt', sector: { number: 2, boss: 'carrier', hull: null, score: 0, slot: 0, twist: 'salvage' } });
  assert.equal(derelicts(salvage).length, planSector(9, 'belt', { salvage: true }).satellites.length);
});

test('your fire breaks a derelict into one drop, a hull patch about one time in three, else a credit chip or a consumable: no pieces, no score', () => {
  let hull = 0, chips = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const sim = createSim({ seed, environment: 'wrecks' });
    sim.invincible = true;
    for (const a of derelicts(sim)) {
      const score = sim.score, combo = sim.combo;
      const events = breakRock(sim, a);
      assert.equal(a.alive, false);
      const brk = events.find((ev) => ev.type === 'asteroidBreak');
      assert.equal(brk.satellite, true);
      assert.equal(events.filter((ev) => ev.type === 'asteroidSpawn').length, 0, 'a derelict broke into rocks');
      const drops = events.filter((ev) => ev.type === 'drop');
      assert.equal(drops.length, 1, 'not one drop');
      if (drops[0].kind === 'hull') hull++;
      else { assert.ok(['credits', 'consumable'].includes(drops[0].kind), drops[0].kind); chips++; } // see supplydrops.test.js
      assert.equal(sim.score, score);
      assert.equal(sim.combo, combo);
    }
  }
  const share = hull / (hull + chips);
  assert.ok(hull + chips > 200 && Math.abs(share - 1 / 3) < 0.07, `${hull} patches of ${hull + chips}`);
});

test("an enemy's shot that breaks a derelict leaves nothing", () => {
  const sim = createSim({ seed: 4, environment: 'wrecks' });
  sim.invincible = true;
  const a = derelicts(sim)[0];
  const from = a.pos.clone().add(new Vector3(0, a.radius + 5, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  const events = sim.drainEvents();
  assert.equal(a.alive, false);
  assert.equal(events.filter((ev) => ev.type === 'drop').length, 0);
});

test("a rock's pieces never take a broken derelict's slot", () => {
  const sim = createSim({ seed: 6, environment: 'belt' });
  sim.invincible = true;
  const d = derelicts(sim);
  for (const a of d) breakRock(sim, a);
  for (const rock of sim.asteroids.filter((a) => !a.satellite && a.alive && a.radius > 5).slice(0, 12)) breakRock(sim, rock);
  for (const a of d) assert.equal(sim.asteroids[a.index], a, 'a piece took a derelict slot');
});

test("each design's geometry and light sit inside the collision sphere, so what you see is what you hit, and nothing on it is lit", async () => {
  const { satelliteGeometry } = await import('../src/render/satellites.js');
  const { LIGHTS, UNIT } = await import('../src/gen/shipkit/deadsatellites.js');
  const { SLOTS } = await import('../src/gen/shipkit/kit.js');
  for (const design of SATELLITE_DESIGNS) {
    const { position: p, slot } = satelliteGeometry(design).attributes;
    let far = 0;
    for (let i = 0; i < p.count; i++) {
      far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) / UNIT);
      assert.ok(!['lamp', 'fire', 'vein', 'fibre'].includes(SLOTS[slot.getX(i)]), `${design}: a light on it, as on a live one`);
    }
    assert.ok(far <= 1, `${design}: a vertex at ${far.toFixed(3)}`);
    assert.ok(far >= 0.9, `${design}: it fills too little of its sphere (${far.toFixed(3)})`);
    assert.ok(Math.hypot(...LIGHTS[design]) + 0.09 <= 1, `${design}: its light pokes out`);
    const { count } = p;
    assert.ok(count / 3 < 2600, `${design}: ${count / 3} triangles`);
  }
});

test('shot open, a derelict comes apart in pieces of itself, which fly off it and are gone', async () => {
  const { Group } = await import('three');
  const { brokenSatellite } = await import('../src/render/satellites.js');
  const { cutMesh, createWreckage } = await import('../src/render/wreckage.js');
  const sim = createSim({ seed: 9, environment: 'wrecks' });
  for (const design of SATELLITE_DESIGNS) {
    const rock = { ...derelicts(sim)[0], satellite: design }, { root, cells } = brokenSatellite(rock, 3);
    const pieces = cutMesh(root, cells);
    assert.ok(pieces.length >= 5 && pieces.every((g) => g && g.attributes.position.count > 30), `${design}: ${pieces.map((g) => g?.attributes.position.count)}`);
    const group = new Group(), wreckage = createWreckage(group, { smoke() {}, sparks() {}, room: () => 0 }, new Vector3(), { fires: [] }), before = group.children.length;
    wreckage.burst(root, cells, rock.radius);
    assert.equal(wreckage.visual, cells.length);
    for (const c of group.children.slice(before)) assert.ok(c.position.distanceTo(rock.pos) <= rock.radius, 'it starts where it was');
    for (let i = 0; i < 80; i++) wreckage.update(0.05, null);
    assert.equal(wreckage.visual, 0);
    wreckage.dispose();
  }
});

test("a corona's burnt derelict comes apart in burnt pieces", async () => {
  const { brokenSatellite, scorchedIn } = await import('../src/render/satellites.js');
  const bright = (environment) => {
    const sim = createSim({ seed: 9, environment }), { root } = brokenSatellite({ ...derelicts(sim)[0], satellite: 'station' }, 0, scorchedIn(sim)), c = root.children[0].userData.paintOf(0, new Color());
    return c.r + c.g + c.b;
  };
  assert.ok(bright('corona') < 0.2 * bright('wrecks'), `${bright('corona')} against ${bright('wrecks')}`);
});

/** What a derelict (or, with `target` 'rock', a big rock) of seed 4's wreck field loses to `fire`, given the sim and it. */
function lossTo(fire, target = 'satellite') {
  const sim = createSim({ seed: 4, environment: 'wrecks' });
  sim.invincible = true;
  sim.enemies.length = 0;
  const a = target === 'satellite' ? derelicts(sim)[0] : sim.asteroids.find((r) => !r.satellite && r.radius > 6);
  const from = a.pos.clone().add(new Vector3(0, a.radius + 5, 0));
  fire(sim, from);
  for (let i = 0; i < 10; i++) sim.step(DT, controls(sim));
  return a.hpMax - a.hp;
}

test("your weapons meet a derelict as a structure: your missiles, flak and mines hit it half again as hard; a bolt takes its kind's matchup", async () => {
  const { multiplier } = await import('../src/sim/matchups.js');
  const boost = multiplier('explosive', 'structure');
  assert.ok(boost > 1);
  const missile = (owner) => (sim, from) => sim.ordnance.spawn({ kind: 'missile', pos: from, vel: new Vector3(0, -300, 0), damage: 10, life: 1, owner, damageKind: 'explosive' });
  const flak = (owner) => (sim, from) => sim.ordnance.spawn({ kind: 'flak', pos: from, vel: new Vector3(0, -300, 0), damage: 10, blast: 12, fuse: 6, life: 1, owner, damageKind: 'explosive' });
  const bolt = (owner) => (sim, from) => sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 2, owner, life: 1, radius: 0.6, damageKind: 'energy' });
  assert.ok(Math.abs(lossTo(missile('player')) - 10 * boost) < 1e-9, 'a missile that strikes one');
  assert.ok(Math.abs(lossTo(flak('player')) - 10 * boost) < 1e-9, 'a flak shell bursting on one');
  assert.equal(lossTo(bolt('player')), 2 * multiplier('energy', 'structure'));
  assert.equal(lossTo(missile('enemy')), 0, "an enemy's missile stops on it, as on any rock");
  assert.equal(lossTo(flak('enemy')), 0, "an enemy's burst never reaches it");
  assert.equal(lossTo(bolt('enemy')), 2, "an enemy's bolt takes the raw amount");
  assert.equal(lossTo(missile('player'), 'rock'), 0, 'a rock still stops a missile unhurt');
  assert.equal(lossTo(flak('player'), 'rock'), 0, "nor does a burst break rocks");
});

test("a body grinding through a derelict breaks it, and it leaves nothing: no drop, no defeat", () => {
  const sim = createSim({ seed: 4, environment: 'wrecks' });
  sim.invincible = true;
  const a = derelicts(sim)[0];
  const drops = () => sim.pickups.filter((p) => p.alive).length;
  const before = drops();
  const boss = landed(sim.spawnBoss(a.pos.clone(), 'devilfish')); // a boss grinds what it passes through
  for (let i = 0; i < 5 && a.alive; i++) {
    boss.flight.position.copy(a.pos);
    boss.stun = 1e3;
    sim.step(DT, controls(sim));
  }
  assert.equal(a.alive, false, 'the boss did not break it');
  assert.equal(drops(), before);
  assert.equal(sim.defeated.derelict ?? 0, 0);
});

test('the Encounters tab has a Satellites section after Creatures, holding the derelict; breaking one with your fire counts it', async () => {
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  const titles = ENCOUNTER_SECTIONS.map((s) => s.title);
  assert.equal(titles.indexOf('Satellites'), titles.indexOf('Creatures') + 1);
  assert.equal(ENCOUNTER_SECTIONS.find((s) => s.title === 'Satellites').ids[0], 'derelict');
  const f = encounterFacts('derelict');
  assert.equal(f.section, 'Satellites');
  assert.equal(f.class, 'structure');
  assert.equal(f.points, 0, 'a derelict scores nothing');
  assert.equal(f.color, null, 'a derelict has no type colour');
  assert.match(f.description, /hull patch/);
  assert.match(f.description, /credit chip/);
  assert.equal(f.found.from, 1);
  assert.match(f.found.places.join(' '), /Every environment/);
  assert.match(f.found.places.join(' '), /wreck field/i);
  const sim = createSim({ seed: 4, environment: 'wrecks' });
  sim.invincible = true;
  breakRock(sim, derelicts(sim)[0]);
  assert.equal(sim.defeated.derelict, 1);
});

test("the derelict's entry quotes a middling one, radius 14 (the middle of 8 to 20), and its show stages one that size", async () => {
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  const { encounterVariants } = await import('../src/sim/encountervariants.js');
  const { stageShow } = await import('../src/sim/show.js');
  const { BASE_SHIP } = await import('../src/sim/progress.js');
  const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
  const { DEFAULT_LOADOUT } = await import('../src/sim/loadout.js');
  assert.equal(encounterFacts('derelict').hull, Math.round(rockHp(14)));
  for (const variant of encounterVariants('derelict', {})) {
    const { staged } = stageShow({ id: 'derelict', variant, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    assert.deepEqual(staged.rocks.map((r) => r.radius), [14], variant.design);
  }
});

test("the lance's rock pass reaches a derelict on its line, as a structure, as a bolt's hit does", async () => {
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const { kindOf, multiplier } = await import('../src/sim/matchups.js');
  const { statsFor } = await import('../src/sim/arsenal.js');
  const { Matrix4 } = await import('three');
  const sim = createSim({ seed: 4, environment: 'wrecks', loadout: mergeLoadout({ secondaries: [{ id: 'lance', level: 1 }, null, null] }) });
  sim.invincible = true;
  sim.enemies.length = 0;
  const a = derelicts(sim)[0];
  const f = sim.player.flight;
  f.position.copy(a.pos).add(new Vector3(0, 0, a.radius + 60));
  f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, a.pos, new Vector3(0, 1, 0)));
  const held = (on) => () => {
    f.velocity.set(0, 0, 0);
    return controls(sim, { secondary: on });
  };
  for (let i = 0; i < Math.round(1.3 / DT); i++) sim.step(DT, held(true)());
  sim.player.secondaries[0].chargeT = sim.player.secondaries[0].stats.chargeTime; // the minimum shot, no overcharge
  sim.drainEvents();
  sim.step(DT, held(false)());
  assert.ok(sim.drainEvents().some((ev) => ev.type === 'beam' && ev.owner === 'player'), 'no beam');
  const want = statsFor('lance', 1).damage * multiplier(kindOf('lance'), 'structure');
  assert.ok(Math.abs(a.hpMax - a.hp - want) < 1e-9, `it took ${a.hpMax - a.hp}, not ${want}`);
});

// ---------- drawn ----------

test('the one with a recording has a slow amber light, seen from afar, and no white one; broken, neither', async () => {
  const { PerspectiveCamera } = await import('three');
  const { amberAt, createSatellites } = await import('../src/render/satellites.js');
  const plain = createSatellites(createSim({ seed: 9, environment: 'belt' }));
  const sim = createSim({ seed: 9, environment: 'belt', sector: { number: 2, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null, voyage: { holds: 0, waiting: [] } } });
  const view = createSatellites(sim), camera = new PerspectiveCamera();
  assert.equal(view.object.children.length, plain.object.children.length + 1, 'one mesh more, and only here');
  const light = view.object.children.at(-1), { amber } = sim.voyage;
  const lit = Array.from({ length: 72 }, (_, i) => amberAt(i / 10));
  assert.ok(Math.max(...lit) > 0.99 && lit.filter((x) => x === 0).length > 30, 'it swells, and is dark half the time');
  camera.position.copy(amber.pos).add(new Vector3(0, 0, 100));
  view.update(0.9, camera);
  assert.equal(light.visible, true);
  assert.ok(light.position.distanceTo(amber.pos) <= amber.radius);
  const near = light.scale.x;
  camera.position.z += 1500;
  view.update(0.9, camera);
  assert.ok(light.scale.x > near, 'its glow holds its size on the screen far off');
  view.update(2.5, camera);
  assert.equal(light.visible, false, 'dark between');
  amber.alive = false;
  view.update(0.9, camera);
  assert.equal(light.visible, false);
  view.dispose();
});

test("the rocks' view gives a derelict no slot and counts none: every rock instance is a rock", async () => {
  const { Matrix4, PerspectiveCamera, Quaternion: Q } = await import('three');
  const { createAsteroids } = await import('../src/render/asteroids.js');
  const sim = createSim({ seed: 9, environment: 'wrecks' });
  const view = createAsteroids(sim, () => () => {});
  view.update(0, new PerspectiveCamera());
  const rocks = sim.asteroids.filter((a) => !a.satellite);
  assert.ok(derelicts(sim).length > 0, 'no derelicts to leave out');
  const meshes = view.object.children.filter((o) => o.isInstancedMesh), drawn = meshes.reduce((n, mesh) => n + mesh.count, 0);
  assert.equal(drawn, rocks.length, 'one instance a rock, none a derelict');
  const m = new Matrix4(), p = new Vector3(), q = new Q(), s = new Vector3();
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, s);
      for (const d of derelicts(sim)) assert.ok(p.distanceTo(d.pos) > 1e-3, 'a rock instance drawn on a derelict');
    }
  }
});

test("the satellites' view hides a broken derelict and its light, and each light blinks on its own derelict", async () => {
  const { Matrix4, Quaternion: Q } = await import('three');
  const { BLINK_EVERY, BLINK_ON, BLINK_STAGGER, createSatellites } = await import('../src/render/satellites.js');
  const sim = createSim({ seed: 9, environment: 'wrecks' });
  sim.invincible = true;
  const view = createSatellites(sim);
  const [meshes, lights] = [view.object.children.slice(0, -1), view.object.children.at(-1)];
  const m = new Matrix4(), p = new Vector3(), q = new Q(), s = new Vector3();
  const drawn = (mesh, i) => {
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    return s.x > 0 ? p.clone() : null;
  };
  const all = derelicts(sim);
  assert.ok(all.length >= 2, 'too few derelicts to tell their lights apart');
  // A time at which only derelict `a`'s light is on.
  for (const a of all) {
    let t = null;
    for (let k = 0; k < 2400 && t === null; k++) {
      const at = k * 0.001;
      const on = (d) => (at + d.index * BLINK_STAGGER) % BLINK_EVERY < BLINK_ON;
      if (on(a) && all.every((d) => d === a || !on(d))) t = at;
    }
    assert.ok(t !== null, `no time when derelict ${a.index}'s light alone is on`);
    view.update(t);
    const lit = [];
    for (let i = 0; i < lights.count; i++) { const at = drawn(lights, i); if (at) lit.push(at); }
    assert.equal(lit.length, 1, `${lit.length} lights on at ${t}`);
    assert.ok(lit[0].distanceTo(a.pos) < a.radius, "a light blinks off its derelict");
  }
  const broken = all[0];
  breakRock(sim, broken);
  view.update(0);
  const shown = meshes.flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => drawn(mesh, i))).filter(Boolean);
  assert.equal(shown.length, all.length - 1, 'the broken derelict is still drawn');
  assert.ok(shown.every((at) => at.distanceTo(broken.pos) > 1e-3));
  for (const t of [0, 0.5, 1, 1.5, 2]) {
    view.update(t);
    for (let i = 0; i < lights.count; i++) {
      const at = drawn(lights, i);
      assert.ok(!at || at.distanceTo(broken.pos) > broken.radius, "a broken derelict's light blinks");
    }
  }
  view.dispose();
});
