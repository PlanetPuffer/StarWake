// The end of an attack on your base (src/sim/lastfliers.js): with nothing of its force left, whoever still flies is shot down or flies off before it is won.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { LAST, createLastFliers } from '../src/sim/lastfliers.js';
import { leavingLoses } from '../src/sim/run.js';
import { bothWaves, shotsLeft } from '../src/sim/baseboth.js';
import { baseSim, crossed, usualAt } from './basefightkit.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { controls } from './simkit.js';
import { flyBaseFight } from './basepilots.js';
import { newsSaid } from './messagekit.js';
import { phaseLabel } from '../src/ui/hud.js';

const DT = 1 / 10;
const ship = (x, y, z) => ({ id: 1, role: 'strafer', alive: true, ai: {}, raid: {}, raids: {}, keeps: {}, flight: { position: new Vector3(x, y, z), quaternion: new Quaternion(), velocity: new Vector3() } });
/** The last of `ships`, you at the middle looking along -z; `said` is what was told. */
function lastOf(ships, more = {}) {
  const said = [], sim = { player: { flight: { position: new Vector3(), quaternion: new Quaternion() } } };
  const last = createLastFliers({ sim, emit: (ev) => said.push(ev), leave: (e) => { e.alive = false; }, unhand() {}, ships: (out) => out.push(...ships.filter((e) => e.alive)), ...more });
  return { last, said, sim, run(s) { for (let t = 0; t < s - 1e-9; t += DT) if (last.step(DT)) return true; return false; } };
}

test('with nobody left it is won at once, and nothing is said', () => {
  const { last, said } = lastOf([]);
  assert.equal(last.step(DT), true);
  assert.equal(said.length, 0);
});

test('those left are told of once, fight on, and then turn and fly off', () => {
  const e = ship(0, 100, 300), { last, said, run } = lastOf([e]);
  assert.equal(run(LAST.leaves - 1), false);
  assert.deepEqual(said.map((ev) => ev.type), ['lastFliers']);
  assert.equal(last.up, 1);
  assert.ok(!e.leaves && e.raid, 'it left before its time');
  run(2);
  assert.ok(e.leaves && e.bound.distanceTo(e.flight.position) > LAST.off, 'it has nowhere to go');
  assert.ok(!e.raid && !e.raids && !e.keeps, 'it still has something to do here');
  assert.ok(e.alive, 'it was taken away in plain sight');
  e.flight.position.set(0, 100, LAST.off + 50);
  assert.equal(run(1), true);
  assert.equal(said.length, 1);
});

test('one that cannot get away is gone once you do not look at it', () => {
  const e = ship(0, 0, -300), { sim, run } = lastOf([e]);
  assert.equal(run(LAST.leaves + LAST.gone + 5), false);
  assert.ok(e.alive, 'it went before your eyes');
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
  assert.equal(run(1), true);
});

test('one far off as their time is up is not taken away while you look at it, unless it is but a speck', () => {
  for (const [far, looked] of [[LAST.off + 100, false], [LAST.speck + 50, true]]) {
    assert.equal(lastOf([ship(0, 0, -far)]).run(LAST.leaves + LAST.gone + 5), looked, `looked at, ${far} off`);
    assert.equal(lastOf([ship(0, 0, far)]).run(LAST.leaves + 1), true, `behind you, ${far} off`);
  }
});

test('those still on their way to you are waited for', () => {
  let waiting = 1;
  const { last } = lastOf([], { waiting: () => waiting });
  assert.equal(last.step(DT), false);
  waiting = 0;
  assert.equal(last.step(DT), true);
});

test('a fight left for the other place keeps the clock', () => {
  const o = { kind: 'both', by: 'bloom', base: usualAt(8), sector: 8 }, sim = baseSim(o), up = crossed(sim, o, (both) => { both.last = { t: 31, told: true }; });
  assert.deepEqual(up.baseFight.handBack().last, { t: 31, told: true });
  assert.deepEqual(crossed(up, o).baseFight.handBack().last, { t: 31, told: true });
  for (const above of [false, true]) { // (and what has run since you came)
    const at = crossed(baseSim({ ...BOTH, above: !above }), BOTH, (both) => { spent(both); Object.assign(both, { raiders: [{ role: 'strafer', above: true, escort: false, hull: 1, shield: 1 }], last: { t: 5, told: true } }); });
    runs(at, 10);
    assert.ok(Math.abs(at.baseFight.handBack().last.t - 15) < 0.1, `${above ? 'above' : 'below'}: ${at.baseFight.handBack().last.t}`);
  }
});

