import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, KINDS, effectOf, kindOf, matchupLine, multiplier, sporeKind, structureClass } from '../src/sim/matchups.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { ROLE_STATS, WARD_FACTOR } from '../src/sim/ai.js';
import { STRUCTURES } from '../src/gen/sites.js';
import { applyDamage, createDamageable } from '../src/sim/damage.js';
import { statsFor } from '../src/sim/arsenal.js';
import { BOSS_ARMOR, BOSS_FORMS } from '../src/sim/boss.js';
import { bossStats } from '../src/sim/stages.js';
import { Vector3 } from 'three';
import { DT, arena, controls, high, inRun, placeAhead, run, settle, shoot, topOf, landed, openRun, openStructures } from './simkit.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('every weapon names its kind, and nothing else does', () => {
  const want = {
    pulse: 'energy', lance: 'energy', drone: 'energy', nova: 'energy', beamcarbine: 'energy', refractor: 'energy', arcburst: 'energy', needles: 'energy', arccaster: 'energy',
    scatter: 'kinetic', rail: 'kinetic', needlegun: 'kinetic', ricochet: 'kinetic', penetrator: 'kinetic', massdriver: 'kinetic', ramprow: 'kinetic', talons: 'kinetic',
    seeker: 'explosive', swarm: 'explosive', flak: 'explosive', mines: 'explosive', siegemortar: 'explosive', mortarstrike: 'explosive',
    acidsprayer: 'acid', acidspit: 'acid', // the Bloom's (the creature expansion, PR 5); its spore pod's cloud has no one kind (see sporeKind)
  };
  for (const id of Object.keys(ITEMS)) assert.equal(kindOf(id), want[id] ?? null, id);
  for (const k of Object.values(want)) assert.ok(KINDS.includes(k));
});

