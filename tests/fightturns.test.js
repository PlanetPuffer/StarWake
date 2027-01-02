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
  const asked = [], packs = createPacks((file) => { asked.push(file); return answer(file); }), turns = createFightTurns(packs, createRng(seed));
  packs.calms(CALM[0], CALM[1]);
  packs.fetch();
  await settled();
  const fight = async (apart = LATER) => { turns.met(); turns.fly(apart); const style = turns.begin() ? turns.now() : null; await settled(); return style; };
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

test('the first fight\'s pack is sent for first, then the others, one after the other; all are kept from sector to sector, and none is sent for again', async () => {
  const come = [], { turns, packs, asked } = await page(5, (file) => (file.includes('-fight.') ? new Promise((ok) => { come.push(() => ok(there(file))); }) : there(file))), sent = () => asked.filter((file) => file.includes('-fight.'));
  for (let n = 1; n <= 3; n++) {
    assert.equal(sent().length, n, 'two at once');
    assert.equal(sent()[0], turns.next().file);
    come[n - 1]();
    await settled();
  }
  for (let n = 1; n < 9; n++) {
    packs.turn();
    packs.calms(CALM[n % 4], CALM[(n + 1) % 4]);
    packs.fetch();
    await settled();
    assert.ok(FIGHTS.every((style) => packs.of(style)), `sector ${n}`);
  }
  assert.deepEqual([...sent()].sort(), FIGHTS.map(({ file }) => file).sort());
});

test('a pack late: its turn goes to the third style, never to the last while another is there, and it has the next fight once it is there', async () => {
  for (const { file: slow } of FIGHTS) for (let seed = 1; seed <= 6; seed++) {
    const { fight, turns, packs } = await page(seed), styles = [], of = packs.of;
    let late = true;
    packs.of = (piece) => (late && piece.file === slow ? null : of(piece));
    for (let n = 0; n < 9; n++) styles.push(await fight());
    styles.forEach((style, n) => assert.ok(style.file !== slow && style !== styles[n - 1], `seed ${seed}, fight ${n}: ${styles.map((s) => s.name)}`));
    assert.equal(turns.next().file, slow, 'it lost its turn');
    late = false;
    assert.equal((await fight()).file, slow);
    assert.notEqual((await fight()).file, slow);
  }
});

test('with one style there, it has every fight; with none, the band', async () => {
  const first = (await page(2)).turns.next(), one = await page(2, (file) => (file.includes('-fight.') && file !== first.file ? never() : there(file)));
  for (let n = 0; n < 3; n++) assert.equal(await one.fight(), first, 'the band, though a style was there');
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
  assert.equal(turns.begin(), false);
});
