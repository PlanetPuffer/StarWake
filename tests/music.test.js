// The music's notes, as data: the sector's plan (music.js) and what the score writes from it (score.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { KEYS, STEPS, planMusic } from '../src/audio/music.js';
import { BOSS_SCENES, LAST, MOODS, SCENES, SECTOR, breath, endingFor, partOf, scoreAt } from '../src/audio/score.js';
import { BAND } from '../src/audio/sheet.js';
import { TUNES } from '../src/audio/tunes.js';
import { SIM_SIDES } from '../src/sim/sides.js';

const BIG = Object.keys(SCENES).filter((scene) => scene !== 'sector');
const pitches = (root, scale) => new Set(scale.map((i) => (root + i) % 12));
const midis = (n) => [n.midi, n.to].flat().filter((m) => m !== undefined);
/** Every note of `bars` bars of `state`, each with its `bar` and `step`. */
function played(plan, state, bars) {
  const out = [];
  for (let bar = 0; bar < bars; bar++) for (let step = 0; step < STEPS; step++) for (const n of scoreAt(plan, state, bar, step)) out.push({ ...n, bar, step });
  return out;
}
/** Every state the band can be in: the sector's stages, each boss scene's with each side's tune, the battle's in each mood. */
function states() {
  const out = Object.values(SECTOR).map((stage) => ({ scene: 'sector', stage }));
  for (const [theirs, scene] of Object.entries(BOSS_SCENES)) for (let stage = 0; stage <= LAST; stage++) out.push({ scene, stage, theirs });
  for (const mood of Object.keys(MOODS)) for (let stage = 0; stage <= LAST; stage++) out.push({ scene: 'march', stage, mood, mine: 'compact', theirs: 'hegemony' });
  return out;
}
const label = (s) => Object.values(s).join(' ');

test('every environment has a key', () => {
  for (const env of ENVIRONMENTS) assert.ok(KEYS[env], env);
});

test('a sector seed always plans the same music, and different seeds plan different music', () => {
  assert.deepEqual(planMusic(7, 'belt'), planMusic(7, 'belt'));
  const plans = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(planMusic(s, 'belt'))));
  assert.ok(plans.size >= 4, `only ${plans.size} distinct plans from 8 seeds`);
});

test('every stage of every scene has its players, all of them on the band\'s sheet, and all of them play', () => {
  for (const state of states()) {
    const { layers, bpm } = partOf(state), notes = played(planMusic(3, 'belt'), state, 16);
    assert.ok(bpm >= 60 && bpm <= 110, label(state));
    assert.deepEqual(Object.keys(layers).filter((l) => !(l in BAND)), [], label(state));
    assert.deepEqual([...new Set(notes.map((n) => n.layer))].sort(), Object.keys(layers).sort(), label(state));
  }
});

test("every note is in its scale: the place's own, or in a big fight the minor (its mood's) on the place's root", () => {
  for (const env of ENVIRONMENTS) for (const seed of [1, 2, 3]) for (const state of states()) {
    const { root, scale } = KEYS[env], of = state.scene === 'sector' ? scale : MOODS[state.mood ?? 'even'], allowed = pitches(root, of);
    for (const n of played(planMusic(seed, env), state, 16)) {
      if (n.v === 'moan') continue; // the Bloom's voice slides between them
      for (const m of midis(n)) assert.ok(allowed.has(m % 12), `${env} ${label(state)} ${n.v} ${m}`);
    }
  }
});

test('no voice is so high it is shrill, nor under what is worth playing', () => {
  for (const env of ENVIRONMENTS) for (const state of states()) for (const n of played(planMusic(2, env), state, 16)) for (const m of midis(n)) assert.ok(m >= 26 && m <= 100, `${env} ${label(state)} ${n.v} ${m}`);
});

test('the open gate lifts the arpeggio an octave over the fight', () => {
  const plan = planMusic(5, 'ringed'), arp = (stage) => played(plan, { scene: 'sector', stage }, 1).find((n) => n.layer === 'arp').midi;
  assert.equal(arp(SECTOR.gate), arp(SECTOR.middle) + 12);
});

