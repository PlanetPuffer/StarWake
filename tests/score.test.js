import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  createSim, EVENT_TYPES, POINTS, COMBO_WINDOW, COMBO_MAX, DROP_LIFE, MAX_PICKUPS, MAGNET, ARRIVE_TIME, BREATHER, BOSS_DELAY,
} from '../src/sim/world.js';
import { forwardOf } from '../src/sim/flight.js';
import { BOSS_CLEAR_SHARE, bossPay } from '../src/sim/bosspay.js';
import { DT, arena, controls, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const hold = (sim) => () => controls(sim);

/**
 * A `role` spawned `offset` from the player (in the player's frame: -z is ahead) and killed by one huge player
 * bolt this step. Returns the step's events.
 */
function playerKill(sim, role = 'dart', ahead = 80) {
  const f = sim.player.flight;
  const dir = forwardOf(f.quaternion, new Vector3()).multiplyScalar(Math.sign(ahead));
  const e = sim.spawnEnemy(role, f.position.clone().addScaledVector(dir, Math.abs(ahead)));
  e.stun = 100;
  e.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const ev = run(sim, DT, hold(sim));
  assert.equal(e.alive, false, `the ${role} survived`);
  return ev;
}

/** Put a pickup of `kind` at `pos`, at rest with a full life, in a free slot of the pool. */
function inject(sim, kind, pos) {
  const p = sim.pickups.find((x) => !x.alive);
  Object.assign(p, { kind, alive: true, life: DROP_LIFE });
  p.pos.copy(pos);
  p.vel.set(0, 0, 0);
  return p;
}

test('the scoring events are known', () => {
  for (const type of ['kill', 'sectorClear', 'drop', 'pickup']) assert.ok(EVENT_TYPES.includes(type), type);
  assert.deepEqual(POINTS, {
    aegis: 350,
    aegisring: 100,
    airfield: 300,
    anvil: 300,
    arsenal: 2500,
    barbshell: 220,
    battery: 275,
    bay: 300,
    beamtower: 300,
    breech: 500, keellens: 0,
    broadside: 150,
    burner: 250,
    buzzsaw: 160,
    capacitor: 200,
    carrier: 2000,
    clamp: 250,
    commanddrone: 800, marker: 100, shellpod: 150, bell: 75, bulwark: 225, digger: 200, skyguard: 210,
    coolant: 200,
    coupling: 0,
    courier: 400,
    crawler: 300,
    dart: 100,
    deckgun: 100,
    destroyerhegemony: 380, destroyercompact: 380,
    devilfish: 3000,
    dreadnought: 2500,
    drive: 200,
    droneswarm: 0,
    dropship: 450,
    eggsac: 350,
    emitter: 250,
    engine: 300,
    fieldgun: 275,
    firenode: 400,
    flagdrone: 1600,
    flak: 250,
    flakbattery: 350,
    forge: 0,
    fork: 150,
    frame: 250,
    frigate: 200,
    gatebow: 250,
    gateeye: 0,
    gategun: 200,
    gateheart: 0,
    gatehood: 100,
    gatehorn: 250,
    gatepetal: 50,
    generator: 300,
    ghost: 2500,
    gland: 250,
    grazer: 150,
    greatgate: 4000,
    guard: 300,
    gunboat: 300,
    hangar: 250,
    hatch: 150,
    hive: 350,
    hornpeak: 50,
    ironmaw: 4500,
    jelly: 160,
    crawlerrack: 0, crawlergun: 0,
    lampgun: 150,
    lancer: 300,
    launcher: 150,
    leech: 90,
    linewinch: 150,
    maelstrom: 3200,
    mimic: 200,
    minelayer: 150,
    mortar: 250,
    needlefin: 30,
    nose: 200,
    barge: 3000,
    reactor: 1800,
    rocketdrum: 150,
    catchbeam: 200,
    scrapbank: 120,
    organ: 3500,
    organbay: 0,
    organgun: 100,
    organsat: 0,
    ovarch: 3500,
    pdturret: 60,
    plate: 150,
    pointdef: 200,
    popup: 275,
    prism: 4000,
    pulsedrone: 180,
    pulser: 100,
    rack: 250,
    radar: 300,
    railcar: 300,
    rammer: 120,
    rayhorn: 200,
    raytail: 200,
    raywing: 200,
    reaver: 400,
    recoilram: 250,
    reflector: 200,
    relay: 300,
    repairrig: 300,
    rider: 140,
    rival: 165,
    rocketcarrier: 325,
    rockets: 150,
    root: 0,
    satdish: 0, satheart: 0,
    sheathfin: 50, sheathgun: 40, sheathpoint: 30, sheathpeak: 30, sheathengine: 40, // the rogues' cruiser's parts
    scavenger: 220,
    scrap: 50,
    shielder: 200,
    skimmer: 60,
    striker: 260, gunner: 300, shutter: 260,
    slab: 250,
    smokegun: 275,
    sniper: 175,
    speargun: 150,
    spitter: 250,
    splinter: 300,
    spore: 20,
    sterndrive: 50,
    sterngate: 150,
    stormcoil: 200,
    stormfort: 3000,
    stormrod: 0, falseghost: 0, deckdrone: 0,
    strafer: 150,
    tailgun: 150,
    tender: 250,
    terracegun: 150,
    tether: 375,
    tetherarm: 75,
    truck: 300,
    turret: 100,
    vehicle: 300,
    veilmast: 150,
    veilwing: 260,
    vent: 250,
    warden: 300,
    wingman: 150,
  });
  assert.equal(COMBO_WINDOW, 3);
  assert.equal(COMBO_MAX, 8);
});

test('chained kills raise the combo to ×8 and score at the raised multiplier', () => {
  const sim = arena();
  assert.deepEqual([sim.score, sim.combo, sim.comboTimer], [0, 1, 0]);
  const points = [];
  for (let i = 0; i < 9; i++) {
    const kill = ofType(playerKill(sim), 'kill');
    assert.equal(kill.length, 1);
    points.push(kill[0].points);
    assert.equal(kill[0].role, 'dart');
    run(sim, 1 - DT, hold(sim));
  }
  assert.deepEqual(points, [100, 200, 300, 400, 500, 600, 700, 800, 800]);
  assert.equal(sim.score, points.reduce((a, b) => a + b, 0));
  assert.equal(sim.combo, 8);
  assert.equal(sim.kills, 9);
});

test('three seconds without a kill reset the combo', () => {
  const sim = arena();
  playerKill(sim);
  playerKill(sim);
  assert.equal(sim.combo, 2);
  run(sim, COMBO_WINDOW + 0.1, hold(sim));
  assert.equal(sim.combo, 1);
  assert.equal(sim.comboTimer, 0);
  const [kill] = ofType(playerKill(sim, 'strafer'), 'kill');
  assert.deepEqual([kill.points, kill.combo], [150, 1]);
});

test("only the player's kills score", () => {
  const sim = arena();
  sim.spawnEnemy('dart', new Vector3(0, 0, -300));
  sim.killAllEnemies();
  const f = sim.player.flight;
  sim.spawnEnemy('rammer', f.position.clone().add(forwardOf(f.quaternion, new Vector3()).multiplyScalar(4)));
  const ev = run(sim, 0.2, hold(sim));
  assert.ok(ofType(ev, 'explode').length >= 1, 'the rammer blew up');
  assert.equal(ofType(ev, 'kill').length, 0);
  assert.equal(sim.score, 0);
});

/** Skip every wave of a sector sim, then its boss; returns the events from the boss going down through the next step. */
function clearSector(sim) {
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, hold(sim));
    sim.skipWave();
    run(sim, DT, hold(sim));
  }
  run(sim, BOSS_DELAY + 0.1, hold(sim));
  assert.ok(sim.boss, 'the boss arrived');
  sim.skipWave();
  return run(sim, DT, hold(sim));
}

