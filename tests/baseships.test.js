// The Gunnery school and the Beacon in a fight over your base, and the base's own ships (src/sim/baseships.js): when they
// come, that none of them is of your wing, whom they go for, and that what they destroy pays nothing; and those bought, on
// the strip and off it (src/gen/baseberths.js), never more than eight up, mended, lost, and sent up again by the Medical bay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BASE_SHIP_PAINT } from '../src/gen/palettes.js';
import { messageFor } from '../src/ui/messages.js';
import { inOneGo } from '../src/core/steps.js';
import { ON_PADS, berthOf, onWay, wayIn, wayOut } from '../src/gen/baseberths.js';
import { BASE_PLAN, LEVEL, LOTS, STRIP, bare } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { buildSolids } from '../src/sim/basesolids.js';
import { BEACON_SHIPS, MEDICAL, SCHOOL, newBase } from '../src/sim/base.js';
import { guardOf } from '../src/sim/baseattack.js';
import { BASE_SHIP_FIRE, KEEPS, PRESS_SHY, SHIP_ON_FORCE, UP_MOST } from '../src/sim/baseships.js';
import { pickQuarry } from '../src/sim/ai.js';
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
  fly(sim, 4, () => { e.flight.position.set(KEEPS - 50, 420, 0); });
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

test('on a dropship they do their own small part, no more while you shoot at it too: what you have hit is yours and the guns\'', () => {
  const lost = (hitFirst) => {
    const sim = baseSim({ base: lit(1), quiet: true });
    hit(sim, 0.4);
    fly(sim, 3);
    const [w] = sim.baseFight.ships.ships, [e] = sim.spawnGroup('gunboat', undefined, 1, undefined, undefined, { side: 'hegemony' });
    e.ofLanding = true;
    if (hitFirst) e.spottedAt = sim.time;
    const all = () => e.dmg.hull + e.dmg.shield, was = all();
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 100, owner: 'wing', source: w.id, life: 1, radius: 3 });
    for (const o of sim.baseFight.ships.ships) o.gun = { ...o.gun, damage: 0 };
    fly(sim, 0.1);
    return was - all();
  };
  assert.ok(Math.abs(lost(false) - 100 * SHIP_ON_FORCE) < 1e-6, `${lost(false)}`);
  assert.ok(Math.abs(lost(true) - 100 * SHIP_ON_FORCE) < 1e-6, `${lost(true)}`);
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

// ---------- those bought ----------

const KINDS = ['interceptor', 'gunship', 'wayfarer', 'mattock', 'nightjar', 'shepherd'];
const owned = (n, more = {}) => ({ ...baseWith({}), lots: { l5: { id: 'hangar', level: 3 }, ...more }, ships: Array.from({ length: n }, (_, i) => ({ ship: KINDS[i % KINDS.length], level: 1 + (i % 3), look: i })) });
const upNow = (sim) => sim.wing.filter((w) => w.ofBase && w.alive);
const free = (sim) => upNow(sim).filter((w) => !w.taxi);
/** On till `n` of them fly by themselves; a minute and a half is the most it may take. */
const till = (sim, n) => { for (let t = 0; free(sim).length < n; t++) { assert.ok(t < 90, `${free(sim).length} of ${n} up`); fly(sim, 1); } };
const kill = (w) => { w.dmg.hull = 0; w.alive = false; };

test('the ships bought roll off the strip one after another till eight are up; the rest stand at their berths, and nothing can hit those', () => {
  const sim = baseSim({ base: owned(16), quiet: true }), { stands } = sim.baseFight.ships;
  let most = 0, near = Infinity;
  const rolled = new Set();
  fly(sim, 45, () => {
    const up = upNow(sim);
    most = Math.max(most, up.length);
    assert.equal(stands.filter(Boolean).length, 16 - up.length, 'one that is up leaves its place');
    for (const w of up) {
      if (w.taxi && Math.abs(w.flight.position.z - STRIP.z) < 1 && w.flight.position.y < LEVEL - 5) rolled.add(w.id);
      for (const o of up) if (o !== w && (o.taxi || w.taxi)) near = Math.min(near, o.flight.position.distanceTo(w.flight.position));
    }
  });
  assert.equal(most, UP_MOST);
  assert.equal(free(sim).length, UP_MOST, 'all eight in the air inside 45 s');
  assert.equal(rolled.size, UP_MOST, 'each of them down the strip');
  assert.ok(near > 9, `two of them ${near.toFixed(1)} apart on their way`);
  assert.deepEqual(stands, Array.from({ length: 16 }, (_, i) => i >= UP_MOST));
  assert.equal(sim.wing.length, UP_MOST, 'those that wait are no ships of the fight');
});

