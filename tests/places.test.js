// The places round the fights (src/audio/places.js) as the game plays them: every join of tests/placescene.js, with made sounds; `npm run music` packs give their lengths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calmPack } from './fightscene.js';
import { JOINS, playGame } from './placescene.js';

const RATE = 2000, MOMENTS = [0, 0.3, 0.62, 0.97];
const packs = Object.fromEntries(['piano-calm', 'synth-calm', 'bloom-calm', 'title-calm', 'chase-fight', 'jump', 'over', 'won'].map((name) => [name, calmPack(name)])), { bar } = packs.jump;
const made = new Map(Object.entries(packs).flatMap(([pack, { layers, piece, spare }]) => Object.entries(layers).flatMap(([name, { pieces, bars }]) => pieces.map((bytes) => [bytes, { name: `${pack}:${name}`, sampleRate: RATE, channels: [new Float32Array(Math.ceil((Math.min(piece, bars) * bar + 2 * spare) * RATE)).fill(0.1)] }]))));
const play = (script, seconds, more = {}) => playGame({ packs, sounds: (bytes) => made.get(bytes), rate: RATE, seconds, script, ...more });
/** What each join ends in; the boss's music is the band's. */
const ENDS = { map: /^map, [\w-]+-calm$/, jump: /^jump$/, calm: /^[\w-]+-calm$/, 'a fight': /^chase-fight$/, 'a boss': /^band$/, 'run over': /^over$/, 'the dock': /^$/ };
const endOf = (name) => ENDS[name.split(' to ')[1]?.split(',')[0]];

test('every join of the places, at any moment of a bar: it ends in the right place, and no sound is cut', async () => {
  for (const [name, { at, script, seconds }] of Object.entries(JOINS).filter(([name]) => endOf(name))) for (const x of MOMENTS) {
    const go = at + x * bar, { said, ctx } = await play(script(go), go + seconds + 3);
    assert.match(said.at(-1)[1], endOf(name), `${name}, ${x} of a bar in`);
    assert.deepEqual(ctx.cuts.filter(({ loud }) => loud > 0.0032), [], `${name}, ${x} of a bar in`);
  }
});

test('the run is over: its high D is there in a tenth of a second and does not rest till the piano plays', async () => {
  const { at, script } = JOINS['calm to run over'];
  for (const x of MOMENTS) {
    const go = at + x * bar;
    let piano = null;
    await play(script(go), go + 4 * bar, { each(t, { ctx }) {
      if (t < go + 0.1 || piano) return;
      const loud = (name) => ctx.playing().filter((s) => s.name === name).reduce((sum, s) => sum + s.loud, 0);
      if (loud('over:alone') > 0.1) piano = t - go;
      assert.ok(loud('over:note') > 0.3, `${(t - go).toFixed(2)} s after the blow`);
    } });
    assert.ok(piano > 1.2 * bar && piano < 2.4 * bar, `the piano after ${piano} s`);
  }
});

test('out of a run that is over its music sinks, and flying again brings the calm music back', async () => {
  const { said } = await play([...JOINS['run over to the dock'].script(40), [50, (audio) => { audio.setMusic(5, 'belt'); audio.setScene({ scene: 'sector', stage: 0 }); audio.resume(); }]], 62);
  assert.match(said.at(-1)[1], ENDS.calm);
});

test('a place whose pack is not there: what played goes on, and after a run there is silence', async () => {
  const { jump, over, won, ...rest } = packs;
  assert.ok(jump && over && won);
  const end = async (name) => { const { at, script, seconds } = JOINS[name]; return (await play(script(at), at + seconds, { packs: rest })).said.at(-1)[1]; };
  for (const name of ['calm to map', 'calm to jump', 'jump to calm, boosted']) assert.match(await end(name), ENDS.calm, name);
  assert.equal(await end('calm to run over'), '');
});