test('every role has a class, and every breakable structure', () => {
  const want = {
    light: ['rival', 'dart', 'strafer', 'fork', 'sniper', 'minelayer', 'courier', 'frigate', 'shielder', 'rammer', 'pulser', 'pulsedrone', 'aegis', 'aegisring'],
    armoured: ['vehicle', 'gunboat', 'anvil', 'carrier', 'dreadnought', 'turret', 'deckgun', 'hangar', 'vent', 'broadside', 'slab', 'rack', 'core', 'bridge', 'arsenal', 'frame', 'hatch', 'rockets', 'ghost', 'nose', 'drive', 'veilmast', 'tailgun', 'plate', 'linewinch', 'sterngate', 'hornpeak', 'sterndrive', 'ironmaw', 'capacitor', 'launcher', 'gear', 'maelstrom', 'clamp', 'reflector', 'scavenger', 'buzzsaw', 'buzzblade', 'reaver', 'scrap', 'pdturret', 'terracegun', 'bay', 'engine', 'tether', 'tetherarm', 'truck', 'railcar', 'dropship', 'lampgun', 'commanddrone'],
    creature: ['leech', 'jelly', 'spore', 'mimic', 'hive', 'spitter', 'eggsac', 'leviathan', 'coil', 'node', 'needlefin', 'veilwing', 'barbshell', 'ovarch', 'gland', 'skimmer', 'rider', 'husk', 'crawler', 'root'],
    structure: ['generator', 'walkerknee', 'walkergun', 'walkercore', 'flak', 'fieldgun', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun', 'relay', 'tender', 'stormfort', 'stormcoil', 'speargun', 'stormrod', 'organ', 'organgun', 'organsat', 'organbay', 'prism', 'lancer', 'guard', 'splinter', 'emitter', 'firenode', 'coolant', 'coupling', 'forge', 'burner', 'breech', 'crescent', 'vigil', 'bombard', 'recoilram', 'droneswarm'],
  };
  const named = Object.values(want).flat();
  assert.deepEqual([...named].sort(), Object.keys(ROLE_STATS).sort(), 'the table covers every role');
  for (const [cls, roles] of Object.entries(want)) for (const role of roles) assert.equal(ROLE_STATS[role].class, cls, role);
  for (const c of Object.keys(want)) assert.ok(CLASSES.includes(c));
  assert.deepEqual(Object.fromEntries(Object.keys(STRUCTURES).map((k) => [k, structureClass(k)])),
    { tank: 'structure', pod: 'creature', mast: 'structure', silo: 'structure', wall: null, bunker: null, spire: null });
});

test('the table', () => {
  const rows = {
    energy: [1.5, 1.25, 1, 1, 1],
    kinetic: [0.75, 1, 1.25, 1.5, 1],
    explosive: [1, 0.75, 1.5, 1, 1.5],
  };
  const layers = ['shield', 'light', 'armoured', 'creature', 'structure'];
  for (const [kind, row] of Object.entries(rows)) layers.forEach((l, i) => assert.equal(multiplier(kind, l), row[i], `${kind} vs ${l}`));
  assert.equal(multiplier(null, 'light'), 1);
  assert.equal(multiplier('kinetic', null), 1);
  assert.equal(effectOf(1.5), 'strong');
  assert.equal(effectOf(0.75), 'weak');
  assert.equal(effectOf(1), null);
});

test("each kind's line says what it is strong and weak against", () => {
  assert.equal(matchupLine('energy'), 'Strong vs shields, light ships');
  assert.equal(matchupLine('kinetic'), 'Strong vs armour, creatures · Weak vs shields');
  assert.equal(matchupLine('explosive'), 'Strong vs armour, structures · Weak vs light ships');
  assert.equal(matchupLine(null), null);
});

test('the starting loadout meets nothing below ×1 on a required target, a boss or its parts', () => {
  const required = ['generator', 'flak', 'battery', 'beamtower', 'hive', 'carrier', 'dreadnought', 'leviathan', 'turret', 'hangar', 'vent', 'slab', 'rack', 'node'];
  for (const kind of [kindOf('pulse'), kindOf('seeker')]) {
    assert.ok(multiplier(kind, 'shield') >= 1, `${kind} vs shield`);
    for (const role of required) assert.ok(multiplier(kind, ROLE_STATS[role].class) >= 1, `${kind} vs ${role}`);
  }
});

/** The hull a guard has from its boss's form alone (see boss.js BOSS_FORMS). */
const guardHull = (role) => Object.values(BOSS_FORMS).flat().find((f) => f.parts[role])?.parts[role].hull;

test('the report: raw damage to kill each role, today and by kind, and the starter never needs more', (t) => {
  const required = new Set(['generator', 'flak', 'battery', 'beamtower', 'hive', 'carrier', 'dreadnought', 'leviathan', 'turret', 'hangar', 'vent', 'slab', 'rack', 'node']);
  const toKill = (role, kind) => {
    const { shield, hull = guardHull(role) } = bossStats(role, 1);
    return shield / multiplier(kind, 'shield') + hull / multiplier(kind, ROLE_STATS[role].class);
  };
  const lines = [`role        today  ${KINDS.map((k) => k.padStart(11)).join('')}`];
  for (const role of Object.keys(ROLE_STATS)) {
    const today = toKill(role, null);
    lines.push(`${role.padEnd(11)} ${String(Math.round(today)).padStart(5)}  ${KINDS.map((k) => `${Math.round((100 * toKill(role, k)) / today)}%`.padStart(11)).join('')}`);
    if (required.has(role)) for (const id of ['pulse', 'seeker']) assert.ok(toKill(role, kindOf(id)) <= today + 1e-9, `${id} on a ${role}`);
  }
  t.diagnostic(`raw damage to kill (shield + hull), and each kind's share of it:\n${lines.join('\n')}`);
});

test('a hit that breaks a shield carries its raw remainder into the hull at the hull\'s multiplier', () => {
  const d = createDamageable({ hull: 100, shield: 10 });
  const r = applyDamage(d, 40, { shield: 0.75, hull: 1.25 });
  close(r.shieldDamage, 10);
  close(r.hullDamage, (40 - 10 / 0.75) * 1.25);
  close(d.hull, 100 - (40 - 10 / 0.75) * 1.25);
  assert.equal(r.shieldBroken, true);
});

test('a hit that stops in the shield scales by the shield entry only', () => {
  const d = createDamageable({ hull: 100, shield: 50 });
  const r = applyDamage(d, 20, { shield: 1.5, hull: 0.75 });
  close(r.shieldDamage, 30);
  assert.equal(r.hullDamage, 0);
});

test('a hit the shield soaks whole leaves the hull exactly as it was', () => {
  for (const [amount, m] of [[0.0137, 0.75], [0.3699, 0.75], [0.0274, 1.5]]) {
    const d = createDamageable({ hull: 100, shield: 50 });
    const r = applyDamage(d, amount, { shield: m, hull: 1.25 });
    assert.equal(r.hullDamage, 0, `${amount} at ×${m}`);
    assert.equal(d.hull, 100);
  }
});

test('without multipliers applyDamage deals what it did', () => {
  const d = createDamageable({ hull: 100, shield: 10 });
  const r = applyDamage(d, 40);
  assert.deepEqual(r, { shieldDamage: 10, fleshDamage: 0, hullDamage: 30, destroyed: false, shieldBroken: true });
  const e = createDamageable({ hull: 20 });
  assert.equal(applyDamage(e, 30, { shield: 1, hull: 1.5 }).hullDamage, 20, 'capped at the hull left');
  assert.equal(e.dead, true);
});

// ---------- every path carries its kind ----------

/** A `role` parked `ahead` of the player in `sim`, stunned, its shield set to `shield` and its hull deep. */
function parked(sim, role, ahead = 150, { shield = 0 } = {}) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -ahead)), ahead);
  e.dmg.shield = e.dmg.shieldMax = shield;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.stun = 1e3;
  return e;
}
const lost = (e) => e.dmg.shieldMax - e.dmg.shield + e.dmg.hullMax - e.dmg.hull;
const hitsOn = (events, e) => events.filter((v) => v.type === 'hit' && v.targetId === e.id);
/** Keep `e` parked `ahead` (and `side`), still and stunned. */
const keep = (sim, e, ahead, side = 0) => { placeAhead(sim, e, ahead, side); e.stun = 1e3; };
const aimAt = (sim, e) => e.flight.position.clone().sub(sim.player.flight.position).normalize();