/** Nothing of the force of `both` is left. */
const spent = (both) => { const list = bothWaves(both.sector, both.size); Object.assign(both.waves, { wave: list.length - 1, lot: list.at(-1).length }); both.sent = 99; both.drops = []; if (both.pods) Object.assign(both.pods, { dark: both.pods.fromDark, ship: { ...both.pods.ship, at: 'gone' } }); else both.cruiser.gone += shotsLeft(both); };
/** `sim` a further `s` s, or until `done()`. */
function runs(sim, s, done = () => false) {
  let t = 0;
  for (; t < s && !done(); t += 1 / 30) { sim.step(1 / 30, controls(sim, {})); sim.drainEvents(); }
  return t;
}
const BOTH = { kind: 'both', by: 'hegemony', base: usualAt(8), sector: 8 };
const inRaid = (sim) => sim.baseFight.fliers.filter((e) => e.alive && e.raid && !e.raid.far);

test('a raid left below with nothing else of the force comes up after you, and is waited for', () => {
  const sim = baseSim(BOTH);
  runs(sim, 30, () => inRaid(sim).length > 0);
  const n = inRaid(sim).length, up = crossed(sim, BOTH, spent);
  assert.ok(n > 0);
  runs(up, 1);
  assert.equal(up.baseFight.over, null);
  assert.equal(up.baseFight.flying, n);
  runs(up, 7);
  assert.equal(theirs(up).length, n, 'they did not come after you');
});

test('a raid left below while the force fights on stays there', () => {
  const sim = baseSim(BOTH);
  runs(sim, 30, () => inRaid(sim).length > 0);
  const up = crossed(sim, BOTH), before = up.baseFight.handBack();
  assert.ok(before.raid.length > 0 && before.raiders.length === 0 && before.owed);
});

test('a raid you left below and came back to is one of the last, if it has not come again before the force is gone', () => {
  const sim = baseSim(BOTH);
  runs(sim, 30, () => inRaid(sim).length > 0);
  const n = inRaid(sim).length, up = crossed(sim, BOTH), down = crossed(up, BOTH), owed = (at) => at.baseFight.handBack().raid.length;
  assert.deepEqual([n > 0, owed(up), owed(down)], [true, n, n], 'it is lost on the way');
  const last = crossed(up, BOTH, spent);
  runs(last, 1);
  assert.equal(last.baseFight.over, null);
  assert.equal(last.baseFight.flying, n);
  runs(last, 7);
  assert.equal(theirs(last).length, n, 'they did not come after you');
  runs(down, 60, () => inRaid(down).length > 0);
  assert.equal(owed(down), inRaid(down).length, 'come again, it is counted twice');
});

test('with only their destroyer left, over the planet, you below are told to climb after it, not to clear an empty sky', () => {
  const o = { ...BOTH, destroyers: true, above: true }, sim = baseSim(o);
  runs(sim, 200, () => theirs(sim).some((e) => isDestroyer(e.role)));
  const below = (raiders) => crossed(sim, o, (both) => { spent(both); Object.assign(both, { raiders, raid: [] }); });
  const told = (at, s) => { const said = []; for (let t = 0; t < s; t += 1 / 30) { at.step(1 / 30, controls(at, {})); said.push(...at.drainEvents().filter((ev) => ev.type === 'lastFliers')); } return said.map((ev) => newsSaid(ev)); };
  const CLIMB = 'THEIR LAST SHIP IS OVER THE PLANET. CLIMB AFTER IT, OR IT LEAVES.', CLEAR = "NOTHING LEFT ON THE GROUND. CLEAR THE SKY AND IT'S OVER.";
  const alone = below([]);
  assert.deepEqual(told(alone, 3), [CLIMB]);
  assert.equal(phaseLabel(alone), 'DEFEND CAIRN · 1 OVER THE PLANET');
  const mixed = below([{ role: 'strafer', above: true, escort: false, hull: 1, shield: 1 }]);
  assert.deepEqual(told(mixed, 7), [CLEAR]);
  assert.equal(phaseLabel(mixed), 'DEFEND CAIRN · 2 STILL FLYING');
  for (const e of theirs(mixed)) e.alive = false;
  assert.deepEqual(told(mixed, 1), [CLIMB]);
  assert.equal(phaseLabel(mixed), 'DEFEND CAIRN · 1 OVER THE PLANET');
});

