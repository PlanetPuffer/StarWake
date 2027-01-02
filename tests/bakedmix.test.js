// The baked sounds as they are heard, in plain maths, no browser: every warning clear of the sample fight (docs/mockups/soundweight/items.js),
// what each keeps on a small speaker, how low and how bright each is, and how far your guns are from each other. The limiter and the buses' rooms
// are left out: docs/mockups/soundweight/render.mjs measures the real mix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT } from '../docs/mockups/soundweight/items.js';
import { differ, frames, measure, over, thirds } from '../docs/mockups/soundweight/measure.js';
import { blank, filter, loudest, RATE } from '../src/audio/baked/dsp.js';
import { bake } from '../src/audio/baked/bake.js';
import { ratchet } from '../src/audio/baked/rates.js';
import { RECIPES } from '../src/audio/baked/recipes.js';
import { BUSES, LOUD_SPARE } from '../src/audio/mix.js';
import { bakedLevel } from '../src/audio/sheet.js';
import { GREAT } from '../src/sim/roguecruiserguns.js';
import { DEATHS, baked, beside, clearOf, DRAWS, fight, overDraws, plain, played, reaches, THICK, WARNINGS } from './warnfight.js';

const { max, min } = Math;
const WARNED = [['a missile', 7.95, 9.3], ['a missile, urgent', 9.3, 10.1], ["a boss's tell", 11.4, 12.8], ["a great gun's charge", 13.4, 15.4]];

const clears = (by, least) => assert.ok(reaches(by, least), `${by.mean.toFixed(1)} dB, at worst ${by.worst.toFixed(1)}, asked ${least}`);
const CLEAR = 22; // dB: 20 in the real mix, which render.mjs found 0.8 to 1.8 dB under this for the two nearest
const fights = new Map(DRAWS.map((draw) => [draw, fight(FIGHT, 15.5, draw)]));
for (const [name, from, until] of WARNED) test(`${name}: at least 20 dB clear of the sample fight, where it is clearest`, () => {
  clears(overDraws((draw) => over(...fights.get(draw), from, until).by), CLEAR);
});

/**
 * How far each warning stands over them, dB: [in the dogfight, in the battle]. An enemy's lock is a thin sound, kept as quiet as it was, and lasts, so that
 * the fight is neither to go quiet nor to sound hollow for it: where it begins, at its lowest, 20 in the battle would ask for one or the other.
 */
const OVER_HITS = {
  'a missile': [CLEAR, 20], 'a missile, urgent': [CLEAR, 20], 'your shield down': [CLEAR, 20], 'your hull low': [CLEAR, 20],
  "an enemy's lock begun": [20, 14], "an enemy's lock a third on": [20, 20], "an enemy's lock half on": [20, 20], "an enemy's lock all but on": [20, 20],
};
test('the fight of these measures holds no more at once than the game does', () => {
  const burst = (n, near) => loudest([fight(Array.from({ length: n }, () => [0, 'hullLight', { near }]), 1, 5)[1][0]]), { cap } = BUSES.hits;
  assert.equal(burst(30, 0.5), burst(cap, 0.5));
  assert.equal(burst(30, 1), burst(cap + LOUD_SPARE, 1));
  assert.notEqual(burst(cap, 0.5), burst(cap - 1, 0.5));
});
for (const [name, least] of Object.entries(OVER_HITS)) for (const [i, where] of Object.keys(THICK).entries()) test(`${name}: clear of the hits and blasts of ${where}`, () => clears(clearOf(WARNINGS[name], where), least[i]));

/** How far what may cost you your ship stands over a great ship's death, dB, [as she splits, as she strains]: with none the missile is at 22 there and a lock's start at 15.7. */
const OVER_DEATH = { 'a missile': [18, 20.2], "an enemy's lock begun": [11, 11] };
for (const [name, least] of Object.entries(OVER_DEATH)) for (const [i, where] of Object.keys(DEATHS).entries()) test(`${name}: clear of a great ship of ${where}`, () => clears(clearOf(WARNINGS[name], where), least[i % 2]));

const CLICK = 12, CLICK_LONG = 0.05; // dB, and s of each
test("every click that tells a rogue cruiser's shot stands clear of the strain under it, the last three the clearest", () => {
  const long = GREAT.follow + GREAT.hold, level = bakedLevel('rogueGreat', long), { takes, tail: [tail] } = bake('greatCharge');
  const own = (x) => filter(filter(x, 'high', 380, 0.7), 'low', 800, 0.7), power = (x, at) => x.slice(at * RATE, (at + CLICK_LONG) * RATE).reduce((n, v) => n + v * v, 0), mean = (x) => x.reduce((n, v) => n + v, 0) / x.length;
  const clicks = own(beside('rogueGreat', [long]));
  for (const take of takes) {
    const strain = own(take.map((v, i) => level * (v + 0.5 * tail[i >> 1]))), over = ratchet(GREAT.follow).map((at) => 10 * Math.log10(power(clicks, at) / power(strain, at))); // the tail as a warning hushes it
    const said = over.map((v) => v.toFixed(1)).join(' ');
    assert.ok(min(...over) >= CLICK, said);
    assert.ok(mean(over.slice(-3)) > mean(over.slice(0, -3)) + 3 && min(...over.slice(-3)) >= CLICK + 6, said);
  }
});

