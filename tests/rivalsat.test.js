// A navy's satellite over the planet you attack (sim/rivalsat.js; the satellite's design §7): which sector has one, where it stands, its alarm, its berths, how it breaks, and that it
// changes nothing where there is none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RIVAL_SATS, RIVAL_SAT_PLANS, SAT_SIZES } from '../src/gen/rivalsatplan.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRAW_RIVAL_SAT } from '../src/gen/shipkit/theirsatellites.js';
import { DRAW_BLOOM_SAT } from '../src/gen/shipkit/bloomsatellites.js';
import { hullPoint } from '../src/sim/boss.js';
import { BERTHS, CALL, lighter, satSize, satelliteOver } from '../src/sim/rivalsat.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { SIZES } from '../src/sim/parthold.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { walkerPay } from '../src/sim/walkerfight.js';
import { huntable } from '../src/sim/wing.js';
import { RELAY_BREATHER, createSim } from '../src/sim/world.js';
import { matesAt } from './handskit.js';
import { DT, controls, run, shoot } from './simkit.js';

const THEIRS = (side) => ({ kind: 'rival', sides: [side] });
const over = (o = {}) => ({ planet: true, leg: 'space', spaceWaves: 2, twist: null, sector: 8, territory: THEIRS('hegemony'), ...o });
/** The space over a planet of sector `sector` a pilot of the other navy attacks. */
function above({ sector = 8, side = 'hegemony', waves = 2, seed = 77, without = false, mix = { kind: 'solo' }, primary = 'pulse', mates = 0 } = {}) {
  const you = side === 'hegemony' ? 'compact' : 'hegemony', base = createRun(3, [], 'wayfarer', you, {}, 0, [], matesAt(you, 'regular', mates));
  if (mates) mix = { kind: 'squadron', role: 'attack', wing: mates };
  const options = sectorOptions({ ...base, ...over({ sector, spaceWaves: waves, territory: THEIRS(side) }), boss: null, mix, sectorSeed: seed });
  if (without) delete options.sector.satellite;
  const sim = createSim({ ...options, loadout: mergeLoadout({ primary: { id: primary, level: 1 }, secondaries: [], shield: { id: 'standard', level: 1 }, modules: [] }) });
  sim.invincible = true;
  return sim;
}
const still = (sim) => (i) => controls(sim, { fire: false, i });
const part = (sim, role) => sim.rivalSat.parts.find((p) => p.role === role && p.alive);
/** A shot of yours at `p` from just outside it, `damage` of it. */
const hit = (sim, p, damage = 1e5) => {
  const at = p.flight.position, out = p.mount.up.clone();
  return shoot(sim, at.clone().addScaledVector(out, p.radius + 25), at, { damage });
};
const seen = (events, type) => events.find((e) => e.type === type);
const flying = (sim) => sim.enemies.filter((e) => e.alive && !e.mount);

test('a planet of a navy\'s or the Bloom\'s has one from sector 3 with a fight above it, and nothing else has, your own base least of all', () => {
  assert.equal(satelliteOver(over()), 'ironstar2');
  assert.deepEqual([3, 5, 6, 9, 10, 15].map((sector) => satelliteOver(over({ sector, territory: THEIRS('compact') }))), ['lensstation1', 'lensstation1', 'lensstation2', 'lensstation2', 'lensstation3', 'lensstation3']);
  assert.deepEqual([3, 5, 6, 9, 10].map(satSize), [0, 0, 1, 1, 2]);
  for (const none of [{ sector: 2 }, { planet: false }, { leg: 'surface' }, { leg: 'orbit' }, { leg: 'trap' }, { spaceWaves: 0 }, { twist: 'ambush' }, { territory: null }, { territory: { kind: 'yours', sides: ['hegemony'] } }, { territory: { kind: 'border', sides: ['hegemony', 'compact'] } }, { fight: { by: 'hegemony', kind: 'space' } }, { both: {} }]) assert.equal(satelliteOver(over(none)), null, JSON.stringify(none));
  assert.equal(above({ without: true }).rivalSat, null);
});

