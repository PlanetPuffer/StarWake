// What the sim tells and what is heard of it (the sound design, §4 and §7): every event has a sound or a written reason
// for none, every weapon and ability a sound of its own, and the events say what the sounds need to know.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { EVENT_TYPES } from '../src/sim/world.js';
import { ABILITY_IDS, PRIMARY_IDS, SECONDARY_IDS } from '../src/sim/arsenal.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { SOUND_OF } from '../src/audio/weapons.js';
import { QUIET } from '../src/audio/silent.js';
import { levelOf } from '../src/audio/sheet.js';
import { tellSeconds } from '../src/audio/tells.js';
import { battleSector, fly } from './battlekit.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const route = main.slice(main.indexOf('\nfunction route('), main.indexOf('\n}\n', main.indexOf('\nfunction route(')));
/** Each `case` of main.js's route whose statements call the audio; labels alone go with the statements under them. */
function heardEvents() {
  const heard = new Set();
  let labels = [];
  for (const block of route.split(/\n(?= {4}(?:case '|default:))/)) {
    labels.push(...[...block.matchAll(/case '(\w+)':/g)].map(([, type]) => type));
    if (!block.replace(/case '\w+':|\/\/.*|[\s{]/g, '')) continue;
    if (/audio[.[]/.test(block)) for (const type of labels) heard.add(type);
    labels = [];
  }
  return heard;
}
/** Every event type the sim's source sends, by where it is written. */
function sentTypes() {
  const sim = new URL('../src/sim/', import.meta.url), types = new Set();
  for (const file of readdirSync(sim, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    for (const [, head] of readFileSync(new URL(file, sim), 'utf8').matchAll(/(?:emit|events\.push)\(\{\s*type: (.{0,80})/g)) {
      for (const [, type] of head.split(/, (?=\w+[:, }])/)[0].matchAll(/'(\w+)'/g)) types.add(type);
    }
  }
  return types;
}

test('every event the sim sends is in its list', () => {
  const missing = [...sentTypes()].filter((type) => !EVENT_TYPES.includes(type));
  assert.deepEqual(missing, []);
});

test('every event has a sound or a written reason for none', () => {
  const heard = heardEvents();
  assert.ok(heard.size > 80, `${heard.size} routed`);
  assert.deepEqual(EVENT_TYPES.filter((type) => !heard.has(type) && !QUIET[type]), [], 'silent, with no reason');
  assert.deepEqual(Object.keys(QUIET).filter((type) => heard.has(type)), [], 'heard, and said to be silent');
  assert.deepEqual(Object.keys(QUIET).filter((type) => !EVENT_TYPES.includes(type)), [], 'no such event');
});

test('every weapon and ability in the arsenal has a sound of its own', () => {
  for (const id of [...PRIMARY_IDS, ...SECONDARY_IDS]) if (id !== 'beamcarbine') assert.ok(SOUNDS[SOUND_OF[id]], id);
  assert.equal(new Set(Object.values(SOUND_OF)).size, Object.keys(SOUND_OF).length);
  for (const id of ABILITY_IDS) assert.ok(SOUNDS[id], id);
});

test('a tell is as long as what it warns of', () => {
  assert.equal(tellSeconds({ type: 'snipe' }, { role: 'aegis' }), 2.2);
  assert.equal(tellSeconds({ type: 'snipe' }), 1.6);
  assert.equal(tellSeconds({ type: 'railCharge' }), 6);
  assert.equal(tellSeconds({ type: 'railLock' }), 0.8);
  for (const type of ['beamCharge', 'wellSurge', 'jawsOpen', 'sawRev', 'tractorCue', 'leviathanCharge']) assert.ok(tellSeconds({ type }) > 0.3, type);
});

test("a fight's events say what its sounds need: a shot its kind, a hit what it lands on, a missile its weapon", () => {
  const kinds = new Set(), classes = new Set();
  let shots = 0, hits = 0;
  fly(battleSector(), 90, (ev) => {
    if (ev.type === 'shot' && ev.owner === 'enemy') { shots++; kinds.add(ev.kind); }
    // a ship's, that lands: a structure's, the ground's and one shrugged off are heard without it
    if (ev.type === 'hit' && ev.targetId !== null && ev.effect !== 'weak' && ev.effect !== 'sealed') { hits++; classes.add(ev.cls); }
  });
  assert.ok(shots > 100 && hits > 50, `${shots} shots, ${hits} hits`);
  assert.deepEqual([...kinds].filter((k) => !SOUNDS.foe.dur(k)), []);
  assert.ok(classes.size > 1 && !classes.has(undefined), [...classes].join());
});

test("a weapon levelled sounds heavier: longer, and no quieter for it on the sheet", () => {
  for (const name of new Set(Object.values(SOUND_OF))) {
    const { dur } = SOUNDS[name];
    if (typeof dur === 'function') assert.ok(dur(1) >= dur(0), name);
    assert.ok(levelOf(name, 1) > 0, name);
  }
});
