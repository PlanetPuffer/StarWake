// The ground defenses: the missile battery, the mine mortar, the beam tower, point defense and the radar dish.
import { test } from 'node:test';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { PD_TURN, createSim } from '../src/sim/world.js';
import { MORTAR_FLASH, SALVO_TELL } from '../src/sim/ai.js';
import { gunPoint } from '../src/sim/pivots.js';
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

test("a battery's rails light only for a salvo that is coming: backing off resets its tell", () => {
  const sim = field();
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  const near = battery.flight.position.clone().add(new Vector3(0, 250, 300)), far = battery.flight.position.clone().add(new Vector3(0, 400, 900));
  battery.ai.timer = 0.5; // half its tell gone
  watch(sim, 0.2, near);
  watch(sim, 3, far);
  assert.ok(battery.ai.timer >= SALVO_TELL, `its rails still lit, ${battery.ai.timer.toFixed(2)} from a salvo it cannot fire`);
  const back = sim.time;
  let salvo = null;
  run(sim, 3, () => {
    if (salvo === null && battery.ai.timer > SALVO_TELL + 1e-9 && sim.time > back) salvo = sim.time; // a fresh gap: the salvo has gone
    holdPlayer(sim, near);
    return controls(sim);
  });
  assert.ok(salvo !== null, 'no salvo once back in range');
  assert.ok(salvo - back >= SALVO_TELL - 1e-6, `a salvo ${(salvo - back).toFixed(2)} s after coming back, under its tell`);
});

