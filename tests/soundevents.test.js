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
import { DT, arena, controls, dartAhead } from './simkit.js';
import { BUZZ_TELL, ROLE_STATS, TOWER_AIM } from '../src/sim/ai.js';
import { BEAMS } from '../src/sim/boss.js';
import { BOLT_TELL, GEYSER_TELL, GUST_TELL, ROCK_TELL } from '../src/sim/hazards.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const route = main.slice(main.indexOf('\nfunction route('), main.indexOf('\n}\n', main.indexOf('\nfunction route(')));
/** Each `case` of main.js's route whose statements call the audio; labels alone go with the statements under them. */
function heardEvents() {
  const heard = new Set();
  let labels = [];
  for (const block of route.split(/\n(?= {4}(?:case '|default:))/)) {
    labels.push(...[...block.matchAll(/case '(\w+)':/g)].map(([, type]) => type));
    if (!block.replace(/case '\w+':|\/\/.*|[\s{]/g, '')) continue;
    if (/audio[.[]|\bdies\(|hear(?:Storm|Road|Communion|Organ|Barge|Ray|Ghost|Swarm|Walker|Diver|Gate|Fort|Sheath)\./.test(block)) for (const type of labels) heard.add(type);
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
  assert.equal(tellSeconds({ type: 'snipe' }, { role: 'beamtower' }), TOWER_AIM);
  assert.equal(tellSeconds({ type: 'smokeMark', life: 4.1 }), 4.1);
  assert.equal(tellSeconds({ type: 'sawRev' }), BUZZ_TELL);
  assert.equal(tellSeconds({ type: 'jawsOpen' }), ROLE_STATS.ironmaw.jaws.tell);
  assert.equal(tellSeconds({ type: 'tractorCue' }), ROLE_STATS.tether.tractor.aim);
  assert.deepEqual(['gustTell', 'geyserTell', 'rockTell', 'boltTell'].map((type) => tellSeconds({ type })), [GUST_TELL, GEYSER_TELL, ROCK_TELL, BOLT_TELL]);
  for (const [role, beam] of Object.entries(BEAMS)) if (beam.charge) assert.equal(tellSeconds({ type: 'beamCharge', role }), beam.charge, role);
});

test("in a fleet battle your own side's fire and aim are told apart from the enemy's", () => {
  const sim = battleSector(), seen = { friend: 0, foe: 0 }, wrong = [];
  fly(sim, 90, (ev) => {
    if (ev.type !== 'shot' && ev.type !== 'missile') return;
    const ship = sim.enemies.find((e) => e.id === ev.id);
    if (ev.type === 'shot' && ev.owner === 'enemy' && ship) {
      seen[ev.friendly ? 'friend' : 'foe']++;
      if (Boolean(ev.friendly) !== Boolean(ship.friendly)) wrong.push(ship.role);
    }
  });
  assert.ok(seen.friend > 20 && seen.foe > 20, JSON.stringify(seen));
  assert.deepEqual(wrong, []);
});

test('your own nova shield breaking is yours', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  sim.player.dmg.shield = 1;
  dartAhead(sim, 30);
  const events = [];
  for (let i = 0; i < 1200 && !events.some((e) => e.kind === 'nova'); i++) {
    sim.projectiles.spawn({ pos: sim.player.flight.position.clone(), vel: sim.player.flight.velocity.clone(), damage: 5, owner: 'enemy', life: 0.1, radius: 2 });
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.equal(events.find((e) => e.kind === 'nova')?.owner, 'player');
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

test('what main.js’s route calls on is there to be called: a name it has not got stops the game at that event', () => {
  const code = route.replace(/\/\/.*|'[^'\n]*'/g, ''), used = new Set([...code.matchAll(/(?<![.\w?\]])([a-zA-Z_]\w*)\??\./g)].map(([, name]) => name));
  const has = (name) => name in globalThis || new RegExp(`(?:\\b(?:const|let|var|function|import)\\b[^\\n]*|\\n\\s+)\\b${name}\\b\\s*(?:[,=:})(]|from)|function route\\([^)]*\\b${name}\\b`).test(main);
  assert.ok(used.has('audio') && used.size > 5);
  assert.deepEqual([...used].filter((name) => !has(name)), []);
});

test('no shot of an enemy\'s is sent without the kind it is heard as', () => {
  const sims = new URL('../src/sim/', import.meta.url), shots = [];
  for (const name of readdirSync(sims).filter((file) => file.endsWith('.js'))) {
    for (const [line] of readFileSync(new URL(name, sims), 'utf8').matchAll(/emit\(\{ type: 'shot', owner(?:: 'enemy')?, .*/g)) shots.push([name, line]);
  }
  assert.ok(shots.length >= 10, `${shots.length} found`);
  assert.deepEqual(shots.filter(([, line]) => !/\bkind\b/.test(line)), []);
});