test('as they fall the next go up, till all sixteen have had their turn, and those lost are broken', () => {
  const sim = baseSim({ base: owned(16), quiet: true }), seen = new Set(), fight = sim.baseFight;
  for (let n = 0; n < 16; n++) {
    let waited = 0;
    while (free(sim).length === 0 && waited++ < 60) fly(sim, 1);
    for (const w of upNow(sim)) seen.add(w.beat);
    assert.ok(upNow(sim).length <= UP_MOST);
    kill(free(sim)[0]);
    fly(sim, 0.1);
  }
  assert.equal(seen.size, 16);
  assert.deepEqual([...fight.broken].sort(), Array.from({ length: 16 }, (_, i) => `ship${i}`).sort());
  assert.ok(!fight.ships.stands.some(Boolean));
  const { base, broken } = fight.settle();
  assert.equal(broken, 16);
  assert.ok(base.ships.every((s) => s.broken === true));
});

test('one badly hurt comes home to the strip, is mended at its berth, and goes up again whole', () => {
  const sim = baseSim({ base: owned(1), quiet: true });
  till(sim, 1);
  const [w] = upNow(sim);
  w.dmg.hull = 0.3 * w.dmg.hullMax;
  let down = false, still = 0, welds = 0;
  fly(sim, 60, () => {
    for (const e of sim.drainEvents()) if (e.type === 'weld' && e.pos.distanceTo(new Vector3(...berthOf(0, {}).at)) < 6) welds++;
    if (w.alive && w.taxi && w.flight.position.y < LEVEL - 5) down = true; if (sim.baseFight.ships.stands[0]) still++; });
  assert.ok(down && !w.alive, 'down on the strip and gone in');
  assert.ok(still > 5 * 60, `it stood there ${(still / 60).toFixed(1)} s`);
  assert.ok(welds >= 10, `and is seen to be mended: ${welds} sprays of sparks`);
  fly(sim, 20);
  assert.equal(upNow(sim).length, 1);
  assert.equal(upNow(sim)[0].dmg.hull, upNow(sim)[0].dmg.hullMax);
  assert.deepEqual(sim.baseFight.broken, []);
});

test('a dropship that has come for the tower minds one of those bought less than it is near, and one the Beacon brings as any ship', () => {
  const sim = baseSim({ base: owned(1), quiet: true }), { tower } = sim.baseFight.stands, one = { role: 'dropship', side: 'hegemony', alive: true, ai: {}, presses: tower, flight: { position: new Vector3(0, tower.flight.position.y, 230) } };
  till(sim, 1);
  sim.player.flight.position.set(0, 3000, 0);
  const [w] = upNow(sim), away = (d) => w.flight.position.copy(one.flight.position).add(new Vector3(0, 0, d));
  assert.equal(w.pressShy, PRESS_SHY);
  away(95); // the tower's foot is 100 off
  assert.equal(pickQuarry(one, sim), tower);
  away(100 / PRESS_SHY - 5);
  assert.equal(pickQuarry(one, sim), w);
  sim.baseFight.ships.call(1);
  const brought = upNow(sim).find((o) => o !== w);
  away(500);
  brought.arrival = 0;
  brought.flight.position.copy(one.flight.position).add(new Vector3(0, 0, 95));
  assert.equal(pickQuarry(one, sim), brought);
});

test('one takes off between two that land: with many hurt at once the strip is shared', () => {
  const sim = baseSim({ base: owned(16), quiet: true });
  till(sim, UP_MOST);
  const first = new Set(upNow(sim));
  for (const w of first) w.dmg.hull = 0.3 * w.dmg.hullMax;
  let landed = 0, went = 0, most = 0, since = 0, last = 0, t = 0, near = Infinity;
  const seen = new Set();
  fly(sim, 300, () => {
    t += 1 / 60;
    for (const w of first) if (w.taxi) for (const o of upNow(sim)) if (o !== w && o.taxi) near = Math.min(near, o.flight.position.distanceTo(w.flight.position));
    for (const w of upNow(sim)) if (!first.has(w) && !seen.has(w)) { seen.add(w); went++; since = 0; }
    const down = [...first].filter((w) => !w.alive).length;
    if (down > landed) { since += down - landed; landed = down; last = t; }
    most = Math.max(most, since);
  });
  assert.equal(landed, 8, `all eight came down: ${landed}`);
  assert.ok(went >= 8 && most <= 2, `${went} went up, never more than ${most} down before the next`);
  assert.ok(last < 210, `the last was in after ${Math.round(last)} s: an empty strip is not kept for one still over the town`);
  assert.ok(near > 9, `two of them ${near.toFixed(1)} apart on their way`);
});