/** Run `scenario()` (it returns the target) as is, then with `role`'s class swapped to `base`: lost over lost at base. */
function against(role, base, scenario) {
  const typed = lost(scenario());
  const was = ROLE_STATS[role].class;
  ROLE_STATS[role].class = base;
  try {
    return typed / lost(scenario());
  } finally {
    ROLE_STATS[role].class = was;
  }
}

test("each primary's bolts deal its kind's entry against the class they hit, and say so", () => {
  const cases = [['rail', 'gunboat', 1.25, 'strong', 120], ['pulse', 'dart', 1.25, 'strong', 120], ['scatter', 'leech', 1.5, 'strong', 40], ['pulse', 'gunboat', 1, null, 120]];
  for (const [id, role, m, effect, ahead] of cases) { // a leech is small: the scatter gun's cone straddles it from further
    const sim = arena({ primary: { id, level: 1 } });
    const e = parked(sim, role, ahead);
    const ev = run(sim, 1.5, () => (keep(sim, e, ahead), controls(sim, { fire: true })));
    const hits = hitsOn(ev, e);
    assert.ok(hits.length > 0, `${id}: no hits on the ${role}`);
    const shot = sim.player.primary.shot, near = shot.taper?.near ?? 1; // the scatter gun's, this close
    close(lost(e), hits.length * shot.damage * near * m, 1e-6);
    for (const h of hits) assert.equal(h.effect, effect, `${id} on a ${role}`);
  }
});

test("the drone's bolts are energy", () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  const e = parked(sim, 'dart', 200);
  run(sim, DT, () => controls(sim));
  run(sim, DT, () => controls(sim, { modules: [true, false] }));
  const ev = run(sim, 3, () => (keep(sim, e, 200), controls(sim)));
  const hits = hitsOn(ev, e);
  assert.ok(hits.length >= 5, `${hits.length} drone hits`);
  close(lost(e), hits.length * ITEMS.drone.base.damage * 1.25, 1e-6);
  assert.ok(hits.every((h) => h.effect === 'strong'));
});