test('it is there as you arrive: 700 off, before you, on the way to the planet, clear of every body, and solid', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const sim = above({ seed: seed * 77, sector: 12 }), { position: at } = sim.rivalSat.flight, me = sim.player.flight;
    assert.ok(Math.abs(at.distanceTo(me.position) - 700) < 1e-6);
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(me.quaternion).angleTo(at.clone().sub(me.position));
    assert.ok(ahead < 0.35, `it stands ${ahead} rad off your nose`);
    for (const b of sim.bodies) assert.ok(at.distanceTo(b.pos) > b.radius + sim.rivalSat.radius, `seed ${seed}: in a body`);
    sim.step(DT, controls(sim));
    assert.ok(sim.solidHulls.includes(sim.rivalSat));
  }
});

test('left alone it calls 14 s after you arrive, and the wave is the one the sector has today', () => {
  const sim = above(), plain = above({ without: true });
  const events = run(sim, CALL.at + 0.5, still(sim)), start = events.find((e) => e.type === 'waveStart');
  assert.equal(seen(events, 'satSees').time, CALL.at);
  assert.equal(seen(events, 'satCalls').early, false);
  assert.ok(start);
  assert.equal(events.filter((e) => e.type === 'waveStart').length, 1);
  assert.ok(Math.abs(sim.time - CALL.at - 0.5) < 0.05);
  const wave = (s, seconds) => { const roles = []; run(s, seconds, (i) => { for (const e of flying(s)) if (e.wave === 0) { roles.push(e.role); e.alive = false; } return still(s)(i); }); return roles; };
  assert.deepEqual(wave(sim, 60).sort(), wave(plain, 70).sort());
});

test('fired on anywhere but at its dish it calls at once; a stray shot is no attack', () => {
  const sim = above();
  run(sim, 2, still(sim));
  assert.equal(seen(hit(sim, part(sim, 'pdturret'), 1), 'satCalls'), undefined);
  const events = [...hit(sim, part(sim, 'pdturret'), 60), ...run(sim, 0.2, still(sim))];
  assert.equal(seen(events, 'satCalls').early, true);
  assert.ok(seen(events, 'waveStart'));
  assert.ok(sim.time < 3);
});

test('its dish broken before that, nobody is called: the first wave comes at 26 s, a third smaller, its light ships left out', () => {
  const sim = above();
  const sized = (s) => { let n = 0; const ids = new Set(); return { count: () => n, step: () => { for (const e of flying(s)) if (e.wave === 0 && !ids.has(e.id)) { ids.add(e.id); n++; e.alive = false; } } }; };
  run(sim, 2, still(sim));
  const events = hit(sim, part(sim, 'satdish'));
  assert.equal(seen(events, 'satSilenced').inTime, true);
  const quiet = run(sim, CALL.late - sim.time - 0.2, still(sim));
  assert.equal(seen(quiet, 'waveStart') ?? seen(quiet, 'satCalls'), undefined);
  assert.ok(seen(run(sim, 0.4, still(sim)), 'waveStart'));
  const mine = sized(sim), plain = above({ without: true }), all = sized(plain);
  run(sim, 60, (i) => { mine.step(); return still(sim)(i); });
  run(plain, 70, (i) => { all.step(); return still(plain)(i); });
  assert.equal(mine.count(), all.count() - Math.round(all.count() / 3));
});

test('a wave a third smaller loses its lightest first, keeps its elites and is never empty', () => {
  const wave = [{ role: 'gunboat', count: 1 }, { role: 'dart', count: 3 }, { role: 'dart', count: 1, elite: true }, { role: 'strafer', count: 1 }];
  assert.deepEqual(lighter(wave), [{ role: 'gunboat', count: 1 }, { role: 'dart', count: 1 }, { role: 'dart', count: 1, elite: true }, { role: 'strafer', count: 1 }]);
  assert.deepEqual(lighter([{ role: 'dart', count: 1 }]), [{ role: 'dart', count: 1 }]);
  assert.equal(wave[1].count, 3);
});

test('nobody in particular is left out of a lighter wave: a rival flight stays, and a trap\'s fighters', () => {
  const flight = { role: 'rival', count: 2, flight: { id: 'x' } };
  assert.deepEqual(lighter([{ role: 'gunboat', count: 1 }, flight]).find((g) => g.role === 'rival'), flight);
  assert.deepEqual(lighter([{ role: 'dart', count: 1 }, { role: 'dart', count: 5 }], 1), [{ role: 'dart', count: 1 }, { role: 'dart', count: 3 }]);
});

