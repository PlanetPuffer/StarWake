// The needlefin shoal: six small fins that circle, bunch and stream through you; flares meet and burn them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS, SHOAL_EVERY, SHOAL_RANGE, SHOAL_RUN, SHOAL_SIZE, SHOAL_TELL } from '../src/sim/ai.js';
import { WAVE_WEIGHT, planWaves, roleMix } from '../src/sim/run.js';
import { FINS_PER_SLOT, FIN_NIP, MAX_ENEMIES, MAX_SHOALS, POINTS, createSim } from '../src/sim/world.js';
import { MAX_HOSTILES } from '../src/sim/hostiles.js';
import { DT, controls } from './simkit.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;

/** A sector of a run in a ringed giant's field, the player still and (unless asked) invincible. */
function ringed(number = 4, seed = 3, invincible = true) {
  const sim = createSim({ seed, environment: 'ringed', sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
  sim.invincible = invincible;
  for (const e of sim.enemies) e.alive = false; // no hostile satellite or anything else
  sim.step(DT, controls(sim));
  sim.phase = 'free';
  return sim;
}

function hold(sim, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    sim.player.flight.velocity.set(0, 0, 0);
    each();
    sim.step(DT, controls(sim));
  }
}

const shoalAt = (sim, d = SHOAL_RANGE) => sim.spawnGroup('needlefin', sim.player.flight.position.clone().add(new Vector3(0, 0, -d)));

test('needlefins join ringed giants (0.12) and coronas (0.08) from sector 2; the other creatures keep their shares', () => {
  assert.equal(share(roleMix(1, 'ringed'), 'needlefin'), 0);
  assert.equal(share(roleMix(2, 'ringed'), 'needlefin'), 0.12);
  assert.equal(share(roleMix(5, 'corona'), 'needlefin'), 0.08);
  assert.equal(share(roleMix(5, 'ringed'), 'leech'), 0.08);
  assert.equal(share(roleMix(5, 'corona'), 'jelly'), 0.08);
  assert.equal(share(roleMix(5, 'belt'), 'needlefin'), 0);
  for (const env of ['ringed', 'corona']) assert.ok(Math.abs(roleMix(6, env).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test('a wave holds at most one shoal, a group of one weighing 3', () => {
  assert.equal(WAVE_WEIGHT.needlefin, 3);
  let shoals = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'ringed')) {
      const fins = wave.filter((g) => g.role === 'needlefin');
      assert.ok(fins.length <= 1);
      for (const g of fins) assert.equal(g.count, 1);
      shoals += fins.length;
    }
  }
  assert.ok(shoals > 50, `${shoals} shoals in 300 sectors`);
});

test('a shoal spawns whole, sharing one shoal, its fins a third of a ship each under MAX_ENEMIES; at most MAX_SHOALS live', () => {
  const s = ROLE_STATS.needlefin;
  assert.deepEqual([s.class, s.hull, POINTS.needlefin, SHOAL_SIZE], ['creature', 8, 30, 6]);
  const sim = ringed();
  const fins = shoalAt(sim);
  assert.equal(fins.length, SHOAL_SIZE);
  assert.ok(fins.every((f) => f.ai.shoal === fins[0].ai.shoal));
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  assert.equal(n, MAX_ENEMIES - SHOAL_SIZE / FINS_PER_SLOT, 'a shoal takes the room of two ships');
  const full = ringed();
  for (let i = 0; i < MAX_ENEMIES - 1; i++) full.spawnEnemy('strafer', new Vector3(i * 40 - 200, 200, -300));
  assert.equal(shoalAt(full).length, 0, 'a shoal spawned into room for one ship');
  const two = ringed();
  for (let i = 0; i < MAX_SHOALS; i++) assert.equal(shoalAt(two, 150 + i * 40).length, SHOAL_SIZE);
  assert.equal(shoalAt(two, 300).length, 0, 'a third shoal');
});

test('a shoal circles about SHOAL_RANGE out, bunches for SHOAL_TELL every SHOAL_EVERY, then runs through you', () => {
  const sim = ringed();
  const fins = shoalAt(sim);
  const shoal = fins[0].ai.shoal;
  const modes = [];
  let t = 0, worst = 0;
  hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.5, () => {
    t += DT;
    if (modes.at(-1)?.mode !== shoal.mode) modes.push({ mode: shoal.mode, t });
    if (t > 2.5 && shoal.mode === 'circle') for (const f of fins) worst = Math.max(worst, Math.abs(f.flight.position.distanceTo(sim.player.flight.position) - SHOAL_RANGE));
  });
  assert.deepEqual(modes.map((m) => m.mode), ['circle', 'bunch', 'run']);
  assert.ok(Math.abs(modes[1].t - SHOAL_EVERY) < 0.1 && Math.abs(modes[2].t - modes[1].t - SHOAL_TELL) < 0.1, JSON.stringify(modes));
  assert.ok(worst < 60, `a circling fin strayed ${worst.toFixed(0)} from the ring`);
});

test('a fin that touches you on a run nips once a run, for FIN_NIP times the damage scale', () => {
  const sim = ringed(4, 3, false);
  const fins = shoalAt(sim);
  const shoal = fins[0].ai.shoal;
  sim.player.dmg.shield = 0;
  const before = sim.player.dmg.hull;
  shoal.mode = 'run';
  shoal.timer = 2;
  hold(sim, 0.3, () => fins[0].flight.position.copy(sim.player.flight.position));
  assert.ok(Math.abs(before - sim.player.dmg.hull - FIN_NIP * sim.difficulty.damage) < 1e-6, `${before - sim.player.dmg.hull}`);
});

test('a shoal of one fin still bunches and runs, so it never stalls a wave', () => {
  const sim = ringed();
  const fins = shoalAt(sim);
  for (const f of fins.slice(1)) f.alive = false;
  const seen = new Set();
  hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.5, () => seen.add(fins[0].ai.shoal.mode));
  assert.ok(seen.has('run'));
});