/** A seeker locked on and fired at a parked `role`: the target once the missile has landed, and the events. */
function seekerOn(role) {
  const sim = arena({ secondaries: [{ id: 'seeker', level: 1 }, null, null] });
  const e = parked(sim, role, 250);
  run(sim, 0.9, () => (keep(sim, e, 250), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
  const ev = run(sim, 4, () => (keep(sim, e, 250), controls(sim, { aimDir: aimAt(sim, e) })));
  return { e, ev };
}

test('a seeker missile is explosive: strong on armour, weak on a light ship', () => {
  for (const [role, m, effect] of [['gunboat', 1.5, 'strong'], ['dart', 0.75, 'weak']]) {
    const { e, ev } = seekerOn(role);
    assert.ok(ev.some((v) => v.type === 'ordnanceHit' && v.targetId === e.id), `the missile missed the ${role}`);
    close(lost(e), statsFor('seeker', 1).damage * m, 1e-6);
    assert.equal(hitsOn(ev, e)[0].effect, effect);
  }
});

test('a flak burst and a mine are explosive', () => {
  const flak = () => {
    const sim = arena({ secondaries: [{ id: 'flak', level: 1 }, null, null] });
    const e = parked(sim, 'gunboat', 120);
    run(sim, DT, () => (keep(sim, e, 120), controls(sim, { secondary: true })));
    run(sim, 2, () => (keep(sim, e, 120), controls(sim)));
    assert.ok(lost(e) > 0, 'the flak missed');
    return e;
  };
  close(against('gunboat', 'creature', flak), 1.5, 1e-9);
  const mine = () => {
    const sim = arena({ secondaries: [{ id: 'mines', level: 1 }, null, null] });
    const e = parked(sim, 'dart', -25);
    run(sim, DT, () => (keep(sim, e, -25), controls(sim, { secondary: true })));
    run(sim, 2, () => (keep(sim, e, -25), controls(sim)));
    assert.ok(lost(e) > 0, 'the mine never blew');
    return e;
  };
  close(against('dart', 'creature', mine), 0.75, 1e-9);
});

test("the lance is energy, and its first layer is the target's shield", () => {
  const sim = arena({ secondaries: [{ id: 'lance', level: 1 }, null, null] });
  const e = parked(sim, 'strafer', 200, { shield: 20 });
  run(sim, 1.3, () => (keep(sim, e, 200), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
  sim.player.secondaries[0].chargeT = sim.player.secondaries[0].stats.chargeTime; // the minimum shot, no overcharge
  const ev = run(sim, DT, () => (keep(sim, e, 200), controls(sim, { aimDir: aimAt(sim, e) })));
  assert.ok(ev.some((v) => v.type === 'beam'), 'no beam');
  const st = statsFor('lance', 1);
  assert.equal(e.dmg.shield, 0);
  close(e.dmg.hullMax - e.dmg.hull, (st.damage - 20 / 1.5) * 1.25, 1e-6);
  assert.equal(hitsOn(ev, e)[0].effect, 'strong', 'by the shield entry');
});

test("the nova's shockwave is energy", () => {
  const nova = () => {
    const sim = arena({ shield: { id: 'nova', level: 1 } });
    sim.invincible = false;
    sim.player.dmg.hull = sim.player.dmg.hullMax = 1e4;
    sim.player.dmg.shield = 1;
    const e = parked(sim, 'dart', 25);
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
    const ev = run(sim, DT * 3, () => (keep(sim, e, 25), controls(sim)));
    assert.ok(ev.some((v) => v.type === 'burst' && v.kind === 'nova'), 'no nova');
    return e;
  };
  close(against('dart', 'armoured', nova), 1.25, 1e-9);
});

test('enemy fire on the player is untyped and unchanged', () => {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1000;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, DT * 3, () => controls(sim));
  assert.equal(sim.player.dmg.hull, 950);
  const hits = ev.filter((v) => v.type === 'hit' && v.targetId === sim.player.id);
  assert.ok(hits.length === 1 && hits[0].effect === null);
});

test('a warded light ship takes the light entry times the ward, and reads strong', () => {
  const sim = arena();
  const e = parked(sim, 'dart', 120);
  const d = sim.spawnEnemy('shielder', new Vector3(0, 0, -120));
  const hold = () => { keep(sim, e, 120); placeAhead(sim, d, 120, 30); };
  run(sim, DT, () => (hold(), controls(sim)));
  assert.equal(e.wardedBy, d.id, 'not warded');
  const ev = run(sim, 1, () => (hold(), controls(sim, { fire: true })));
  const hits = hitsOn(ev, e);
  assert.ok(hits.length > 0);
  close(lost(e), hits.length * sim.player.primary.shot.damage * 1.25 * WARD_FACTOR, 1e-6);
  assert.ok(hits.every((h) => h.effect === 'strong'));
  // A ward is not a shield: a kinetic slug reads by the light entry (×1), not the shield's (×0.75, weak).
  const rail = arena({ primary: { id: 'rail', level: 1 } });
  const r = parked(rail, 'dart', 120);
  const rd = rail.spawnEnemy('shielder', new Vector3(0, 0, -120));
  const rhold = () => { keep(rail, r, 120); placeAhead(rail, rd, 120, 30); };
  run(rail, DT, () => (rhold(), controls(rail)));
  assert.equal(r.wardedBy, rd.id, 'not warded');
  const slugs = hitsOn(run(rail, 1.5, () => (rhold(), controls(rail, { fire: true }))), r);
  assert.ok(slugs.length > 0 && slugs.every((h) => h.effect === null), 'a warded dart read by the shield entry');
});

test("a kinetic bolt on a leviathan's segment hurts the head as a creature", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'leviathan'));
  boss.ai.timer = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  const before = boss.dmg.hull + boss.dmg.shield;
  sim.projectiles.spawn({ pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-800), damage: 60, owner: 'player', life: 1, radius: 0.6, kind: 'slug', pierce: 4, damageKind: 'kinetic' });
  for (let i = 0; i < 12; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); } // light enough to land in full (see staying.js)
  close(before - boss.dmg.hull - boss.dmg.shield, 60 * 0.5 * BOSS_ARMOR * 1.5, 1e-6);
});