test('a dropship with its deck shot off turns to fight, and comes after you wherever you go, as it is', () => {
  const sim = baseSim({ ...BOTH, above: true }), crosses = (at) => theirs(at).find((e) => e.role === 'dropship');
  runs(sim, 60, () => crosses(sim));
  const ship = crosses(sim);
  ship.lander.off.add('deck').add('gun0');
  sim.baseFight.spill(ship);
  ship.dmg.shield = 0;
  ship.dmg.hull = ship.dmg.hullMax * 0.6;
  const hull = ship.dmg.hull;
  let at = sim;
  for (const place of ['below', 'above', 'below']) {
    at = crossed(at, BOTH, (both) => { spent(both); both.raiders = both.raiders.filter(({ role }) => role === 'dropship'); both.last.t = 0; });
    runs(at, 1);
    assert.equal(at.baseFight.over, null, `${place}: won with it flying`);
    assert.equal(at.baseFight.flying, 1, place);
    runs(at, 7, () => crosses(at));
    const e = crosses(at);
    assert.ok(e, `${place}: it did not come`);
    assert.ok(Math.abs(e.dmg.hull - hull) < 1e-6 && e.dmg.shieldMax === 0 && !e.lander.shielded, `${place}: hull ${e.dmg.hull} of ${hull}`);
    assert.deepEqual([...e.lander.off].slice(0, 2), ['deck', 'gun0'], place); // (and what else they shoot off it)
    const p = e.flight.position, from = p.clone();
    runs(at, 20, () => { e.dmg.hull = hull; return false; }); // (your base's ships and guns are at it)
    assert.ok(e.alive && p.distanceTo(from) > 50 && p.distanceTo(at.player.flight.position) < 700, `${place}: it is ${p.distanceTo(at.player.flight.position).toFixed(0)} off`);
  }
  runs(at, LAST.leaves + LAST.gone + 5, () => at.baseFight.over);
  assert.equal(at.baseFight.over, 'won');
});

test('their destroyer left above is one of the last below, and gone with their time', () => {
  const o = { ...BOTH, destroyers: true, above: true }, sim = baseSim(o);
  runs(sim, 200, () => theirs(sim).some((e) => isDestroyer(e.role)));
  const down = crossed(sim, o, (both) => { spent(both); both.raiders = []; });
  runs(down, 5);
  assert.equal(down.baseFight.over, null);
  assert.equal(down.baseFight.flying, 1);
  assert.equal(down.baseFight.handBack().destroyer.at, 'here');
  const again = crossed(down, o, (both) => { both.last.t = LAST.leaves - 1; });
  runs(again, 0.1);
  assert.equal(again.baseFight.flying, 1, 'it is not there as you come back up');
  runs(down, LAST.leaves);
  assert.equal(down.baseFight.over, 'won');
  assert.equal(down.baseFight.handBack().destroyer.at, 'gone');
});

test('their destroyer over the planet with no room for it as you come up is waited for, and there as soon as there is some', () => {
  const o = { ...BOTH, destroyers: true, above: true }, sim = baseSim(o), big = (at) => theirs(at).find((e) => isDestroyer(e.role));
  runs(sim, 200, () => big(sim));
  const up = crossed(crossed(sim, o, (both) => { spent(both); both.raiders = []; both.destroyer.hull = 0.5; }), o, (both) => { both.raid = []; });
  let full = [], more;
  do full.push(...(more = up.spawnGroup('strafer', new Vector3(0, 900, 2000), 1))); while (more.length > 0);
  runs(up, 2);
  assert.ok(full.length > 0 && !big(up), 'there was room for it');
  assert.deepEqual([up.baseFight.over, up.baseFight.flying], [null, 1]);
  for (const e of full) e.alive = false;
  runs(up, 0.6);
  assert.ok(big(up), 'it does not come');
  assert.ok(Math.abs(big(up).dmg.hull / big(up).dmg.hullMax - 0.5) < 0.05);
  assert.equal(up.baseFight.flying, 1, 'it is counted twice');
});

test('their destroyer taken away as it has drones out takes them with it', () => {
  const o = { ...BOTH, by: 'compact', side: 'hegemony', destroyers: true, above: true }, sim = baseSim(o), big = (at) => theirs(at).find((e) => isDestroyer(e.role));
  runs(sim, 200, () => big(sim));
  const up = crossed(crossed(sim, o, (both) => { spent(both); both.raiders = []; }), o, (both) => { both.last = { t: LAST.leaves - 30, told: true }; }), { position } = up.player.flight;
  runs(up, 0.1);
  const ship = big(up), out = () => ship.attacks.racks.list.flatMap((rack) => rack.out), beside = new Vector3(90, 0, 0);
  runs(up, 29, () => { position.copy(ship.flight.position).add(beside); return out().length > 0; });
  const drones = out();
  assert.ok(drones.length > 0 && drones.every((e) => e.alive), 'none came out');
  runs(up, 40, () => { position.copy(ship.flight.position).addScaledVector(beside, 30); return !ship.alive; });
  assert.ok(!ship.alive);
  assert.equal(drones.filter((e) => e.alive).length, 0);
});