test('a flare meets a running fin as a threat and burns it, as a kill; the rest fly on', () => {
  const sim = ringed();
  const fins = shoalAt(sim, 120);
  fins[0].ai.shoal.mode = 'run';
  const fl = sim.flares.spawn({ pos: fins[0].flight.position.clone().add(new Vector3(30, 0, 0)), vel: new Vector3(), life: 8, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  sim.step(DT, controls(sim));
  assert.ok(fl.threat && fins.includes(fl.target), 'the flare took no running fin as a threat');
  hold(sim, 3);
  assert.ok(!fl.alive, 'the flare never met it');
  assert.equal(fins.filter((f) => !f.alive).length, 1, 'one flare, one fin');
  assert.equal(sim.defeated.needlefin, 1);
});

test('a fin is a shelled dart as large as its collision sphere: bone and plum round a green light, no orange', async () => {
  const { createFins } = await import('../src/render/needlefins.js');
  const { SLOTS } = await import('../src/gen/shipkit/kit.js');
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const fins = createFins(), { geometry, material } = fins.object, { position, slot } = geometry.attributes, { uPaint, uInner } = material.userData.u, v = new Vector3();
  let reach = 0;
  const worn = new Set();
  for (let i = 0; i < position.count; i++) {
    reach = Math.max(reach, v.fromBufferAttribute(position, i).length());
    worn.add(SLOTS[slot.getX(i)]);
  }
  assert.ok(reach > 0.95 && reach < 1.12, `its reach is ${reach.toFixed(2)} of its radius`);
  assert.deepEqual([...worn].sort(), ['accent', 'body', 'metal', 'patch', 'vein'].filter((s) => worn.has(s)));
  for (const s of ['accent', 'body', 'vein']) assert.ok(worn.has(s), s);
  const { r, g, b } = uPaint.value[SLOTS.indexOf('accent')];
  assert.ok(b > g && r > g, 'its blades are plum');
  assert.ok(uInner.value.g > 2 * uInner.value.r && uInner.value.g > uInner.value.b, 'its light is acid green');
  const triangles = (geometry.index ?? position).count / 3;
  assert.ok(triangles * MAX_SHOALS * SHOAL_SIZE < 5000, `${triangles} each`);
  fins.dispose();
  assert.ok(ENCOUNTER_SECTIONS.find((s) => s.title === 'Creatures').ids.includes('needlefin'));
});

test('the fins draw in one mesh, each as large as it is: they glint while they bunch, and far off their light is a little stronger', async () => {
  const { createFins } = await import('../src/render/needlefins.js');
  const fins = createFins(), eye = new Vector3();
  const fin = (z, mode, alive = true) => {
    const mesh = new Object3D();
    mesh.position.z = z;
    return { ship: { role: 'needlefin', alive, radius: 1.3, ai: { shoal: { mode } } }, mesh };
  };
  const light = (i) => fins.object.geometry.attributes.own.getZ(i);
  const made = [fin(-20, 'circle'), fin(-900, 'circle'), fin(-20, 'bunch'), fin(-20, 'circle', false)];
  fins.update(made, eye);
  assert.equal(fins.object.count, 3);
  assert.ok(light(1) > 1.2 * light(0) && light(1) < 2 * light(0), `${light(0)} near, ${light(1)} far`);
  assert.ok(light(2) > 2 * light(0), 'no glint');
  assert.ok(Math.abs(new Vector3().setFromMatrixScale(fins.object.matrixWorld.clone().fromArray(fins.object.instanceMatrix.array)).x - 1.3) < 1e-6);
  fins.update([], eye);
  assert.equal(fins.object.count, 0);
  fins.dispose();
});

/** The player's hull (the tests hold the shield at 0). */
const health = (sim) => sim.player.dmg.hull;
const spread = (fins) => {
  const live = fins.filter((f) => f.alive);
  const c = new Vector3();
  for (const f of live) c.addScaledVector(f.flight.position, 1 / live.length);
  return Math.max(...live.map((f) => f.flight.position.distanceTo(c)));
};

test('the ball tightens through the tell: its fins end it closer together than they began it', () => {
  for (const seed of [1, 2, 3]) {
    const sim = ringed(4, seed);
    const fins = shoalAt(sim);
    const shoal = fins[0].ai.shoal;
    let first = null, last = null;
    hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.1, () => {
      if (shoal.mode !== 'bunch') return;
      first ??= spread(fins);
      last = spread(fins);
    });
    assert.ok(last < first && last < 12, `seed ${seed}: ${first?.toFixed(1)} → ${last?.toFixed(1)}`);
  }
});

test('a run streams through a still player in a line: fins reach and nip you, once each a run, and each run again', () => {
  for (const seed of [1, 2, 3]) {
    const sim = ringed(4, seed, false);
    const fins = shoalAt(sim);
    const shoal = fins[0].ai.shoal;
    const nip = FIN_NIP * sim.difficulty.damage;
    let long = 0, wide = 0, aim = null;
    const lost = [];
    let start = health(sim);
    hold(sim, 2 * (SHOAL_EVERY + SHOAL_TELL + SHOAL_RUN) + 0.2, () => {
      sim.player.dmg.shield = 0;
      if (shoal.mode === 'run' && !aim) {
        const c = new Vector3();
        for (const f of fins) c.addScaledVector(f.flight.position, 1 / fins.length);
        aim = sim.player.flight.position.clone().sub(c).normalize();
      }
      if (shoal.mode === 'run' && SHOAL_RUN - shoal.timer > 0.5 && SHOAL_RUN - shoal.timer < 0.55) {
        const c = new Vector3();
        for (const f of fins) c.addScaledVector(f.flight.position, 1 / fins.length);
        for (const f of fins) {
          const d = f.flight.position.clone().sub(c);
          long = Math.max(long, Math.abs(d.dot(aim)));
          wide = Math.max(wide, d.addScaledVector(aim, -d.dot(aim)).length());
        }
      }
      if (shoal.mode === 'circle' && aim) { lost.push(start - health(sim)); start = health(sim); aim = null; }
    });
    assert.equal(lost.length, 2, `seed ${seed}: ${lost.length} runs`);
    for (const l of lost) assert.ok(l >= 3 * nip - 1e-6 && l <= SHOAL_SIZE * nip + 1e-6, `seed ${seed}: a run took ${l} (${nip} a nip)`);
    assert.ok(long > 2 * wide, `seed ${seed}: the run is ${long.toFixed(0)} long and ${wide.toFixed(0)} wide`);
  }
});

test('room is counted whole: a fin left of a shoal takes a ship\'s room, and the director holds a shoal until two are free', () => {
  const sim = ringed();
  const fins = shoalAt(sim);
  for (const f of fins.slice(1)) f.alive = false;
  sim.step(DT, controls(sim));
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  assert.equal(n, MAX_ENEMIES - 1, 'a lone fin left room for a ship more');

  const w = createSim({ seed: 3, environment: 'ringed', sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
  w.invincible = true;
  for (const e of w.enemies) e.alive = false;
  w.waves[0].splice(0, w.waves[0].length, { role: 'needlefin', count: 1 });
  for (let i = 0; i < MAX_ENEMIES - 1; i++) w.spawnEnemy('strafer', new Vector3(i * 40 - 200, 200, -300));
  for (let i = 0; i < 40 / DT && w.phase !== 'wave'; i++) w.step(DT, controls(w));
  assert.equal(w.phase, 'wave');
  hold(w, 3);
  assert.equal(w.enemies.filter((e) => e.alive && e.role === 'needlefin').length, 0, 'a shoal in room for one');
  w.enemies.find((e) => e.alive && e.role === 'strafer').alive = false;
  hold(w, 0.1);
  assert.equal(w.enemies.filter((e) => e.alive && e.role === 'needlefin').length, SHOAL_SIZE, 'the shoal waited past its room');
});

test('the HUD has an edge arrow for every flier the field can hold: two full shoals and the ships beside them', async () => {
  const { ARROWS } = await import('../src/ui/hud.js');
  const sim = ringed();
  for (let i = 0; i < MAX_SHOALS; i++) shoalAt(sim, 150 + i * 40);
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  const fliers = sim.enemies.filter((e) => e.alive && !e.mount && !e.grounded).length;
  assert.ok(ARROWS >= fliers + MAX_HOSTILES, `${ARROWS} arrows for ${fliers} fliers and ${MAX_HOSTILES} hostile`);
});

test('a needlefin spawned on its own (spawnEnemy) is a shoal of one: it flies, bunches and runs, under the shoals\' cap', () => {
  const sim = ringed();
  const at = sim.player.flight.position.clone().add(new Vector3(0, 0, -SHOAL_RANGE));
  const fin = sim.spawnEnemy('needlefin', at);
  assert.ok(fin, 'refused with room to spare');
  assert.ok(fin.flight.position.distanceTo(at) <= 3, `spawned ${fin.flight.position.distanceTo(at).toFixed(1)} from where it was asked`);
  assert.deepEqual(fin.ai.shoal.fins, [fin]);
  const seen = new Set();
  hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.5, () => seen.add(fin.ai.shoal.mode));
  assert.ok(seen.has('run'), [...seen].join());
  const full = ringed();
  for (let i = 0; i < MAX_SHOALS; i++) shoalAt(full, SHOAL_RANGE + 40 * i);
  assert.equal(full.spawnEnemy('needlefin', full.player.flight.position.clone().add(new Vector3(0, 0, SHOAL_RANGE))), null, 'past MAX_SHOALS');
});

test('a shoal sends one run event as it starts each run, from a fin of it', () => {
  const sim = createSim({ seed: 3, environment: 'ringed' });
  sim.invincible = true;
  const fins = shoalAt(sim);
  const runs = [];
  for (let t = 0; t < SHOAL_EVERY + SHOAL_TELL + SHOAL_RUN + SHOAL_EVERY + SHOAL_TELL + 0.5; t += DT) {
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'shoalRun') runs.push({ ...e, at: sim.time, mode: fins[0].ai.shoal.mode });
  }
  assert.equal(runs.length, 2);
  for (const r of runs) {
    assert.equal(r.mode, 'run');
    assert.ok(fins.some((f) => f.id === r.id), 'not a fin of the shoal');
  }
});