test("a wave's first stage has no hats and its last has low drums under it", () => {
  assert.ok(!('hat' in partOf({ scene: 'sector', stage: SECTOR.first }).layers));
  assert.ok('taiko' in partOf({ scene: 'sector', stage: SECTOR.last }).layers);
});

test('the tune sounds in 4 bars of every 8, whichever big fight it is', () => {
  for (const state of states().filter((s) => s.scene !== 'sector')) {
    const bars = new Set(played(planMusic(3, 'wrecks'), state, 8).filter((n) => n.layer === 'tune').map((n) => n.bar));
    assert.deepEqual([...bars], [0, 1, 4, 5], label(state));
  }
});

test("a big fight's drums rest 2 bars in 16, but for one beat a bar", () => {
  const beaten = ['taiko', 'kick', 'tick'];
  for (const state of states().filter((s) => s.scene !== 'sector')) {
    const notes = played(planMusic(3, 'belt'), state, 16).filter((n) => beaten.includes(n.layer));
    assert.ok(notes.filter((n) => breath(n.bar)).every((n) => n.step === 0 && n.layer === 'taiko'), label(state));
    assert.deepEqual([...Array(16).keys()].filter(breath), [14, 15]);
  }
});

test('every side that flies a boss has a scene and a tune: a new boss needs neither', () => {
  for (const side of SIM_SIDES) {
    assert.ok(SCENES[BOSS_SCENES[side]], side);
    assert.ok(TUNES[side], side);
  }
});

test("a boss's scene plays each side's own tune", () => {
  const tune = (theirs) => JSON.stringify(played(planMusic(3, 'belt'), { scene: 'iron', stage: 0, theirs }, 2).filter((n) => n.layer === 'tune'));
  assert.equal(new Set(SIM_SIDES.map(tune)).size, SIM_SIDES.length);
});

test('in a battle both tunes trade until its turning point, and the side that is winning leads', () => {
  const plan = planMusic(3, 'belt'), singers = (stage, mood) => [...new Set(played(plan, { scene: 'march', stage, mood, mine: 'compact', theirs: 'hegemony' }, 8).filter((n) => n.layer === 'tune').map((n) => n.v))];
  assert.deepEqual(singers(1, 'even'), ['brass', 'horn']);
  assert.deepEqual(singers(1, 'winning'), ['horn', 'brass']);
  assert.deepEqual(singers(2, 'winning'), ['horn']);
  assert.deepEqual(singers(2, 'losing'), ['brass']);
});

test('winning and losing change one note of the scale each, one brighter and one darker', () => {
  const moved = (mood) => MOODS[mood].map((s, i) => s - MOODS.even[i]).filter(Boolean);
  assert.deepEqual(moved('winning'), [1]);
  assert.deepEqual(moved('losing'), [-1]);
});

test("only a big fight's last stage comes in on the beat", () => {
  for (const scene of BIG) assert.deepEqual(SCENES[scene].stages.map((s) => s.now), [false, false, false, true], scene);
  assert.ok(SCENES.sector.stages.every((s) => !s.now));
});

test('won, a fight ends at home and home is major; lost, on the first notes of the winner over the root', () => {
  for (const env of ENVIRONMENTS) {
    const plan = planMusic(1, env), { root } = KEYS[env], pcs = (list) => [...new Set(list.map((m) => (((m - root) % 12) + 12) % 12))].sort((a, b) => a - b);
    const home = endingFor(plan, true, null).filter(([beat]) => beat === 4).flatMap(([, , , , n]) => midis(n));
    assert.deepEqual(pcs(home), [0, 4, 7], env);
    for (const side of SIM_SIDES) {
      const tune = endingFor(plan, false, side).filter(([, , layer]) => layer === 'tune');
      assert.equal(tune.length, 3, side);
      assert.ok(tune.every(([, , , v]) => v === (side === 'bloom' ? 'moan' : 'horn')), side);
    }
    assert.ok(!endingFor(plan, false, null).some(([, , layer]) => layer === 'tune'), "nobody's tune where nobody won");
  }
});