for (const [role, by] of [['minelayer', 'hegemony'], ['tether', 'hegemony'], ['aegis', 'compact'], ['leech', 'bloom'], ['striker', 'bloom']]) {
  test(`watched, one (${role}) turns away over the planet and is gone past the sector's edge, holding nobody`, () => {
    const o = { ...BOTH, by, side: by === 'compact' ? 'hegemony' : 'compact' };
    const sim = crossed(baseSim(o), o, (both) => {
      spent(both);
      Object.assign(both, { raid: [], raiders: [{ role, above: true, escort: false, hull: 1, shield: 1 }], last: { t: LAST.leaves - 16, told: true } });
    });
    const { position, quaternion } = sim.player.flight, home = position.clone(), to = new Vector3();
    let e = null;
    const step = (done) => runs(sim, 60, () => {
      e ??= theirs(sim).find((o) => o.role === role) ?? null;
      position.copy(home);
      if (e) { e.dmg.hull = e.dmg.hullMax; quaternion.setFromUnitVectors(new Vector3(0, 0, -1), to.copy(e.flight.position).sub(home).normalize()); }
      return done();
    });
    step(() => e?.leaves);
    assert.ok(e.leaves);
    const took = step(() => !e.alive);
    assert.ok(took < 47, `it still flies ${e.flight.position.distanceTo(home).toFixed(0)} from you`);
    assert.ok(e.latch === null && !e.ai.held, 'it has hold of somebody');
  });
}

test('whoever the Crescent bore comes after you as you go down, its ship gone too', () => {
  const sim = baseSim({ ...BOTH, by: 'bloom', above: true }), f = sim.baseFight;
  runs(sim, 60, () => f.cruiser?.alive);
  const bore = sim.spawnEnemy('striker', f.cruiser.flight.position.clone(), new Quaternion(), { side: 'bloom' }), n = f.handBack().raiders.length;
  f.cruiser.pack.born.push({ ship: bore, z: null });
  assert.equal(f.handBack().raiders.length, n + 1);
  f.cruiser.alive = false;
  assert.equal(f.handBack().raiders.length, n + 1);
});

test('with none of the force left the base is held, whatever its tower has', () => {
  for (const above of [false, true]) for (const told of [false, true]) {
    const { baseFight: f } = crossed(baseSim({ ...BOTH, above: !above }), BOTH, (both) => Object.assign(both, { tower: 0.3, last: { t: 3, told } })), at = `${above ? 'above' : 'below'} ${told}`;
    assert.equal(Boolean(f.inSpace), above, at);
    assert.deepEqual([f.settle().fell, f.lostIfLeft, leavingLoses({ fight: BOTH }, { baseFight: f })], [!told, !told, !told], at);
  }
});

const theirs = (sim) => sim.enemies.filter((e) => e.alive && !e.friendly && e.class !== 'structure');
for (const [comes, kind, way] of [['bloom', 'ground', 'ground'], [null, 'ground', 'ground'], ['bloom', 'both', 'once'], [null, 'both', 'once'], ['bloom', 'space', 'ground']]) {
  test(`${comes ?? 'a navy'}, ${kind}: at the gate nobody of theirs is left, and nobody new came for it`, () => {
    let left = null, known = null, from = null, late = [], won = null, place = null;
    const r = flyBaseFight({
      base: usualAt(8), hands: 'average', sector: 8, seed: 1, size: 'assault', kind, way, comes,
      watch(sim, out) {
        const f = sim.baseFight;
        if (f.over === 'won') {
          left ??= theirs(sim).map((e) => e.role);
          won ??= out.seconds;
        } else if (f.flying > 0) {
          from ??= out.seconds;
          // (those you left in the other place come after you)
          if (known && place === sim) late.push(...theirs(sim).filter((e) => !known.has(e.id) && !e.fromBelow).map((e) => e.role));
          known = new Set(theirs(sim).map((e) => e.id));
          place = sim;
        }
      },
    });
    assert.ok(r.won && from !== null, 'it never came to the last of them');
    assert.deepEqual(left, []);
    assert.deepEqual(late, []);
    assert.ok(won - from < LAST.leaves + LAST.gone + 15, `${(won - from).toFixed(0)} s for the last of them`);
    console.log(`# ${comes ?? 'navy'} ${kind}: won at ${won.toFixed(0)} s, ${(won - from).toFixed(0)} s of it for the last`);
  });
}
