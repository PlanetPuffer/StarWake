// The end of an attack on your base (src/sim/lastfliers.js): with nothing of its force left, whoever still flies is shot down or flies off before it is won.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { LAST, createLastFliers } from '../src/sim/lastfliers.js';
import { settleBoth } from '../src/sim/baseboth.js';
import { baseSim, crossed, usualAt } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';

const DT = 1 / 10;
const ship = (x, y, z) => ({ id: 1, role: 'strafer', alive: true, ai: {}, raid: {}, raids: {}, keeps: {}, flight: { position: new Vector3(x, y, z), quaternion: new Quaternion(), velocity: new Vector3() } });
/** The last of `ships`, you at the middle looking along -z; `said` is what was told. */
function lastOf(ships, more = {}) {
  const said = [], sim = { player: { flight: { position: new Vector3(), quaternion: new Quaternion() } } };
  const last = createLastFliers({ sim, emit: (ev) => said.push(ev), leave: (e) => { e.alive = false; }, ships: () => ships.filter((e) => e.alive), ...more });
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
});

test('with none of the force left the base is held, whatever its tower has', () => {
  const both = baseSim({ kind: 'both', by: 'hegemony', base: usualAt(8), sector: 8 }).baseFight.handBack();
  both.tower = 0.3;
  assert.equal(settleBoth(both, null).fell, true);
  both.last = { t: 3, told: true };
  assert.equal(settleBoth(both, null).fell, false);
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
          if (known && place === sim) late.push(...theirs(sim).filter((e) => !known.has(e.id)).map((e) => e.role));
          known = new Set(theirs(sim).map((e) => e.id));
          place = sim;
        }
      },
    });
    if (!r.won) return void assert.equal(left, null);
    assert.deepEqual(left, []);
    if (kind !== 'both') assert.deepEqual(late, []); // (fought in both, those you left behind come after you)
    if (from !== null) assert.ok(won - from < LAST.leaves + LAST.gone + 15, `${(won - from).toFixed(0)} s for the last of them`);
    console.log(`# ${comes ?? 'navy'} ${kind}: won at ${won.toFixed(0)} s, ${from === null ? 'none left over' : `${(won - from).toFixed(0)} s of it for the last`}`);
  });
}