const REACH = 0.2; // of the whole power: the bands of bake.js lean into each other, and the warnings' dip takes some of the high
const padded = (x) => { const y = blank(x.length / RATE + 0.1); y.set(x); return [y, y]; };
const share = (x, from, to) => { const all = frames(padded(x), 2048, 512), sum = (a, b) => all.reduce((n, p) => { for (let k = max(1, Math.round((a * 2048) / RATE)); k < (b * 2048) / RATE && k < 1024; k++) n += p[k]; return n; }, 0); return sum(from, to) / sum(20, 20000); };

for (const [name, { low, air }] of Object.entries(RECIPES)) test(`${name}: as low and as bright as asked, and still there on a small speaker`, () => {
  for (const x of baked(name).takes) {
    const deep = share(x, 20, 100), high = share(x, 1000, 20000), lost = measure(padded(x)).laptop;
    assert.ok(lost > -6, `${lost.toFixed(1)} dB without what is under 200 Hz`);
    assert.ok(Math.abs(deep - low) < REACH, `${deep.toFixed(2)} under 100 Hz, asked ${low}`);
    assert.ok(Math.abs(high - air) < REACH, `${high.toFixed(2)} over 1 kHz, asked ${air}`);
  }
});

/** How far each two of `names` are apart, dry first takes, the nearest pair first. */
const apart = (names) => {
  const all = names.map((name) => thirds([baked(name).takes[0], baked(name).takes[0]]));
  return names.flatMap((a, i) => names.slice(i + 1).map((b, j) => [differ(all[i], all[i + 1 + j]), a, b])).sort((x, y) => x[0] - y[0]);
};

test('your guns are told apart, and the rail from a missile\'s hit', () => {
  const [[nearest, a, b]] = apart(Object.keys(RECIPES).filter((name) => RECIPES[name].gun));
  assert.ok(nearest >= 10, `${a} and ${b}: ${nearest.toFixed(1)} dB`);
  const [[hit]] = apart(['rail', 'missileHit']);
  assert.ok(hit >= nearest - 1, `rail and missile hit ${hit.toFixed(1)} dB, the nearest guns ${nearest.toFixed(1)}`);
});

const HITS_APART = 6.5; // dB: the approved samples' nearest two, a heavy hit and one of your own hull, are 7.6 apart
test('a hit on a shield, a light and a heavy hull, on your own hull, and a near miss are told apart', () => {
  const [[nearest, a, b]] = apart(['shield', 'hullLight', 'hullHeavy', 'youHull', 'passing']);
  assert.ok(nearest >= HITS_APART, `${a} and ${b}: ${nearest.toFixed(1)} dB`);
});

/** The great guns, each as it is asked for, and what a death may be over the loudest of them, dB: over that it hides the fight it is in. */
const GREAT_GUNS = { greatGun: [], destroyerCrack: [], destroyerThump: [], rogueGreatFires: [], 'broadside.navy': ['compact'], 'broadside.bloom': ['bloom'], 'gateFire.deep': [1.2, 0] }, OVER_GUNS = 2;
test("a cruiser's or a destroyer's death is never much louder than the loudest great gun, and quieter than a great ship's", () => {
  const guns = max(...Object.entries(GREAT_GUNS).map(([user, args]) => played(user, ...args)));
  for (const kind of ['steel', 'living', 'scrap']) {
    const [great, lesser] = [kind, `${kind}.lesser`].map((of) => played(`shipDies.${of}`, 5, of) - guns), said = `${kind}: ${lesser.toFixed(1)} dB over, a great ship's ${great.toFixed(1)}`;
    assert.ok(lesser <= OVER_GUNS, said);
    assert.ok(lesser < great - 2 && lesser > great - 4, said);
  }
});

const AS_LOUD = 1.2; // dB, from the one furthest over to the one furthest under
/** Each blast beside the plain one, at the smallest it comes at, between, and the greatest. */
const SIZES = { 'explosion.small': [0.2, 1, 4, 11, 20], 'explosion.large': [21, 40, 66], 'explosion.missile': [0.3, 0.8, 2], 'explosion.great': [1, 1.5, 4] };
test('a blast grows louder with its size as the plain one does', () => {
  for (const [user, sizes] of Object.entries(SIZES)) {
    const offs = sizes.map((size) => 20 * Math.log10(bakedLevel(user, size)) - loudest([plain('explosion', [size])]));
    assert.ok(max(...offs) - min(...offs) <= AS_LOUD, `${user}: ${offs.map((v) => (v - offs[0]).toFixed(2))} dB`);
  }
});
