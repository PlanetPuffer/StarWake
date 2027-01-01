// The ordinary fights' turns (src/audio/turns.js): which style a fight has, and that its pack (src/audio/packs.js) is there as it starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPacks } from '../src/audio/packs.js';
import { CALM, FIGHTS, createFightTurns } from '../src/audio/turns.js';
import { createRng } from '../src/core/rng.js';
import { MUSIC, fightPacks, packOf } from './fightscene.js';

const bytesOf = (file) => { const b = readFileSync(new URL(file, MUSIC)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const there = async (file) => ({ ok: true, arrayBuffer: async () => bytesOf(file) }), never = () => new Promise(() => {}), missing = async () => ({ ok: false, status: 404 }), broken = async () => ({ ok: false, status: 500 });
const settled = async () => { for (let i = 0; i < 8; i++) await new Promise(setImmediate); };
const BAR = packOf(new URL(FIGHTS[0].file, MUSIC)).bar, LATER = 100;
/** The turns of a page that has flown into its first sector, its packs as `answer` gives them. `fight(apart)`: another begins, `apart` s after the last; its style, or null for the band. */
async function page(seed, answer = there) {
  const asked = [], packs = createPacks((file) => { asked.push(file); return answer(file); }), turns = createFightTurns(packs, createRng(seed), () => packs.fetch());
  packs.turn(CALM[0], CALM[1]);
  packs.fetch();
  const tick = async () => { await settled(); turns.mend(); await settled(); }; // the game mends every frame
  await tick();
  const fight = async (apart = LATER) => { const style = turns.begin(apart) ? turns.now() : null; await tick(); return style; };
  return { asked, packs, turns, fight };
}

test('every fight there is a pack of has its turn, and no other', () => assert.deepEqual(FIGHTS.map(({ name }) => name).sort(), fightPacks().sort()));

test('of three fights each style has one, and none comes twice running', async () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { fight } = await page(seed), styles = [];
    for (let n = 0; n < 12; n++) styles.push(await fight());
    for (let n = 0; n < 12; n += 3) assert.equal(new Set(styles.slice(n, n + 3)).size, 3, `seed ${seed}, fight ${n}: ${styles.map((s) => s?.name)}`);
    styles.forEach((style, n) => assert.ok(!n || style !== styles[n - 1], `seed ${seed}, fight ${n}`));
  }
});

test('enemies back within eight bars are the same fight, in its style; later, or in another sector, another', async () => {
  const { fight, turns } = await page(3), first = await fight();
  for (const bars of [0, 3, 7.9]) assert.equal(await fight(bars * BAR), first, `${bars} bars on`);
  const second = await fight(8.1 * BAR);
  assert.notEqual(second, first);
  turns.end();
  assert.notEqual(await fight(BAR), second);
});

test('the next fight\'s pack is sent for as this one starts, and only this one\'s and that one are kept', async () => {
  const { fight, turns, packs, asked } = await page(5), held = () => FIGHTS.filter((style) => packs.of(style));
  assert.deepEqual(held(), [turns.next()], 'before the first');
  for (let n = 0; n < 7; n++) {
    const style = await fight();
    assert.ok(asked.includes(turns.next().file) && turns.next() !== style);
    assert.deepEqual(new Set(held()), new Set([style, turns.next()]), `in fight ${n}`);
  }
});

test('a pack late: the fight takes the style that is there, and the late one has the next; the band only if there is none', async () => {
  let line = there, come = null;
  const { fight, turns } = await page(2, (file) => line(file)), first = turns.next();
  line = (file) => new Promise((ok) => { come = () => ok(there(file)); });
  assert.equal(await fight(), first);
  const due = turns.next();
  for (let n = 0; n < 3; n++) assert.equal(await fight(), first, 'the band, though a style was there');
  assert.equal(turns.next(), due);
  come();
  await settled();
  assert.equal(await fight(), due);
  const none = await page(2, (file) => (file.includes('-fight.') ? never() : there(file)));
  assert.equal(await none.fight(), null);
});

test('a pack that is not there, or broken, gives its turn to another; all of them, and the band has the fight', async () => {
  for (const bad of [missing, broken]) {
    for (const { file: lacks } of FIGHTS) {
      const { fight, asked } = await page(4, (file) => (file === lacks ? bad() : there(file))), styles = [];
      for (let n = 0; n < 8; n++) styles.push(await fight());
      styles.forEach((style, n) => assert.ok(style && style.file !== lacks && style !== styles[n - 1], `${lacks}, fight ${n}`));
      assert.ok(asked.filter((file) => file === lacks).length <= 1, 'asked for again and again');
    }
    const { fight } = await page(4, (file) => (file.includes('-fight.') ? bad() : there(file)));
    for (let n = 0; n < 3; n++) assert.equal(await fight(), null);
  }
});

test('a style that cannot be unpacked gives the fight to the next', async () => {
  const { fight, turns, packs } = await page(6), first = await fight();
  packs.drop(first);
  const second = await fight(0);
  assert.ok(second && second !== first);
  packs.drop(second);
  const third = await fight(0);
  assert.ok(third && third !== first && third !== second);
  packs.drop(third);
  assert.equal(await fight(0), null);
  assert.equal(turns.begin(LATER), false);
});
