import test from 'node:test';
import assert from 'node:assert/strict';
import { FADE, FREE, SEAL_TIME, createStaying, harden, hardness, markBelow, seal, stepStaying } from '../src/sim/staying.js';
import { applyDamage, createDamageable, loseHull } from '../src/sim/damage.js';

const HULL = 1000, KNEE = 0.025, DT = 1 / 60;
const fresh = () => createStaying(HULL, KNEE, [0.6, 0.3]);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);

/** The hull a second a hull loses under `dps` of steady fire, once it has settled. */
function steady(dps) {
  const s = fresh();
  let lost = 0;
  for (let i = 0; i < 20 / DT; i++) {
    const p = harden(s, dps * DT);
    if (i >= 10 / DT) lost += p;
    stepStaying(s, DT);
  }
  return lost / 10;
}

test('damage up to the free part of a hull a second lands in full', () => {
  const s = fresh();
  close(harden(s, FREE * HULL), FREE * HULL);
  assert.equal(hardness(s), 0);
  close(steady(FREE * HULL), FREE * HULL, 1e-6);
});

test('its free part goes unused for a second, or for as long as a hull keeps it: then one hit has all of that', () => {
  const after = (keeps, quiet) => { const s = createStaying(1000, 0.0075, [], FREE, keeps); harden(s, keeps * 1000 * FREE); for (let i = 0; i < quiet * 60; i++) stepStaying(s, 1 / 60); return s.spare; };
  assert.ok(Math.abs(after(1, 4) - 10) < 1e-6);
  assert.ok(Math.abs(after(4, 2) - 20) < 1e-6);
  assert.ok(Math.abs(after(4, 9) - 40) < 1e-6);
});

test('past it a hit counts for less, the more the harder the hull was hit of late', () => {
  const s = fresh(), k = FADE * KNEE * HULL;
  const first = harden(s, FREE * HULL + 200);
  close(first, FREE * HULL + k * Math.log((k + 200) / k));
  const second = harden(s, 200); // no free part left
  close(second, k * Math.log((k + 400) / (k + 200)));
  assert.ok(second < first - FREE * HULL);
  for (let i = 0; i < 30 / DT; i++) stepStaying(s, DT);
  close(harden(s, FREE * HULL + 200), first, 1e-3); // left alone, it is soft again
});

test('more fire always takes more, but never much past the knee and the free part a second', () => {
  const rates = [20, 50, 100, 300, 1000, 1e5].map(steady);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] > rates[i - 1]);
  assert.ok(rates.at(-1) <= (KNEE + FREE) * HULL * 1.02, `${rates.at(-1)} a second`);
});

test('how it is dealt matters little: one big hit a second or many small ones', () => {
  const slugs = fresh();
  let lost = 0;
  for (let i = 0; i < 20 / DT; i++) {
    if (i % 60 === 0) lost += harden(slugs, 200);
    stepStaying(slugs, DT);
  }
  assert.ok(Math.abs(lost / 20 / steady(200) - 1) < 0.2, `${lost / 20} against ${steady(200)}`);
});

test('it reads as hardened under heavy fire, without flickering, and soft again after', () => {
  const s = fresh();
  harden(s, 20);
  assert.equal(s.hard, false);
  harden(s, 200);
  assert.equal(s.hard, true);
  let turns = 0;
  for (let i = 0; i < 5 / DT; i++) {
    const was = s.hard;
    if (i % 30 === 0) harden(s, 60);
    stepStaying(s, DT);
    if (s.hard !== was) turns++;
  }
  assert.equal(turns, 0);
  for (let i = 0; i < 6 / DT; i++) stepStaying(s, DT);
  assert.equal(s.hard, false);
});

test('its next mark is the first below where it stands; standing on one, the one after', () => {
  const s = fresh();
  assert.equal(markBelow(s, 1000), 0.6);
  assert.equal(markBelow(s, 600), 0.3);
  assert.equal(markBelow(s, 301), 0.3);
  assert.equal(markBelow(s, 300), 0);
  assert.equal(markBelow(s, 1), 0);
});

test('a seal refuses everything for its time, and says when it ends', () => {
  const s = fresh();
  seal(s);
  assert.equal(harden(s, 500), 0);
  assert.equal(hardness(s), 0); // what it refused leaves no mark on it
  let ended = 0, steps = 0;
  while (s.seal > 0 && steps < 1e4) { steps++; if (stepStaying(s, DT)) ended++; }
  assert.equal(ended, 1);
  close(steps * DT, SEAL_TIME, DT + 1e-9);
  assert.equal(stepStaying(s, DT), false);
  assert.ok(harden(s, 5) > 0);
});

test('a staying hull hardens before the matchup, and no hit takes it past its next mark', () => {
  const make = () => {
    const d = createDamageable({ hull: HULL });
    d.staying = fresh();
    return d;
  };
  const plain = applyDamage(make(), 200, { shield: 1, hull: 1 }).hullDamage;
  close(applyDamage(make(), 200, { shield: 1, hull: 1.25 }).hullDamage, 1.25 * plain);
  const d = make();
  applyDamage(d, 1e9);
  assert.equal(d.hull, 600);
  assert.equal(d.dead, false);
  loseHull(d, 1e9);
  assert.equal(d.hull, 300);
  loseHull(d, 1e9);
  assert.equal(d.hull, 0);
  assert.equal(d.dead, true);
});

test('a shield takes its share before the hull hardens, and a ship without one is as it was', () => {
  const d = createDamageable({ hull: HULL, shield: 100 });
  d.staying = fresh();
  const r = applyDamage(d, 100 + FREE * HULL);
  close(r.shieldDamage, 100);
  close(r.hullDamage, FREE * HULL);
  const plain = createDamageable({ hull: HULL });
  close(applyDamage(plain, 700).hullDamage, 700);
});