test('flares meet battery missiles', () => {
  const sim = field('ice', 3, { invincible: false });
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  const near = battery.flight.position.clone().add(new Vector3(0, 250, 300));
  battery.ai.timer = 1e9;
  watch(sim, 4, near); // its launcher comes round onto them
  battery.ai.timer = DT;
  watch(sim, 0.1, near);
  const missiles = liveOrdnance(sim, (o) => o.kind === 'missile' && o.owner === 'enemy');
  assert.equal(missiles.length, 3);
  for (let i = 0; i < 3; i++) {
    sim.flares.spawn({ pos: near.clone().add(new Vector3(i * 4, -10, 0)), vel: new Vector3(), life: 6, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  }
  const ev = watch(sim, 4, near);
  for (const m of missiles) assert.ok(!m.active, 'a battery missile is still flying');
  assert.equal(ev.filter((e) => e.type === 'playerHit').length, 0, 'a battery missile got past the flares');
  assert.equal(ev.filter((e) => e.type === 'flareOut' && e.soaked).length, 3, 'three flares, three missiles');
});

test("the player's flares never strike a ground target", () => {
  const sim = field();
  const battery = sim.spawnGround('battery', dryX(sim), 0);
  battery.ai.timer = 1e9; // it holds its salvo
  const at = battery.flight.position.clone().add(new Vector3(0, 60, 0));
  const fl = sim.flares.spawn({ pos: at, vel: new Vector3(), life: 6, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  watch(sim, DT, at.clone().add(new Vector3(0, 400, 0)));
  assert.equal(fl.target, null, 'a flare sought a ground target');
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

test("a mortar's mouth flashes as it lobs, and only then", () => {
  const sim = field();
  const mortar = sim.spawnGround('mortar', dryX(sim), 0);
  const near = mortar.flight.position.clone().add(new Vector3(0, 300, 350)), far = mortar.flight.position.clone().add(new Vector3(0, 400, 1200));
  mortar.ai.timer = 0.05;
  const lobs = watch(sim, 0.1, near).filter((e) => e.type === 'mineDrop');
  assert.equal(lobs.length, 1);
  assert.ok(mortar.ai.flash > 0, 'no flash at the lob');
  watch(sim, MORTAR_FLASH + 0.1, far);
  assert.equal(mortar.ai.flash, 0, 'still flashing with the player gone');
});

test('a destroyed mortar lobs no more', () => {
  const sim = field();
  const mortar = sim.spawnGround('mortar', dryX(sim), 0);
  mortar.dmg.hull = 0;
  mortar.alive = false;
  const near = mortar.flight.position.clone().add(new Vector3(0, 300, 350));
  assert.equal(watch(sim, 10, near).filter((e) => e.type === 'mineDrop').length, 0);
});

/** The player's shield and hull together. */
const health = (sim) => sim.player.dmg.shield + sim.player.dmg.hull;
/** A sim whose player can be hurt, with hull to spare, and a beam tower standing on dry ground near the centre. */
function towerField() {
  const sim = field('ice', 3, { invincible: false });
  sim.player.dmg.hullMax = sim.player.dmg.hull = 1e6;
  const tower = sim.spawnGround('beamtower', dryX(sim), 0);
  tower.ai.timer = 0.2;
  return { sim, tower, at: tower.flight.position.clone().add(new Vector3(0, 200, 330)) };
}

test('a beam tower aims for 1.5 s, then burns a player still on its line once', () => {
  const { sim, at } = towerField();
  const full = health(sim);
  watch(sim, 1.5, at);
  assert.equal(health(sim), full, 'hurt while it aimed');
  watch(sim, 1.2, at);
  const lost = full - health(sim);
  assert.ok(lost > 20 && lost < 60, `lost ${lost.toFixed(1)}`);
});

test('a beam tower aims from its turned lens, where the beam leaves, not from its centre', () => {
  const { sim, tower, at } = towerField();
  watch(sim, 1.5, at);
  assert.equal(tower.ai.mode, 'aim');
  const emitter = gunPoint(tower, 0, new Vector3());
  const want = at.clone().sub(emitter).normalize();
  assert.ok(tower.ai.aim.angleTo(want) < 0.002, `off by ${tower.ai.aim.angleTo(want)} rad`);
});

test('moving across its aim once it locks dodges the burn', () => {
  const { sim, tower, at } = towerField();
  const full = health(sim);
  let locked = false, fired = false;
  run(sim, 3, () => {
    locked ||= tower.ai.locked;
    fired ||= tower.ai.mode === 'fire';
    holdPlayer(sim, locked ? at.clone().add(new Vector3(40, 0, 0)) : at);
    return controls(sim);
  });
  assert.ok(locked && fired, 'it never locked and fired');
  assert.equal(health(sim), full);
});

test('the beam stops at props', () => {
  const sim = createSim({ seed: 7, surface: { biome: 'rocky' } });
  sim.player.dmg.hullMax = sim.player.dmg.hull = 1e6;
  const p = sim.props.find((q) => q.shape === 'column' && q.height > 60 && Math.hypot(q.x, q.z) < 1500);
  const mid = p.spheres[Math.floor(p.spheres.length / 2)], c = new Vector3(...mid.pos);
  const tower = sim.spawnGround('beamtower', p.x - (mid.radius + 140), p.z);
  tower.ai.timer = 0.2;
  const emitter = tower.plan.guns[0];
  const from = new Vector3(...emitter).applyQuaternion(tower.flight.quaternion).add(tower.flight.position);
  const behind = c.clone().add(c.clone().sub(from).normalize().multiplyScalar(mid.radius + 120));
  const full = health(sim);
  let fired = false;
  run(sim, 3, () => { fired ||= tower.ai.mode === 'fire'; holdPlayer(sim, behind); return controls(sim); });
  assert.ok(fired, 'it never fired');
  assert.equal(health(sim), full, 'burned through the rock');
  assert.ok(tower.ai.reach < from.distanceTo(behind) - 50, `its line ran ${tower.ai.reach.toFixed(0)}`);
});

test('the beam stops at the ground: a ridge between the tower and the player shields them', () => {
  const sim = createSim({ seed: 3, surface: { biome: 'rocky' } });
  sim.player.dmg.hullMax = sim.player.dmg.hull = 1e6;
  const t = sim.terrain;
  // A tower at a low spot and the player low past a ridge 300 off: the ground between stands well over the line.
  let spot = null;
  search: for (let x = -1400; x <= 1400; x += 50) {
    for (let z = -1400; z <= 1400; z += 50) {
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const bx = x + Math.cos(a) * 300, bz = z + Math.sin(a) * 300, y0 = t.heightAt(x, z) + 15, y1 = t.heightAt(bx, bz) + 30;
        if (t.heightAt((x + bx) / 2, (z + bz) / 2) > Math.max(y0, y1) + 40) { spot = { x, z, at: new Vector3(bx, y1, bz) }; break search; }
      }
    }
  }
  assert.ok(spot, 'no ridge on this surface');
  const tower = sim.spawnGround('beamtower', spot.x, spot.z);
  tower.ai.timer = 0.2;
  const full = health(sim);
  let fired = false;
  run(sim, 3, () => { fired ||= tower.ai.mode === 'fire'; holdPlayer(sim, spot.at); return controls(sim); });
  assert.ok(fired, 'it never fired');
  assert.equal(health(sim), full, 'burned through the ridge');
  assert.ok(tower.ai.reach < 200, `its line ran ${tower.ai.reach.toFixed(0)}`);
});

test('point defense turns to a shot before it brings it down', () => {
  const sim = field();
  const pd = sim.spawnGround('pointdef', dryX(sim), 0);
  const top = pd.flight.position;
  const shot = sim.ordnance.spawn({ kind: 'missile', pos: top.clone().add(new Vector3(80, 120, 0)), vel: new Vector3(), life: 20, owner: 'player' });
  const early = watch(sim, PD_TURN - 0.05, top.clone().add(new Vector3(0, 400, 600)));
  assert.equal(early.filter((e) => e.type === 'intercept').length, 0, 'it fired before turning');
  assert.ok(shot.active);
  assert.ok(pd.ai.track && pd.ai.track.dot(shot.pos.clone().sub(top).normalize()) > 0.9, 'it is not turned to the shot');
  const late = watch(sim, 0.8, top.clone().add(new Vector3(0, 400, 600))); // its barrel comes round, then its tell
  assert.equal(late.filter((e) => e.type === 'intercept').length, 1);
  assert.equal(shot.active, false);
});

test('point defense shoots down player missiles and mines within 250, one every 0.35 s', () => {
  const sim = field();
  const pd = sim.spawnGround('pointdef', dryX(sim), 0);
  const top = pd.flight.position;
  const shots = [0, 1, 2].map((k) => sim.ordnance.spawn({
    kind: k === 2 ? 'mine' : 'missile', pos: top.clone().add(new Vector3(-30 + k * 30, 120, 120)), vel: new Vector3(), life: 20, owner: 'player',
  }));
  const events = watch(sim, 1.8, top.clone().add(new Vector3(0, 400, 600))); // its barrel comes round to each, then its tell
  for (const s of shots) assert.equal(s.active, false, `a player ${s.kind} survived`);
  assert.equal(events.filter((e) => e.type === 'intercept').length, 3);
});

test('point defense leaves the player and enemy ordnance alone', () => {
  const sim = field('ice', 3, { invincible: false });
  const pd = sim.spawnGround('pointdef', dryX(sim), 0);
  const top = pd.flight.position;
  const theirs = sim.ordnance.spawn({ kind: 'missile', pos: top.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(), life: 20, owner: 'enemy' });
  const far = sim.ordnance.spawn({ kind: 'missile', pos: top.clone().add(new Vector3(0, 100, 400)), vel: new Vector3(), life: 20, owner: 'player' });
  const full = health(sim);
  const events = watch(sim, 5, top.clone().add(new Vector3(0, 80, 60)));
  assert.ok(theirs.active && far.active);
  assert.equal(health(sim), full);
  assert.equal(events.filter((e) => e.type === 'intercept').length, 0);
});

/** A run's surface (sector 6, so the director sends groups while the objective stands), the player held high over the start. */
function surfaceRun() {
  const sim = createSim({ seed: 2, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  return sim;
}
/** The gaps the director draws after a group each time, over `times` groups (fliers cleared so each one fits); a pair of grazers is two groups' worth, so half of the one after it. */
function gaps(sim, times) {
  const out = [];
  for (let i = 0; i < times; i++) {
    sim.spawnTimer = 0;
    for (const e of sim.enemies) if (!e.grounded && !e.hidden) e.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (sim.spawnTimer > 0) out.push(sim.spawnTimer / (sim.enemies.some((e) => e.alive && e.role === 'grazer') ? 2 : 1));
  }
  return out;
}

test('while a dish stands, surface groups come 0.6 times as far apart; two dishes the same; as before once they fall', () => {
  const sim = surfaceRun();
  holdPlayer(sim, new Vector3(0, sim.terrain.surfaceAt(0, 0) + 300, 0));
  for (const e of sim.enemies) if (e.role === 'radar') e.alive = false; // any dish guarding a site
  const plain = gaps(sim, 12);
  assert.ok(plain.length >= 8 && plain.every((g) => g >= 6 - DT && g <= 10), plain.map((g) => g.toFixed(2)).join(' '));
  const dishes = [sim.spawnGround('radar', 400, 400, 1, { objective: false }), sim.spawnGround('radar', -400, 400, 2, { objective: false })];
  const quick = gaps(sim, 12);
  assert.equal(sim.calls, 'radar');
  assert.ok(quick.length >= 8 && quick.every((g) => g >= 3.6 - DT && g <= 6), quick.map((g) => g.toFixed(2)).join(' '));
  dishes[0].alive = false;
  assert.ok(gaps(sim, 6).every((g) => g >= 3.6 - DT && g <= 6), 'one dish standing still counts');
  dishes[1].alive = false;
  const after = gaps(sim, 6);
  assert.equal(sim.calls, null);
  assert.ok(after.every((g) => g >= 6 - DT && g <= 10), after.map((g) => g.toFixed(2)).join(' '));
});

test("a radar halves a ground gun's spread", () => {
  const spread = (withRadar) => {
    const sim = field();
    const gun = sim.spawnGround('flak', dryX(sim), 0);
    if (withRadar) sim.spawnGround('radar', dryX(sim) + 60, 60);
    const at = gun.flight.position.clone().add(new Vector3(0, 300, 100));
    const dirs = watch(sim, 30, at).filter((e) => e.type === 'shot' && e.id === gun.id).map((e) => e.dir);
    const mean = dirs.reduce((s, d) => s.add(d), new Vector3()).normalize();
    return dirs.reduce((s, d) => s + d.angleTo(mean), 0) / dirs.length;
  };
  const ratio = spread(true) / spread(false);
  assert.ok(ratio > 0.35 && ratio < 0.65, `spread ratio ${ratio.toFixed(2)}`);
});

test("the objective's mix gains the battery from sector 3 and the beam tower from sector 6", () => {
  const required = (sector, seed) => {
    const sim = createSim({ seed, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    return new Set(sim.enemies.filter((e) => e.grounded && e.objective).map((e) => e.role));
  };
  const at = (sector) => new Set([1, 2, 3, 4, 5].flatMap((seed) => [...required(sector, seed)]));
  assert.ok(!at(2).has('battery') && !at(2).has('beamtower'));
  assert.ok(at(3).has('battery') && !at(3).has('beamtower'));
  assert.ok(at(6).has('battery') && at(6).has('beamtower'));
});

test('a flak gun, its barrels come round, puts every shot on a still player', () => {
  const sim = createSim({ seed: 3, surface: { biome: 'ice' }, tuning: { ...TUNING_DEFAULTS, enemySpread: 0 } });
  sim.invincible = true;
  const flak = sim.spawnGround('flak', dryX(sim), 0);
  const at = flak.flight.position.clone().add(new Vector3(0, 250, 100));
  watch(sim, 2, at); // its barrels turn onto them
  const shots = watch(sim, 3, at).filter((e) => e.type === 'shot' && e.id === flak.id);
  assert.ok(shots.length >= 4, 'it never fired');
  for (const s of shots) {
    const to = at.clone().sub(s.pos), miss = to.length() * Math.sin(s.dir.angleTo(to)); // how far wide it passes
    assert.ok(miss < sim.player.radius, `wide by ${miss.toFixed(2)}`);
  }
});
