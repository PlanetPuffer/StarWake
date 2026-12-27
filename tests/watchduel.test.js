// The last watch's duel, flown (tests/watchkit.js): in any ship and with any gun he can be beaten alone, and he is a fight. By tests/tools/watchduel.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/sim/arsenal.js';
import { SHIPS } from '../src/sim/progress.js';
import { watchDuel } from './watchkit.js';

const guns = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'primary');
/** This pilot fires one gun and holds their course: they never dodge, boost, or use anything else they carry, so half as much again as they have is still a fair fight. */
const FAIR = 1.5;
/** As you first fly a ship or a gun, and half improved. */
const levels = (each) => [1, 3].forEach(each);
const beaten = (name, of) => levels((level) => test(`${name}, at level ${level}: he is beaten alone, in a fair fight`, () => {
  const { won, share } = watchDuel({ level, seed: 2, ...of });
  assert.ok(won !== null && won > 10 && share < FAIR, `${won?.toFixed(0)} s, ${share.toFixed(2)} of a hull and shield`);
}));
for (const ship of Object.keys(SHIPS)) beaten(ship, { ship });
for (const primary of guns) beaten(primary, { primary });

test('one who never fires does not beat him', () => {
  assert.equal(watchDuel({ level: 3, fire: false, seconds: 60 }).won, null);
});