test('a structure takes its class entry from a missile, a bolt and a blast', () => {
  const sim = openRun(['silo', 'mast']);
  sim.invincible = true;
  const hold = high(sim);
  const silo = openStructures(sim, 'silo')[0];
  sim.ordnance.spawn({ kind: 'missile', pos: topOf(silo).add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: 40, life: 1, owner: 'player', damageKind: 'explosive' });
  settle(sim, 20, hold);
  close(silo.hpMax - silo.hp, 40 * 1.5);

  const mast = openStructures(sim, 'mast')[0];
  const burst = (damageKind) => {
    const before = mast.hp;
    sim.ordnance.spawn({ kind: 'flak', pos: new Vector3(mast.x + 4, mast.y + 30, mast.z), vel: new Vector3(0, -1, 0), damage: 30, blast: 15, fuse: 1, life: DT / 2, owner: 'player', damageKind });
    settle(sim, 2, hold);
    const took = before - mast.hp;
    mast.hp = before;
    return took;
  };
  const typed = burst('explosive');
  assert.ok(typed > 0, 'the burst missed the mast');
  close(typed / burst(null), 1.5, 1e-9);

  let nest = null;
  for (let seed = 1; !nest; seed++) { // a nebula's ice world with a pod out from under every dome
    const run = inRun('ice', 6, seed, { environment: 'nebula' });
    if (openStructures(run, 'pod').length) nest = run;
  }
  nest.invincible = true;
  const pod = openStructures(nest, 'pod')[0];
  assert.ok(pod, 'no pod');
  const ev = shoot(nest, topOf(pod).add(new Vector3(0, 40, 0)), topOf(pod).add(new Vector3(0, -2, 0)), { damage: 10, damageKind: 'kinetic', hold: high(nest) });
  close(pod.hpMax - pod.hp, 15);
  assert.ok(ev.some((v) => v.type === 'hit' && v.targetId === null && v.effect === 'strong'), 'the bolt on the pod read other than strong');
});