test('the base held, nothing of it breaks any more: none of its ships is lost, whatever still flies there', () => {
  const sim = baseSim({ base: owned(4), sector: 5 }), fight = sim.baseFight;
  till(sim, 4);
  for (let n = 0; n < 400 && fight.over === null; n++) {
    for (const { ship } of [...fight.landings, ...fight.vehicles]) ship.alive = false;
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    fly(sim, 1);
  }
  assert.equal(fight.over, 'won');
  const [w] = upNow(sim), had = w.dmg.hull, was = fight.broken.length;
  sim.projectiles.spawn({ pos: w.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'enemy', side: 'hegemony', source: 9999, life: 1, radius: 3 });
  fly(sim, 0.2);
  assert.ok(w.alive && w.dmg.hull === had, `${w.dmg.hull} of ${had}`);
  assert.equal(fight.broken.length, was);
});

test('with the Hangar broken in the fight those in it stand before it, where the picture has them, and set out from there', () => {
  const base = { ...owned(16), lots: { l5: { id: 'hangar', level: 3 } } }, sim = baseSim({ base, quiet: true }), fight = sim.baseFight;
  fly(sim, 1);
  fight.broken.push('l5');
  fly(sim, 40);
  for (const w of free(sim)) kill(w);
  let seen = 0;
  fly(sim, 60, () => { for (const w of upNow(sim)) if (w.beat >= ON_PADS && w.taxi && w.taxi.t < 0.05) { seen++; assert.ok(w.flight.position.distanceTo(new Vector3(...berthOf(w.beat, { l5: { id: 'hangar', level: 3, broken: true } }).at)) < 3, `ship ${w.beat}`); } });
  assert.ok(seen > 0);
});

test('the Hangar broken while one taxies back to it, that one goes to its new place before it, by an unbroken way, however far it had come', () => {
  for (const left of [9, 4, 1, 0.3]) {
    const base = { ...owned(9), lots: { l5: { id: 'hangar', level: 3 } } };
    const sim = baseSim({ base, quiet: true }), fight = sim.baseFight, to = new Vector3(...berthOf(8, { l5: { id: 'hangar', level: 3, broken: true } }).at), last = new Vector3();
    till(sim, 8);
    for (const w of free(sim)) kill(w);
    till(sim, 1); // the ninth, whose berth is in the Hangar
    const [w] = upNow(sim);
    w.dmg.hull = 0.3 * w.dmg.hullMax;
    for (let n = 0; n < 9000 && !(w.taxi && w.taxi.way.keys.at(-1).t - w.taxi.t < left); n++) fly(sim, 1 / 60);
    assert.ok(w.alive && w.taxi, 'on its way in');
    assert.equal(w.beat, 8);
    fight.broken.push('l5');
    last.copy(w.flight.position);
    let far = 0;
    fly(sim, 25, () => { if (w.alive) { far = Math.max(far, w.flight.position.distanceTo(last)); last.copy(w.flight.position); } });
    assert.ok(!w.alive && last.distanceTo(to) < 0.5, `${left} s from its place: it stopped ${last.distanceTo(to).toFixed(1)} from where it stands`);
    assert.ok(far < 1, `${left} s from its place: ${far.toFixed(2)} in one step`);
  }
});

