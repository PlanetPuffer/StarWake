// The Gunnery school and the Beacon in a fight over your base, and the base's own ships (src/sim/baseships.js): when they
// come, that none of them is of your wing, whom they go for, and that what they destroy pays nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BASE_SHIP_PAINT } from '../src/gen/palettes.js';
import { messageFor } from '../src/ui/messages.js';
import { BEACON_SHIPS, SCHOOL, newBase } from '../src/sim/base.js';
import { guardOf } from '../src/sim/baseattack.js';
import { BASE_SHIP_FIRE, KEEPS } from '../src/sim/baseships.js';
import { MAX_WING, WING_GUN } from '../src/sim/wing.js';
import { createRun, foldLeg } from '../src/sim/run.js';
import { bossBar, rosterRows } from '../src/ui/hud.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';

const IDLE = { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: 0, fire: false };
const fly = (sim, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60, IDLE); each(); } };
const lit = (level, more = {}) => ({ ...baseWith({}), lots: { l1: { id: 'beacon', level, ...more } } });
/** The tower's hull at `share`. */
const hit = (sim, share) => { const { dmg } = sim.baseFight.stands.tower; dmg.hull = dmg.hullMax * share; };

test('as the tower falls under half the Beacon brings 1, 2 or 3 ships, once, and none while it is broken', () => {
  for (const level of [1, 2, 3]) {
    const sim = baseSim({ base: lit(level), quiet: true });
    hit(sim, 0.51);
    fly(sim, 0.5);
    assert.equal(sim.baseFight.ships.ships.length, 0, 'half is not under half');
    hit(sim, 0.49);
    fly(sim, 0.5);
    assert.equal(sim.baseFight.ships.ships.length, BEACON_SHIPS[level]);
    assert.equal(messageFor(sim.drainEvents().find((e) => e.type === 'baseShips'), sim).news.text, ['', 'BEACON LIT · 1 SHIP COMES TO CAIRN', 'BEACON LIT · 2 SHIPS COME TO CAIRN', 'BEACON LIT · 3 SHIPS COME TO CAIRN'][level]);
    hit(sim, 1);
    fly(sim, 0.2);
    hit(sim, 0.3);
    fly(sim, 0.2);
    assert.equal(sim.wing.length, BEACON_SHIPS[level], 'once a fight');
  }
  const none = baseSim({ base: lit(3, { broken: true }), quiet: true });
  hit(none, 0.4);
  fly(none, 0.5);
  assert.equal(none.wing.length, 0);
  const mid = baseSim({ base: lit(3), quiet: true });
  mid.baseFight.broken.push('l1');
  hit(mid, 0.4);
  fly(mid, 0.5);
  assert.equal(mid.wing.length, 0, 'broken in this fight');
});

test('they come beside a full wing, in the base\'s paint, whoever you fly for, and leave your beacon free', () => {
  for (const [side, by] of PILOTS) {
    const sim = baseSim({ side, by, base: lit(3), quiet: true });
    hit(sim, 0.4);
    fly(sim, 0.1);
    const ours = [...sim.baseFight.ships.ships];
    assert.equal(ours.length, 3);
    for (const w of ours) {
      assert.deepEqual(w.palette, { ...w.palette, ...BASE_SHIP_PAINT }, `${side}: in the base's paint`);
      assert.ok(!w.fusion && w.dmg.shieldMax > 0 && !(w.dmg.fleshMax > 0), 'no growth on them');
      assert.ok(!w.carrier && !w.mate && !w.beacon);
    }
    assert.equal(rosterRows(sim).length, 0, 'none on your roster');
    assert.equal(bossBar(sim).name, 'CAIRN TOWER · 3 SHIPS');
    const mine = side === 'bloom' ? sim.callWing() : [...sim.callWing(), ...sim.callWing()];
    assert.equal(sim.wing.filter((w) => !w.ofBase).length, mine.length);
    if (side !== 'bloom') assert.ok(mine.length >= 2 && mine.length <= MAX_WING, 'your places are all yours');
    assert.equal(rosterRows(sim).filter((r) => r.callsign).length, mine.length);
    assert.ok(foldLeg({ ...createRun(1, [], 'wayfarer', side), sector: 8 }, sim).carry.wing.every((w) => w.callsign), 'they stay with the base');
  }
});

test('they go for a dropship far out, every third keeps by the tower, and with nobody there they circle the town', () => {
  const sim = baseSim({ base: lit(3), quiet: true });
  hit(sim, 0.4);
  fly(sim, 6);
  const { ships } = sim.baseFight.ships;
  assert.equal(ships.filter((w) => w.keeps).length, 1);
  for (const w of ships) assert.ok(Math.hypot(w.flight.position.x, w.flight.position.z) < 420, 'round the town');
  sim.player.flight.position.set(-900, 500, -900);
  const [e] = sim.spawnGroup('gunboat', undefined, 1, undefined, undefined, { side: 'hegemony' });
  e.flight.position.set(700, 420, 0);
  e.dmg.hull = e.dmg.hullMax = 1e6;
  let away = 0;
  for (let t = 0; t < 10; t++) {
    fly(sim, 1, () => { e.flight.position.set(700, 420, 0); });
    for (const w of ships) { const d = Math.hypot(w.flight.position.x, w.flight.position.z); if (w.keeps) assert.notEqual(w.mind.foe, e); else away = Math.max(away, d); }
  }
  assert.ok(away > 520, `one went ${Math.round(away)} out`);
  assert.ok(ships.filter((w) => !w.keeps).every((w) => w.mind.foe === e));
  fly(sim, 1, () => { e.flight.position.set(KEEPS - 50, 420, 0); });
  assert.ok(ships.every((w) => w.mind.foe === e), 'near enough for the one that keeps');
  assert.ok(e.dmg.hull < 1e6 || e.dmg.shield < e.dmg.shieldMax, 'and they hit it');
});