test('an explosive hit on a structure reads strong, by a missile and by a blast; an energy beam reads plain', () => {
  const sim = openRun(['silo', 'mast'], 1, { loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  sim.invincible = true;
  const hold = high(sim);
  const silo = openStructures(sim, 'silo')[0];
  sim.ordnance.spawn({ kind: 'missile', pos: topOf(silo).add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: 40, life: 1, owner: 'player', damageKind: 'explosive' });
  const struck = settle(sim, 20, hold).filter((v) => v.type === 'hit' && v.targetId === null);
  assert.deepEqual(struck.map((v) => v.effect), ['strong'], 'the missile on the silo');
  const mast = openStructures(sim, 'mast')[0];
  sim.ordnance.spawn({ kind: 'flak', pos: new Vector3(mast.x + 4, mast.y + 30, mast.z), vel: new Vector3(0, -1, 0), damage: 30, blast: 15, fuse: 1, life: DT / 2, owner: 'player', damageKind: 'explosive' });
  const burst = settle(sim, 2, hold).filter((v) => v.type === 'hit' && v.targetId === null);
  assert.ok(burst.length > 0 && burst.every((v) => v.effect === 'strong'), 'the burst on the mast');
  // The lance straight down the silo: energy is ×1 on a structure, so no reading beyond the beam.
  const f = sim.player.flight, over = topOf(silo).add(new Vector3(0, 80, 0));
  f.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const aim = { aimDir: new Vector3(0, -1, 0), aimUp: new Vector3(0, 0, -1) };
  const ev = [];
  for (let i = 0; i < Math.round(1.3 / DT) + 1; i++) {
    f.position.copy(over);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, i < Math.round(1.3 / DT) ? { ...aim, secondary: true } : aim));
    ev.push(...sim.drainEvents());
  }
  assert.ok(ev.some((v) => v.type === 'beam'), 'no beam');
  assert.ok(silo.hp < silo.hpMax - 60, 'the beam missed the silo');
  assert.ok(!ev.some((v) => v.type === 'hit' && v.effect), 'the beam read strong or weak');
});

test("a tank's blast is explosive to an enemy and untyped to the player", () => {
  let playerLoss = [];
  const scenario = (strip) => () => { // strip: the blast's kind taken away, for the untyped baseline
    const sim = openRun(['tank']);
    const tanks = openStructures(sim, 'tank');
    const near = tanks.filter((t) => Math.hypot(t.x - tanks[0].x, t.z - tanks[0].z) < 50);
    const target = sim.spawnGround('generator', tanks[0].x + 12, tanks[0].z, 3);
    target.dmg.shield = target.dmg.shieldMax = 0;
    target.dmg.hull = target.dmg.hullMax = 1e6;
    sim.invincible = false;
    const p = sim.player.dmg;
    p.shield = p.shieldMax = 0;
    p.hull = p.hullMax = 1e6;
    const blast = STRUCTURES.tank.blast, was = blast.damageKind;
    if (strip) blast.damageKind = null;
    try {
      shoot(sim, topOf(tanks[0]).add(new Vector3(0, 40, 0)), topOf(tanks[0]), { damage: 100, hold: topOf(near.at(-1)).add(new Vector3(0, 12, 0)) });
    } finally {
      blast.damageKind = was;
    }
    playerLoss.push(p.hullMax - p.hull);
    return target;
  };
  close(against('generator', 'creature', scenario(false)), 1.5, 1e-9);
  assert.ok(playerLoss[0] > 0, 'the blast missed the player');
  const typed = playerLoss[0];
  playerLoss = [];
  scenario(true)();
  close(playerLoss[0], typed, 1e-9);
});

test("a rock takes a bolt's raw damage whatever its kind", () => {
  for (const damageKind of KINDS) {
    const sim = arena();
    const rock = sim.asteroids.find((a) => a.alive && a.radius > 6);
    rock.pos.copy(sim.player.flight.position).add(new Vector3(0, 0, -100));
    rock.hp = 1000;
    sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -20)), vel: new Vector3(0, 0, -600), damage: 10, owner: 'player', life: 1, radius: 0.6, damageKind });
    const ev = run(sim, 0.5, () => controls(sim));
    assert.ok(ev.some((v) => v.type === 'hit' && v.targetId === null && v.effect === null), `no plain hit on the rock (${damageKind})`);
    assert.equal(1000 - rock.hp, 10, damageKind);
  }
});

test("a spore pod's cloud: acid on a ship whose shield holds (it eats shields), untyped once it is down (it rots any hull alike)", () => {
  assert.equal(sporeKind(true), 'acid');
  assert.equal(sporeKind(false), null);
  for (const cls of ['light', 'armoured', 'creature', 'structure']) assert.equal(multiplier(sporeKind(false), cls), 1, cls);
  assert.equal(multiplier(sporeKind(true), 'shield'), 1.5);
});
