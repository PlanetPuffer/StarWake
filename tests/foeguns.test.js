// Nobody else's gun is taken for yours: how what they fire stands beside your gun of its kind, in pitch, brightness and length.
// `PRINT=1` prints the table. And every weapon plays on a bus that gives way to a warning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { USERS, soundOf } from '../src/audio/baked/users.js';
import { RATE } from '../src/audio/baked/dsp.js';
import { baked } from './warnfight.js';
import { DIP, DUCKS } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { frames } from '../docs/mockups/soundweight/measure.js';

const N = 4096;
/** Where the middle of its power lies (Hz), its share over 1 kHz, and the seconds till nine tenths of it is out; one shot of `name`, as it is played. */
function told(name) {
  const { recipe, rate, run } = USERS[name], of = baked(recipe).takes.map((take) => {
    const x = new Float32Array(Math.max(take.length, N) + N), cut = run?.hold ? run.hold * rate * RATE : Infinity;
    for (let i = 0; i < take.length; i++) x[i] = take[i] * (i < cut ? 1 : Math.exp(-(i - cut) / (0.03 * rate * RATE)));
    const bins = frames([x, x], N, N / 2).reduce((all, p) => all.map((v, k) => v + p[k]), new Array(N / 2).fill(0)), all = bins.reduce((n, v) => n + v, 0);
    let half = 0, k = 0, i = 0, sum = 0;
    while ((half += bins[k]) < all / 2) k++;
    const whole = x.reduce((n, v) => n + v * v, 0);
    while ((sum += x[i] ** 2) < whole * 0.9) i++;
    return [(k * rate * RATE) / N, bins.reduce((n, v, b) => n + ((b * rate * RATE) / N > 1000 ? v : 0), 0) / all, i / RATE / rate];
  });
  return [0, 1, 2].map((j) => of.reduce((n, v) => n + v[j], 0) / of.length);
}
/** Yours of each kind, the nearest first, and what theirs is beside all of them (`low`, `dull`, `octave`: that far off in pitch, up or down), and beside the nearest (`short`). */
const YOURS = {
  foeBolt: [['blaster', 'twinShot', 'turretShot'], ['octave']], // the approved sample: told apart by its pitch, not by being lower
  foeSlug: [['massdriver', 'ricochetFire'], ['low', 'dull', 'short']],
  foeCannon: [['massdriver', 'flak'], ['low', 'dull']], // a ship's gun: longer than a fighter's
  foeLance: [['beam', 'beamsurge', 'rail'], ['low', 'dull']],
  launch: [['seeker', 'penetrator'], ['low', 'dull']], // yours slowed down, so longer, though let go sooner
};
const THEIRS = Object.keys(USERS).slice(Object.keys(USERS).indexOf('foe.energy'));

for (const [recipe, [yours, rules]] of Object.entries(YOURS)) test(`${recipe}: beside yours, ${rules.join(', ')}`, () => {
  const mine = yours.map((name) => [name, told(name)]);
  for (const name of THEIRS.filter((n) => USERS[n].recipe === recipe)) for (const [nth, [other, [low, air, long]]] of mine.entries()) {
    const [f, high, s] = told(name);
    if (process.env.PRINT) console.log(`${name.padEnd(17)}${other.padEnd(13)}${f.toFixed(0)}/${low.toFixed(0)} Hz  ${(100 * high).toFixed(0)}/${(100 * air).toFixed(0)}%  ${s.toFixed(3)}/${long.toFixed(3)} s`);
    if (rules.includes('low')) assert.ok(f < low, `${name}, ${other}: ${f} Hz, yours ${low}`);
    if (rules.includes('octave')) assert.ok(Math.abs(Math.log2(f / low)) >= 1, `${name}, ${other}: ${f} Hz, yours ${low}`);
    if (rules.includes('dull')) assert.ok(high < air * 0.9, `${name}, ${other}: ${high} over 1 kHz, yours ${air}`);
    if (rules.includes('short') && nth === 0) assert.ok(s < long, `${name}, ${other}: ${s} s, yours ${long}`);
  }
});

/** Weapons by their names: what is fired, launched, thrown, dropped or strikes. These are not, though named so: a digger thrown out of its hole, a cable thrown to a wreck. */
const WEAPON = /(Shot|Guns?|Cannon|Missile|Rockets?|RocketsAway|RocketBurns|Fires|Hit|Strikes?|Thrown|Throws|Sends|Flares|Clack|Volley|Burns?|Bursts?|Blast|Flak|Slug|railsRun)$/, NOT = ['diggerThrown', 'lineThrown'];
/** …and these are blows that no weapon deals: a satellite's jaws mended, a walker's foot set down, a digger landing. */
const MOVES = ['jawsShut', 'walkerStep', 'diggerLands'];
test('every weapon is on a bus that gives way to a warning, and gives up its narrow piece to a lock', () => {
  const on = (bus) => Object.keys(SOUNDS).filter((name) => SOUNDS[name].bus === bus && !NOT.includes(name) && WEAPON.test(name));
  for (const bus of ['ships', 'dock', 'music']) assert.deepEqual(on(bus), [], `weapons on ${bus}`); // `warn` holds what tells of a weapon
  for (const bus of ['yours', 'guns', 'hits', 'blasts']) {
    assert.ok(DIP.buses.includes(bus) && on(bus).length > 0, bus);
    for (const duck of ['warn', 'lock', 'bared']) assert.ok(DUCKS[duck][bus] < 1, `${bus} under ${duck}`);
  }
  for (const user of THEIRS.filter((name) => !MOVES.includes(name))) assert.ok([...DIP.buses, 'warn'].includes(SOUNDS[soundOf(user)].bus), user); // a ball's crackle warns
});