test('its dish can be broken in time with a gun whose shots burst: what a blast does round it is no attack', () => {
  for (const primary of ['flak', 'mortar']) for (const [side, sector] of ['hegemony', 'compact', 'bloom'].flatMap((o) => [4, 8, 12].map((n) => [o, n]))) {
    const sim = above({ side, sector, primary }), dish = part(sim, 'satdish');
    const events = run(sim, CALL.at - 0.5, () => {
      const f = sim.player.flight, to = dish.flight.position.clone().sub(f.position);
      f.position.copy(dish.flight.position).addScaledVector(to.normalize(), -250);
      f.velocity.set(0, 0, 0);
      return controls(sim, { aimDir: to, fire: dish.alive });
    });
    assert.ok(!seen(events, 'satCalls'), `${primary}, ${side} ${sector}`);
    assert.equal(seen(events, 'satSilenced')?.inTime, true, `${primary}, ${side} ${sector}`);
  }
});

test('a hit on its dish excuses nothing you fire at the rest of it after', () => {
  const sim = above();
  run(sim, 0.5, still(sim));
  hit(sim, part(sim, 'satdish'), 100);
  run(sim, 0.5, still(sim));
  assert.ok(!sim.rivalSat.calls);
  assert.equal(seen(hit(sim, part(sim, 'pdturret'), 100), 'satCalls')?.early, true);
});

test('a raider in your clamp is taken to no berth', () => {
  const sim = above();
  sim.player.flight.position.set(0, 3000, 0);
  const dart = sim.spawnEnemy('dart', sim.rivalSat.berths[0].off.clone(), new THREE.Quaternion());
  dart.dmg.hull = dart.dmg.hullMax * 0.2;
  sim.player.ability = { ...sim.player.ability, held: dart, stats: { ...sim.player.ability?.stats, reel: 1 } };
  run(sim, 1, still(sim));
  assert.ok(!dart.satSeen);
});

test('a blast is on one part of it, however many stand in it', () => {
  const sim = above(), c = sim.rivalSat, heart = part(sim, 'satheart'), was = heart.dmg.hull;
  run(sim, 0.2, still(sim));
  sim.ordnance.spawn({ kind: 'mine', pos: heart.flight.position.clone().addScaledVector(heart.mount.up, 20), vel: new THREE.Vector3(), damage: 100, blast: 60, fuse: 400, arm: 0, life: 5, owner: 'player' });
  run(sim, 0.3, still(sim));
  assert.ok(was - heart.dmg.hull <= 100 && was > heart.dmg.hull, `${was - heart.dmg.hull}`);
  assert.ok(c.alive);
});

test('its guns go for your squadron too, who shoot back: only what you fire yourself sets it off', () => {
  let shotAt = 0;
  for (const side of ['hegemony', 'compact', 'bloom']) for (let seed = 1; seed <= 4; seed++) {
    const sim = above({ side, sector: 12, seed, mates: 3 }), c = sim.rivalSat;
    let hits = 0;
    const events = run(sim, CALL.at - 0.2, () => {
      hits += sim.wing.filter((w) => c.parts.some((p) => p.id === w.attacker)).length;
      const to = c.flight.position.clone().sub(sim.player.flight.position); // you fly at it, and round close by
      return controls(sim, { aimDir: to, throttle: to.length() > 200 ? 1 : 0 });
    });
    shotAt += hits;
    assert.ok(!seen(events, 'satCalls'), `${side} ${seed}`);
  }
  assert.ok(shotAt > 0, 'it shot at none of them');
});

test('while its dish stands the next wave comes sooner; broken later, the breathers are the sector\'s again', () => {
  for (const broken of [false, true]) {
    const sim = above();
    run(sim, CALL.at + 0.1, still(sim));
    if (broken) assert.equal(seen(hit(sim, part(sim, 'satdish')), 'satSilenced').inTime, false);
    let clear = null, next = null;
    for (let i = 0; i < 90 / DT && next === null; i++) {
      for (const e of flying(sim)) e.alive = false;
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) { if (e.type === 'waveClear') clear ??= sim.time; if (e.type === 'waveStart' && e.index === 1) next = sim.time; }
    }
    assert.ok(Math.abs(next - clear - (broken ? 4 : RELAY_BREATHER)) < 0.1, `${next - clear} s`);
  }
});