test('one lets go of a foe that is dead, or for the one that keeps by the tower too far out, and goes back round the town', () => {
  const sim = baseSim({ base: lit(3), quiet: true });
  hit(sim, 0.4);
  fly(sim, 3);
  const { ships } = sim.baseFight.ships, keeper = ships.find((w) => w.keeps);
  const [e] = sim.spawnGroup('gunboat', undefined, 1, undefined, undefined, { side: 'hegemony' });
  e.dmg.hull = e.dmg.hullMax = 1e6;
  fly(sim, 2, () => { e.flight.position.set(KEEPS - 100, 420, 0); });
  assert.ok(ships.every((w) => w.mind.foe === e));
  fly(sim, 1, () => { e.flight.position.set(KEEPS + 100, 420, 0); });
  assert.deepEqual([keeper.mind.foe, keeper.mind.doing], [null, 'escort']);
  assert.ok(ships.filter((w) => w !== keeper).every((w) => w.mind.foe === e));
  e.dmg.hull = 0;
  e.alive = false;
  fly(sim, 1);
  for (const w of ships) assert.deepEqual([w.mind.foe, w.mind.doing, Boolean(w.rally)], [null, 'escort', true]);
});

test('their fire is one share of a wingman\'s, and what they destroy pays nothing', () => {
  const sim = baseSim({ base: lit(1), quiet: true });
  hit(sim, 0.4);
  fly(sim, 3);
  const [w] = sim.baseFight.ships.ships, score = sim.score, kills = sim.kills;
  assert.equal(w.gun.damage, WING_GUN.damage * BASE_SHIP_FIRE);
  const [e] = sim.spawnGroup('dart', undefined, 1, undefined, undefined, { side: 'hegemony' });
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'wing', source: w.id, life: 1, radius: 3 });
  fly(sim, 0.2);
  assert.ok(!e.alive);
  assert.deepEqual([sim.score, sim.kills], [score, kills]);
});

test('the school makes the base\'s guns fire 8, 16 and 25% faster by one factor, till it breaks; a skipped attack counts the same', () => {
  const guns = { o1: 'fieldgun', w3: 'pointdef', i4: 'mortar', i7: 'battery', i1: 'generator', i6: 'repairrig' };
  for (const level of [0, 1, 2, 3]) {
    const base = { ...baseWith(guns), lots: { l1: { id: 'gunnery', level: level || 1, ...(!level && { broken: true }) } } };
    const sim = baseSim({ base, quiet: true });
    for (const { ship } of sim.baseFight.guns.guns) assert.equal(ship.ai.haste, ['generator', 'repairrig'].includes(ship.role) ? undefined : SCHOOL[level], ship.role);
    const alone = guardOf({ ...base, lots: {} }), wall = 8 * 0.25;
    assert.ok(Math.abs(guardOf(base) - ((alone - wall) * SCHOOL[level] + wall)) < 1e-9);
    if (level < 3) continue;
    sim.baseFight.broken.push('l1');
    fly(sim, 0.1);
    for (const { ship } of sim.baseFight.guns.guns) if (ship.role === 'fieldgun') assert.equal(ship.ai.haste, 1, 'broken, it gives nothing');
  }
});

test('a gun of a base with a school fires that much oftener', () => {
  const shots = (level) => {
    const sim = baseSim({ base: { ...baseWith({ s2: 'flak' }), lots: level ? { l1: { id: 'gunnery', level } } : {} }, quiet: true });
    sim.player.flight.position.set(-900, 700, -900);
    const [e] = sim.spawnGroup('gunboat', undefined, 1, undefined, undefined, { side: 'hegemony' }), at = sim.baseFight.guns.guns.find((g) => g.at === 's2').ship;
    let n = 0;
    fly(sim, 40, () => {
      e.dmg.hull = e.dmg.hullMax;
      e.flight.position.copy(at.flight.position).add(new Vector3(0, 120, 40));
      for (const ev of sim.drainEvents()) if (ev.id === at.id && /flak|shot/i.test(ev.type)) n++;
    });
    return n;
  };
  const [plain, schooled] = [shots(0), shots(3)];
  assert.ok(plain > 20, `${plain} shots`);
  assert.ok(Math.abs(schooled / plain - 1.25) < 0.06, `${schooled} of ${plain}`);
});

test('and a point defence of it shoots down that many more, no more', () => {
  const downed = (level) => {
    const sim = baseSim({ base: { ...baseWith({ s2: 'pointdef' }), lots: level ? { l1: { id: 'gunnery', level } } : {} }, quiet: true });
    sim.player.flight.position.set(-900, 700, -900);
    const at = sim.baseFight.guns.guns.find((g) => g.at === 's2').ship.flight.position, over = at.clone().add(new Vector3(20, 60, 20));
    let n = 0;
    fly(sim, 60, () => { if (sim.ordnance.activeCount < 4) sim.ordnance.spawn({ kind: 'shell', pos: over.clone(), vel: new Vector3(), life: 30, damage: 0, blast: 1, owner: 'enemy', source: -1, side: 'hegemony', size: 1.5, soft: true }); for (const ev of sim.drainEvents()) if (ev.type === 'intercept') n++; });
    return n;
  };
  const [plain, schooled] = [downed(0), downed(3)];
  assert.ok(plain > 20, `${plain} shot down`);
  assert.ok(Math.abs(schooled / plain - 1.25) < 0.08, `${schooled} of ${plain}`);
});