test('the Medical bay sends one shot down up again, once a fight, after 60, 45 or 30 s; broken, it sends none', () => {
  for (const level of [1, 2, 3]) {
    const sim = baseSim({ base: owned(1, { l1: { id: 'medical', level } }), quiet: true });
    fly(sim, 12);
    kill(free(sim)[0]);
    fly(sim, MEDICAL[level] - 1);
    assert.deepEqual([upNow(sim).length, sim.baseFight.ships.stands[0], sim.baseFight.settle().broken], [0, false, 0], 'on its way, and not broken');
    fly(sim, 14);
    kill(free(sim)[0]);
    fly(sim, 0.1);
    assert.deepEqual(sim.baseFight.broken, ['ship0'], 'once');
  }
  const sim = baseSim({ base: owned(1, { l1: { id: 'medical', level: 3 } }), quiet: true });
  fly(sim, 12);
  kill(free(sim)[0]);
  fly(sim, 5);
  sim.baseFight.broken.push('l1');
  fly(sim, 0.1);
  assert.deepEqual(sim.baseFight.broken, ['l1', 'ship0']);
});

test('a ship broken before stays where it stands; a higher level is tougher and hits harder; each kind has its own hull', () => {
  const base = owned(4);
  base.ships = [{ ship: 'wayfarer', level: 1, broken: true }, { ship: 'wayfarer', level: 1 }, { ship: 'wayfarer', level: 3 }, { ship: 'gunship', level: 1 }].map((s, look) => ({ ...s, look }));
  const sim = baseSim({ base, quiet: true });
  fly(sim, 25);
  const [plain, best, heavy] = upNow(sim).sort((a, b) => a.beat - b.beat);
  assert.equal(upNow(sim).length, 3);
  assert.equal(sim.baseFight.ships.stands[0], true);
  assert.ok(Math.abs(best.dmg.hullMax / plain.dmg.hullMax - 1.5) < 1e-9 && Math.abs(best.gun.damage / plain.gun.damage - 1.3) < 1e-9);
  assert.ok(heavy.dmg.hullMax > plain.dmg.hullMax);
});

test('every way from a berth to the air and back is clear of all that can stand there, wherever the Hangar is', () => {
  const terrain = createTerrain(BASE_PLAN), kinds = Object.values(BASE_STATES.full.lots), hangar = kinds.find((t) => t.id === 'hangar'), p = new Vector3(), v = new Vector3();
  for (const on of [0, 3, 5, 6, 8]) {
    const others = kinds.filter((t) => t !== hangar), lots = Object.fromEntries(LOTS.map((l, k) => [l.id, k === on ? hangar : others.shift()])), state = { ...BASE_STATES.full, lots };
    const solid = inOneGo(buildSolids(terrain, Object.entries(piecesOf(state)).map(([name, part]) => Float32Array.from(drawPiece(name, part, bare).s.pos))));
    for (let i = on ? ON_PADS : 0; i < 16; i++) for (const { keys } of [wayOut(i, lots), wayIn(i, lots)]) {
      const [x, y, z] = berthOf(i, lots).at;
      let met = 0;
      for (let t = 0; t < keys.at(-1).t; t += 0.05) {
        onWay(keys, t, p, v);
        const strip = Math.abs(p.z - STRIP.z) < 9 && p.y < LEVEL - 4;
        const home = Math.hypot(p.x - x, p.z - z) < (i < ON_PADS ? 6 : p.y < y + 4 ? 19 : 12); // by its own berth, low over its deck
        if (!strip && !home && !solid.clear(p.x, p.y, p.z)) met++;
        assert.ok(v.length() < 112, `${v.length()} a second`);
      }
      assert.ok(met <= 1, `ship ${i}, the Hangar on ${LOTS[on].id}: ${met} places too near something`); // (the cells are 2.5 wide)
    }
  }
});

test('they go up in the line’s order; of twenty owned the sixteen on duty may fly, and four never', () => {
  const base = owned(20), sim = baseSim({ base: { ...base, ships: base.ships.toSpliced(0, 0, base.ships[19]).slice(0, 20) }, quiet: true }), order = [], { stands } = sim.baseFight.ships;
  assert.deepEqual(stands, Array.from({ length: 20 }, (_, i) => i < 16), 'who is in reserve is not to be seen');
  fly(sim, 300, () => { for (const w of upNow(sim)) { if (!order.includes(w)) order.push(w); if (!w.taxi) kill(w); } });
  assert.deepEqual(order.map((w) => w.look), [19, ...Array.from({ length: 15 }, (_, i) => i)].map((n) => 7001 + 13 * n), 'each as itself, wherever it stands in the line');
  assert.deepEqual(sim.baseFight.broken, Array.from({ length: 16 }, (_, i) => `ship${i}`));
});