test('clearing a sector pays 500 × sector, plus 300 × sector when the hull took no damage, plus the clear share of the boss pay', () => {
  const boss = Math.round(10 * bossPay('dreadnought', 3) * BOSS_CLEAR_SHARE);
  const flawless = createSim({ seed: 3, environment: 'belt', sector: { number: 3, boss: 'dreadnought' } });
  flawless.invincible = true;
  const ev = clearSector(flawless);
  const types = ev.map((e) => e.type);
  assert.ok(types.indexOf('sectorClear') >= 0 && types.indexOf('sectorClear') < types.indexOf('gateOpen'), 'the bonus comes before the gate');
  assert.deepEqual(ofType(ev, 'sectorClear').map(({ bonus, flawless: f, boss }) => [bonus, f, boss]), [[2400, true, boss]]);
  assert.equal(flawless.score, 2400 + boss, 'a debug kill of the boss scores no kill points');
  assert.equal(flawless.cleared, true);

  const hurt = createSim({ seed: 3, environment: 'belt', sector: { number: 3, boss: 'dreadnought' } });
  hurt.player.dmg.shield = 0;
  const p = hurt.player.flight.position;
  hurt.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
  run(hurt, DT * 2, hold(hurt));
  assert.equal(hurt.flawless, false);
  hurt.invincible = true;
  assert.deepEqual(ofType(clearSector(hurt), 'sectorClear').map((e) => [e.bonus, e.boss]), [[1500, boss]]);
  assert.equal(createSim({ seed: 3 }).cleared, false);
});