test('it holds nothing up: with every wave down the way to the planet opens, and it stands', () => {
  const sim = above({ waves: 1 });
  for (let i = 0; i < 90 / DT && sim.phase !== 'descend'; i++) {
    for (const e of flying(sim)) e.alive = false;
    sim.step(DT, controls(sim));
  }
  assert.equal(sim.phase, 'descend');
  assert.ok(sim.rivalSat.alive);
});

test('a raider badly hurt flies to a berth, is whole 8 s after, and goes; each once; its berths are its size\'s', () => {
  const sim = above();
  assert.deepEqual(Object.values(RIVAL_SATS).map((set) => set.map((p) => p.berths.length)), [[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
  sim.player.flight.position.set(0, 2000, 0);
  const at = sim.rivalSat.flight.position, dart = sim.spawnEnemy('dart', at.clone().add(new THREE.Vector3(0, 60, 300)), new THREE.Quaternion());
  run(sim, 1, still(sim));
  assert.equal(dart.satBerth, undefined);
  dart.dmg.hull = dart.dmg.hullMax * 0.3;
  let held = null, whole = null;
  const events = run(sim, 40, (i) => {
    if (dart.satBerth?.held) held ??= sim.time;
    if (held && dart.dmg.hull >= dart.dmg.hullMax) whole ??= sim.time;
    return still(sim)(i);
  });
  assert.equal(seen(events, 'satMends').ship, dart.id);
  assert.ok(held && whole, `held ${held}, whole ${whole}`);
  assert.ok(whole - held <= BERTHS.takes && whole - held > BERTHS.takes * 0.6);
  assert.equal(dart.satBerth, null);
  dart.dmg.hull = dart.dmg.hullMax * 0.3;
  run(sim, 1, still(sim));
  assert.equal(dart.satBerth, null);
});

test('a raider reaches a berth from any side of it, of any of the nine, past its hull and not through it', () => {
  for (const design of Object.keys(RIVAL_SAT_PLANS)) for (const way of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0.2, 0]]) {
    const sim = above({ side: RIVAL_SAT_PLANS[design].side, sector: { small: 4, middling: 8, great: 12 }[RIVAL_SAT_PLANS[design].size] }), c = sim.rivalSat;
    assert.equal(c.design, design);
    sim.player.flight.position.set(0, 3000, 0);
    const from = new THREE.Vector3(...way).applyQuaternion(c.flight.quaternion).setLength(380).add(c.flight.position);
    const dart = sim.spawnEnemy(c.side === 'bloom' ? 'skimmer' : 'dart', from, new THREE.Quaternion());
    dart.dmg.hull = dart.dmg.hullMax * 0.35;
    let held = false, least = 1;
    run(sim, 30, (i) => { held ||= dart.satBerth?.held === true; if (dart.satBerth && !dart.satBerth.in) least = Math.min(least, dart.dmg.hull / dart.dmg.hullMax); return still(sim)(i); });
    assert.ok(dart.alive && held && least > 0.34, `${design} from ${way}: alive ${dart.alive}, held ${held}, ${least}`);
  }
});

test('stunned, a raider makes for no berth, and one in it is let go', () => {
  const sim = above(), c = sim.rivalSat;
  sim.player.flight.position.set(0, 3000, 0);
  const dart = sim.spawnEnemy('dart', c.berths[0].off.clone(), new THREE.Quaternion());
  dart.dmg.hull = dart.dmg.hullMax * 0.2;
  dart.stun = 2;
  run(sim, 1.5, still(sim));
  assert.ok(!dart.satBerth);
  run(sim, 20, (i) => { if (dart.satBerth?.held) dart.stun = 2; return still(sim)(i); });
  assert.ok(dart.satSeen && !dart.satBerth && dart.dmg.hull < dart.dmg.hullMax / 2);
});

test('broken, its guns fall silent, what it held is let go, and it pays a quarter of what the walker does', () => {
  for (const side of ['hegemony', 'compact', 'bloom']) for (const sector of [5, 8]) {
    const sim = above({ sector, side }), was = sim.score, guns = sim.rivalSat.parts.filter((p) => p.role === 'pdturret');
    run(sim, 1, still(sim));
    const at = sim.rivalSat.flight.position, events = [];
    for (let i = 0; i < 4 && sim.rivalSat.alive; i++) events.push(...shoot(sim, at.clone().multiplyScalar(1 - 200 / at.length()), at, { damage: 1e5 })); // (a gun may stand in the way)
    assert.equal(sim.rivalSat.alive, false);
    assert.ok(guns.every((g) => !g.alive));
    assert.ok(seen(events, 'cruiserDown'));
    assert.equal(events.find((e) => e.type === 'kill' && e.role === 'rivalsat').points, Math.round((10 * walkerPay(sector)) / 4));
    assert.ok(sim.score > was);
    run(sim, 5, still(sim));
    assert.ok(sim.rivalSat.apart && !sim.solidHulls.includes(sim.rivalSat));
    assert.equal(sim.defeated[RIVAL_SATS[side][0].known], 1);
  }
});

test('a great one falls in three parts, in any order; its hull wears with them', () => {
  for (const side of ['hegemony', 'compact', 'bloom']) for (const turn of [0, 1, 2]) {
    const sim = above({ sector: 12, side }), c = sim.rivalSat, hearts = c.parts.filter((p) => p.role === 'satheart');
    assert.equal(hearts.length, 3);
    run(sim, 0.5, still(sim));
    const order = [0, 1, 2].map((i) => hearts[(i + turn) % 3]);
    assert.equal(seen(hit(sim, order[0]), 'satPart').left, 2);
    assert.ok(Math.abs(c.dmg.hull / c.dmg.hullMax - 2 / 3) < 0.05);
    assert.equal(seen(hit(sim, order[1]), 'satPart').left, 1);
    assert.ok(c.alive);
    hit(sim, order[2]);
    assert.equal(c.alive, false);
  }
});

test('its hull takes every shot of yours, wherever it lands', () => {
  const sim = above(), c = sim.rivalSat;
  run(sim, 0.5, still(sim));
  const at = hullPoint(c, new THREE.Vector3(0, 0, 0), new THREE.Vector3()), from = at.clone().multiplyScalar(1 - 200 / at.length());
  shoot(sim, from, at, { damage: 100 });
  assert.ok(Math.abs(c.dmg.hullMax - c.dmg.hull - 100) < 40, `${c.dmg.hullMax - c.dmg.hull} of 100`); // (by the shot's kind against a structure)
});

test('your wing leaves it to you till it has called or lost its dish, unless you aim at it', () => {
  const sim = above(), dish = part(sim, 'satdish'), gun = part(sim, 'pdturret');
  const mate = { spares: null, attacker: -1 };
  assert.equal(huntable(mate, gun, sim), false);
  sim.player.target = dish;
  assert.equal(huntable(mate, dish, sim), true);
  sim.player.target = null;
  run(sim, CALL.at + 0.1, still(sim));
  assert.equal(huntable(mate, gun, sim), true);
});

test('its guns fire on you within 450 of it, and not past that', () => {
  const fires = (off) => {
    const sim = above(), at = sim.rivalSat.flight.position, up = new THREE.Vector3(0, 1, 0).applyQuaternion(sim.rivalSat.flight.quaternion);
    const spot = at.clone().addScaledVector(up, off * 0.5).addScaledVector(at.clone().normalize(), -off * 0.86);
    let shots = 0;
    run(sim, 12, (i) => { sim.player.flight.position.copy(spot); sim.player.flight.velocity.set(0, 0, 0); sim.projectiles.forEachActive((p) => { if (p.owner === 'enemy') shots++; }); return still(sim)(i); });
    return shots;
  };
  assert.ok(fires(300) > 0);
  assert.equal(fires(560), 0);
});

test('each is drawn with every part its plan can lose, and its solids lie within it', () => {
  for (const [design, plan] of Object.entries(RIVAL_SAT_PLANS)) {
    const k = createKit({ fine: false });
    ({ ...DRAW_RIVAL_SAT, ...DRAW_BLOOM_SAT })[design](k);
    const names = new Set(k.parts.map((p) => p.name));
    for (const p of plan.parts) if (!['keep', 'hull', 'body'].includes(p.name)) assert.ok(names.has(p.name), `${design}: no ${p.name}`);
    assert.equal(plan.hull, SAT_SIZES[plan.size].hull);
    assert.equal(plan.parts.filter((p) => p.vital).length, plan.size === 'great' ? 3 : 1);
  }
});

test('none of its parts hardens under your fire, though its small guns are of a kind that does', () => {
  const { parts } = above().rivalSat;
  assert.ok(parts.some((p) => p.role in SIZES));
  for (const p of parts) assert.equal(p.dmg.staying, null, p.role);
});