test('shield damage keeps a sector flawless; hull damage does not', () => {
  const sim = arena();
  sim.invincible = false;
  const shot = () => {
    const p = sim.player.flight.position;
    sim.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
    return run(sim, DT * 2, hold(sim));
  };
  assert.ok(ofType(shot(), 'playerHit').length === 1);
  assert.equal(sim.flawless, true, 'the shield took it');
  sim.player.dmg.shield = 0;
  shot();
  assert.equal(sim.flawless, false);
});

test('a new sector starts the combo at ×1 on top of the carried score', () => {
  const sim = createSim({ seed: 3, environment: 'belt', sector: { number: 2, boss: 'carrier', score: 5000 } });
  sim.invincible = true;
  assert.deepEqual([sim.score, sim.combo], [5000, 1]);
  const [kill] = ofType(playerKill(sim), 'kill');
  assert.equal(kill.combo, 1);
  assert.equal(sim.score, 5100);
});

test('kills drop hull patches and credit chips at about 10% and 12%', () => {
  const sim = arena();
  const drops = { hull: 0, credits: 0 };
  for (let i = 0; i < 1000; i++) {
    for (const d of ofType(playerKill(sim, 'dart', -80), 'drop')) drops[d.kind]++;
    for (const p of sim.pickups) p.alive = false;
  }
  assert.ok(drops.hull >= 70 && drops.hull <= 130, `hull patches ${drops.hull}`);
  assert.ok(drops.credits >= 90 && drops.credits <= 150, `credit chips ${drops.credits}`);
});

test('a drop drifts to a nearby ship and is collected', () => {
  const sim = arena();
  const f = sim.player.flight;
  sim.player.dmg.hull = 50;
  const side = new Vector3(1, 0, 0).applyQuaternion(f.quaternion);
  inject(sim, 'hull', f.position.clone().addScaledVector(side, MAGNET - 20));
  let ev = run(sim, 2, hold(sim));
  assert.deepEqual(ofType(ev, 'pickup').map((e) => e.kind), ['hull']);
  assert.equal(sim.player.dmg.hull, 65, '15% of a 100 hull');
  sim.player.dmg.hull = 95;
  inject(sim, 'hull', f.position.clone().addScaledVector(side, 10));
  run(sim, 1, hold(sim));
  assert.equal(sim.player.dmg.hull, 100, 'a patch never overfills the hull');
  inject(sim, 'credits', f.position.clone().addScaledVector(side, -10));
  ev = run(sim, 1, hold(sim));
  assert.deepEqual(ofType(ev, 'pickup').map((e) => e.kind), ['credits']);
  assert.equal(sim.chips, 25);
  const far = inject(sim, 'credits', f.position.clone().addScaledVector(side, 200));
  const at = far.pos.clone();
  run(sim, 2, hold(sim));
  assert.ok(far.alive && far.pos.distanceTo(at) < 1, 'a far drop only drifts');
  assert.ok(sim.pickups.every((p) => !p.alive || p === far), 'collected pickups leave the pool');
});

test('drops fade after 20 s, and at most 12 float at once', () => {
  const sim = arena();
  const behind = (d) => sim.player.flight.position.clone().addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), -d);
  const p = inject(sim, 'hull', behind(200));
  run(sim, DROP_LIFE - 0.1, hold(sim));
  assert.equal(p.alive, true);
  run(sim, 0.2, hold(sim));
  assert.equal(p.alive, false);

  assert.equal(sim.pickups.length, MAX_PICKUPS);
  let announced = 0;
  for (let i = 0; i < 300; i++) {
    announced += ofType(playerKill(sim, 'dart', -80), 'drop').length;
    assert.ok(sim.pickups.filter((x) => x.alive).length <= MAX_PICKUPS);
  }
  assert.equal(sim.pickups.filter((x) => x.alive).length, MAX_PICKUPS, 'the pool filled');
  assert.equal(announced, MAX_PICKUPS, 'no drop is made, or announced, past the cap');
});

test("the combo's fraction crosses a leg with it; a save from before it was carried starts at a whole step", () => {
  const carry = { shield: 1, boost: 1, combo: 3, comboTimer: 2, flawless: true, secondaries: [], modules: [], overcharge: 0, scan: 0 };
  const start = (over) => arena({}, {}, 5, { sector: { number: 2, boss: 'carrier', twist: null, carry: { ...carry, ...over } } }).comboPart;
  assert.equal(start({ comboPart: 0.4 }), 0.4);
  assert.equal(start({}), 1);
});
