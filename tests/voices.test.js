// What your squadmates say (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2, §5, §7): every line's length,
// words, facts and names; and that a fact is so when the sim says it is, and only then, so that no line states what is
// not true. How they are chosen is in radio.test.js, and when the world asks in squadvoices.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { NAMES, HABIT_IDS, mergePilot, newRookie } from '../src/sim/pilots.js';
import { BANK, CALLS, KILL_COUNTS, createRadio, speaks } from '../src/sim/radio.js';
import { BACKGROUNDS, backgroundOf } from '../src/sim/voices/background.js';
import { FACTS, NO_AIR, asking, killsOf } from '../src/sim/voices/facts.js';
import { HEARD_MAX, heardRuns, mergeHeard } from '../src/sim/voices/heard.js';
import { LINES } from '../src/sim/voices/lines.js';
import { createSim } from '../src/sim/world.js';
import { NO_TALLY, bankWar, castFor, newWar, toggleMate } from '../src/sim/campaign.js';
import { squadronFor } from '../src/sim/squadron.js';
import { rankPerks } from '../src/sim/ranks.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { TITLES } from '../src/sim/story.js';
import { mergeProgress, resetProgress, shipStats, startingProgress } from '../src/sim/progress.js';

const ALL = Object.entries(BANK).flatMap(([what, lines]) => lines.map((l) => ({ what, ...l })));
const CALLSIGNS = Object.values(NAMES).flatMap((n) => n.callsigns);
const LONGEST = CALLSIGNS.reduce((a, b) => (b.length > a.length ? b : a));

test('every line: 60 characters at most with the longest names in it, no "he" or "she", nothing left unfilled, no two alike', () => {
  const COUNT = Object.values(KILL_COUNTS).reduce((a, b) => (b.length > a.length ? b : a));
  for (const { what, text } of ALL) {
    const said = text.replace(/\{who\}|\{foe\}/g, LONGEST).replace('{n}', COUNT).replace('{title}', TITLES.buried);
    assert.ok(said.length > 0 && said.length <= 60, `${what}: ${said.length} "${said}"`);
    assert.doesNotMatch(text, /\b(he|she|him|his|her|hers|he's|she's)\b/i, text);
    assert.doesNotMatch(said, /[{}]/, text);
    assert.match(text, /^[A-Z{].*[.!?"]$/, `a sentence: ${text}`);
  }
  assert.equal(new Set(ALL.map((l) => l.text)).size, ALL.length, 'no two alike');
  assert.equal(new Set(ALL.map((l) => l.key)).size, ALL.length, 'no two of one hash (voices/heard.js)');
  const named = { arrive: ['who'], down: ['who'], rivalIn: ['foe', 'who', 'title'], swear: ['foe', 'who'], finished: ['foe'], rival: ['foe', 'who'], count: ['n'], echoed: ['who'], help: ['foe'], warn: ['foe'] };
  for (const { what, text } of ALL) for (const [, k] of text.matchAll(/\{(\w+)\}/g)) assert.ok(named[what]?.includes(k), `${what} knows no {${k}}: ${text}`);
  for (const l of ALL) if (['help', 'warn'].includes(l.what) && /\{foe\}/.test(l.text)) assert.ok(l.needs.includes('pilot'), `only a named rival has a name: ${l.text}`);
});

test("every line's voice is one there is, and every fact it asks for is known", () => {
  const voices = new Set(['any', 'bold', 'shaky', ...HABIT_IDS, ...Object.values(BACKGROUNDS).flat()]);
  for (const l of ALL) {
    assert.ok(l.voice === null || voices.has(l.voice), `${l.what}: ${l.voice}`);
    for (const f of l.needs) assert.ok(Object.hasOwn(FACTS, f.replace('!', '')), `${l.what}: ${f}`);
  }
  const used = new Set(ALL.flatMap((l) => l.needs.map((f) => f.replace('!', ''))));
  assert.deepEqual(Object.keys(FACTS).filter((f) => !used.has(f)), [], 'no fact nobody speaks of');
});

test('every call has something to say from every kind of pilot, whatever the facts; but a save, which says only what it did for you, and a rival arriving, said only of one remembered', () => {
  for (const what of Object.keys(CALLS).filter((w) => !['save', 'rivalIn'].includes(w))) {
    for (const habit of HABIT_IDS) for (const nerve of [0.1, 0.5]) for (const aggression of [0.5, 0.9]) for (const background of Object.values(BACKGROUNDS).flat()) {
      const by = { habit, background, traits: { nerve, aggression } };
      assert.ok(BANK[what].some((l) => speaks(by, l) && l.needs.length === 0), `${what}: ${habit} ${background}`);
    }
  }
  assert.ok(Object.keys(LINES).every((w) => Object.hasOwn(CALLS, w)));
});

test('no line waits on a moment its speaker never has: a stubborn pilot never breaks off, so never comes back', () => {
  for (const what of ['break', 'back']) assert.deepEqual(BANK[what].filter((l) => l.voice === 'stubborn').map((l) => l.text), [], what);
});

test("a background is one of the pilot's side's, from their seed alone, and each is drawn", () => {
  for (const [side, all] of Object.entries(BACKGROUNDS)) {
    const drawn = Array.from({ length: 200 }, (_, s) => backgroundOf(s, side));
    assert.deepEqual([...new Set(drawn)].sort(), [...all].sort());
    assert.deepEqual(drawn, Array.from({ length: 200 }, (_, s) => backgroundOf(s, side)));
  }
});

test('what was heard is saved in a few characters, repaired, and kept through a reset; a save from before it starts empty', () => {
  assert.equal(startingProgress(1).heard, '');
  assert.equal(mergeProgress({}, 1).heard, '');
  for (const junk of [null, 7, {}, 'abc', 'ab cd', '||', 'éééé']) assert.equal(mergeHeard(junk), '', JSON.stringify(junk));
  assert.equal(mergeHeard('AAAABBBBAAAA'), 'AAAABBBB', 'nor twice in one run');
  assert.equal(mergeHeard('AAAABBBB|xyz|CCCCAAAA'), 'BBBB|CCCCAAAA', 'a broken run dropped, a line twice kept once');
  const long = Array.from({ length: HEARD_MAX + 200 }, (_, i) => String(i).padStart(4, '0')).join('');
  assert.equal(heardRuns(mergeHeard(long)).flat().length, HEARD_MAX);
  assert.equal(resetProgress({ ...startingProgress(1), heard: 'AAAA' }, 2).heard, 'AAAA', 'you heard it, whatever you own');
});

// ---- The facts, in a real sim: two Compact mates in a squadron attack of three places.
const HEGEMONY_SPACE = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const picked = (n, seed = 8) => {
  let c = newWar(seed).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, n)) c = toggleMate(c, 'compact', p.id, 4);
  return c;
};
const matesOf = (n) => squadronFor(picked(n), 'compact', rankPerks(9));
function flown({ mates = matesOf(2), run = {}, war = {}, wing = 3 } = {}) {
  const base = createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates);
  const it = { ...base, sector: 5, planet: false, twist: null, territory: HEGEMONY_SPACE, mix: { kind: 'squadron', role: 'attack', wing }, ...run, war: { ...base.war, ...war } };
  const options = sectorOptions(it), sim = createSim({ ...options, ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
  return { sim, air: { ...NO_AIR, ...options.sector.radio }, w: sim.wing.find((s) => s.mate), run: it }; // the air as the world has it
}
/** Whether `fact` holds in `f` (flown's), of `about`. */
const holds = (f, fact, about = {}) => asking({ sim: f.sim, air: f.air, ...about })(fact, f.w);
const foe = (sim, at) => { const e = sim.spawnEnemy('strafer', at); e.arrival = 0; return e; };
const from = (s, dir, dist) => s.flight.position.clone().addScaledVector(new Vector3(...dir).applyQuaternion(s.flight.quaternion), dist);

test('facts of the sector: its twist, its place, whose space it is, and the front', () => {
  for (const twist of ['ion', 'ambush', 'salvage', 'bounty', null]) {
    const f = flown({ run: { twist } });
    for (const t of ['ion', 'ambush', 'salvage', 'bounty']) assert.equal(holds(f, t), t === twist, `${t} in ${twist}`);
    assert.equal(holds(f, 'quiet'), twist !== 'ambush', 'an ambush is no quiet arrival');
  }
  const f = flown();
  for (const env of ['corona', 'nebula', 'wrecks', 'ringed']) assert.equal(holds(f, env), f.sim.plan.environment === env);
  assert.ok(holds(f, 'theirSpace') && !holds(f, 'ourSpace') && holds(f, '!ourSpace'));
  const ours = { territory: { kind: 'yours', sides: ['hegemony'] } }, bloom = { territory: { kind: 'rival', sides: ['bloom'] } }, line = (n) => ({ war: { line: n } });
  assert.ok(holds(flown({ run: ours }), 'ourSpace') && !holds(flown({ run: ours }), 'theirSpace'));
  assert.ok(!holds(flown({ run: bloom }), 'theirSpace'), "the Bloom's is nobody's to wipe your feet in");
  assert.deepEqual([80, 0, -80].map((n) => holds(flown(line(n)), 'frontForward')), [true, false, false]);
  assert.deepEqual([80, 0, -80].map((n) => holds(flown({ ...line(n), run: ours }), 'frontBack')), [false, false, true]);
  assert.ok(!holds(flown({ ...line(80), run: ours }), 'frontForward'), 'not from your own space');
  assert.ok(!holds(f, 'ourCapital'));
  const home = flown({ run: { mix: { kind: 'squadron', role: 'attack', wing: 3, capital: 'meridian' } } });
  assert.ok(home.sim.home && holds(home, 'ourCapital'));
});

test('facts of your ship: sound, low, untouched', () => {
  const f = flown(), d = f.sim.player.dmg;
  assert.ok(holds(f, 'yourHullSound') && !holds(f, 'yourHullLow') && holds(f, 'flawless'));
  d.hull = 0.9 * d.hullMax;
  assert.ok(!holds(f, 'flawless'), 'a mark from an earlier sector is a mark');
  d.hull = d.hullMax;
  f.sim.flawless = false;
  assert.ok(!holds(f, 'flawless'));
  d.hull = 0.5 * d.hullMax;
  assert.ok(!holds(f, 'yourHullSound') && !holds(f, 'yourHullLow'));
  d.hull = 0.2 * d.hullMax;
  assert.ok(holds(f, 'yourHullLow'));
});

test('facts of the pilot: their runs with you, and how the last one went, said the first time out only', () => {
  const as = (more) => { const [a, b] = matesOf(2); return flown({ mates: [{ ...a, ...more }, b] }); };
  assert.ok(holds(as({ wing: 0 }), 'firstRun') && !holds(as({ wing: 1 }), 'firstRun'));
  assert.ok(holds(as({ wing: 9 }), 'tenthRun') && !holds(as({ wing: 10 }), 'tenthRun'));
  const last = { fate: 'downed', up: true, saw: true };
  for (const fact of ['fromTheWard', 'promoted', 'sawYouFall']) {
    assert.ok(holds(as({ last }), fact), fact);
    assert.ok(!holds(as({ last: null }), fact), `${fact}: a save from before it says nothing`);
    assert.ok(!holds(as({ last: { fate: 'home', up: false, saw: false } }), fact), fact);
    const [a, b] = matesOf(2), again = flown({ mates: [{ ...a, last }, b], war: { met: { [a.id]: { downed: null, killedYou: false, kills: 2 } } } });
    assert.ok(!holds(again, fact), `${fact}: they said hello sectors ago`);
  }
});

test('how a run went is written as it banks: down or home, a tier reached, and whether they saw you fall; an old save has none', () => {
  const c = picked(2), w = { ...newWar(8), campaign: c }, mates = squadronFor(c, 'compact', rankPerks(9));
  const [a, b] = mates, log = (downed) => ({ downed, killedYou: false, kills: 0 });
  const find = (roster, id) => roster.find((p) => p.id === id);
  for (let seed = 0; seed < 12; seed++) {
    const run = { side: 'compact', sector: 6, seed, war: { line: 0, squadron: mates } };
    const out = (fell) => bankWar(w, run, NO_TALLY, { [a.id]: log({ how: 'burned', by: 'other' }), [b.id]: log(null) }, undefined, fell).war.campaign.rosters.compact;
    const hurt = find(out(true), a.id); // unless they died of it
    if (hurt) assert.deepEqual([hurt.last.fate, hurt.last.saw], ['downed', false], 'down themselves, they saw nothing');
    assert.deepEqual([find(out(true), b.id).last.fate, find(out(true), b.id).last.saw], ['home', true]);
    assert.equal(find(out(false), b.id).last.saw, false);
    assert.ok(out(true).filter((p) => !mates.some((m) => m.id === p.id)).every((p) => p.last === undefined), 'only those who launched with you');
  }
  const near = { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((p) => (p.id === b.id ? { ...p, xp: 3 } : p)) } };
  const rose = bankWar({ ...w, campaign: near }, { side: 'compact', sector: 6, seed: 1, war: { line: 0, squadron: squadronFor(near, 'compact', rankPerks(9)) } }, NO_TALLY, { [b.id]: { ...log(null), kills: 3 } }).war.campaign.rosters.compact.find((p) => p.id === b.id);
  assert.equal(rose.last.up, true, 'by kills or by the run');
  // Fit and left behind for a run, they have flown nothing with you lately to speak of; still in the ward, they do.
  const past = { fate: 'downed', up: true, saw: true }, [x, y] = c.rosters.compact.slice(2, 4);
  const idle = { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((p) => (p.id === x.id ? { ...p, last: past } : p.id === y.id ? { ...p, last: past, out: 1 } : p)) } };
  const after = bankWar({ ...w, campaign: idle }, { side: 'compact', sector: 6, seed: 1, war: { line: 0, squadron: mates } }, NO_TALLY, {}).war.campaign.rosters.compact;
  assert.deepEqual([find(after, x.id)?.last, find(after, y.id).last], [undefined, past]);
  // And what a mate brings to a run is their record.
  const known = squadronFor({ ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((p) => (p.id === a.id ? { ...p, last: past, record: { ...p.record, kills: 31, you: { ...p.record.you, wing: 4 } } } : p)) } }, 'compact', rankPerks(9))[0];
  assert.deepEqual([known.id, known.kills, known.wing, known.last], [a.id, 31, 4, past]);
  assert.equal(b.last, null);
  const rookie = newRookie(3, 'compact', 0, [], []);
  assert.ok(!('last' in mergePilot(rookie, 'compact')));
  assert.deepEqual(mergePilot({ ...rookie, last: { fate: 'downed', up: true, saw: 1, junk: 2 } }, 'compact').last, { fate: 'downed', up: true, saw: false });
  for (const last of [null, 'x', { fate: 'eaten' }]) assert.ok(!('last' in mergePilot({ ...rookie, last }, 'compact')));
});

test('facts of the squadron: who is missing, in this sector and in the run', () => {
  const f = flown(), [a, b] = f.run.war.squadron.map((m) => m.id);
  assert.ok(holds(f, 'allHere') && holds(f, 'everyoneHome') && !holds(f, 'oneDown'));
  assert.ok(!holds(flown({ mates: matesOf(4) }), 'allHere'), 'a place short: one of the squadron is not here');
  f.w.alive = false;
  f.sim.pilotLog[a].downed = { how: 'burned', by: 'other' };
  assert.ok(!holds(f, 'allHere') && !holds(f, 'everyoneHome') && holds(f, 'oneDown') && !holds(f, 'twoDown'));
  f.sim.pilotLog[b].downed = { how: 'burned', by: 'other' };
  assert.ok(!holds(f, 'oneDown') && holds(f, 'twoDown'));
  const mates = matesOf(3), later = flown({ mates, war: { met: { [mates[2].id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0 } } } });
  assert.ok(!holds(later, 'allHere') && !holds(later, 'everyoneHome'), 'one lost sectors ago is still lost');
  const anon = flown();
  const nobody = anon.sim.wing.find((w) => !w.mate);
  assert.ok(nobody, 'the set-up: an unnamed wingman flies');
  nobody.arrival = 0;
  nobody.dmg.shield = 0;
  anon.sim.projectiles.spawn({ pos: nobody.flight.position.clone(), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'enemy', life: 1, radius: 5, source: -1 });
  for (let i = 0; i < 30 && nobody.alive; i++) anon.sim.step(1 / 60, still(anon.sim));
  assert.ok(!nobody.alive, 'the set-up: down');
  assert.ok(holds(anon, 'allHere') && !holds(anon, 'everyoneHome'), 'everyone means the unnamed too');
});
const still = (sim) => ({ aimDir: new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: false, secondary: false, roll: 0, strafe: 0 });

test('facts of a wave: what is in it, and whether it is the last', () => {
  const f = flown(), g = (role, count = 1, more = {}) => ({ role, count, side: 'hegemony', ...more });
  const wave = (groups, index = 1) => (fact) => holds(f, fact, { groups, index });
  const plain = wave([g('strafer', 3)]);
  for (const fact of ['sniperIn', 'minelayerIn', 'gunboats', 'mostlyDarts', 'rogues', 'eliteLeads', 'leadsIn', 'many']) assert.ok(!plain(fact), fact);
  assert.ok(wave([g('sniper')])('sniperIn') && wave([g('minelayer')])('minelayerIn') && wave([g('dart'), g('gunboat')])('gunboats'));
  for (const [fact, group] of [['sniperIn', g('sniper')], ['minelayerIn', g('minelayer')], ['leadsIn', g('strafer', 1, { lead: true })]]) assert.ok(!wave([g('dart'), group])(fact), `${fact}: still to come`);
  assert.ok(wave([g('dart', 3), g('strafer', 2)])('mostlyDarts') && !wave([g('dart', 3), g('strafer', 3)])('mostlyDarts'));
  assert.ok(wave([g('strafer', 2, { elite: true })])('eliteLeads') && wave([g('strafer', 1, { lead: true })])('eliteLeads'));
  assert.ok(wave([g('strafer'), g('strafer', 2, { side: 'rogue' })])('rogues'));
  assert.ok(!wave([g('strafer', 2, { side: 'rogue' })])('rogues'), 'all of them rogues: nobody else to be in the mix');
  assert.ok(wave([g('dart', 11)])('many') && !wave([g('dart', 10)])('many'));
  const total = f.sim.waveTotal;
  assert.ok(total >= 3, 'the set-up');
  assert.ok(wave([g('dart')], 1)('second') && !wave([g('dart')], 2)('second'));
  assert.ok(wave([g('dart')], total - 1)('last') && !wave([g('dart')], total - 2)('last'));
  const planet = flown({ run: { planet: true, leg: 'space', spaceWaves: 2 } });
  const relay = f.sim.spawnEnemy('relay', new Vector3(0, 0, -900));
  assert.ok(!wave([g('dart')], total - 1)('last'), 'something here calls more');
  relay.alive = false;
  assert.ok(!holds(planet, 'last', { groups: [g('dart')], index: planet.sim.waveTotal - 1 }), "a planet's fight goes on below");
});

test('facts of a kill: what it was, where, and who was fighting it', () => {
  const f = flown(), { sim, w } = f, p = sim.player;
  const ahead = foe(sim, from(p, [0, 0, -1], 300)), astern = foe(sim, from(p, [0, 0, 1], 300));
  assert.ok(!holds(f, 'behindYou', { enemy: ahead }) && holds(f, 'behindYou', { enemy: astern }));
  assert.ok(!holds(f, 'sixClear', { enemy: ahead }), 'it was never on your six');
  assert.ok(!holds(f, 'sixClear', { enemy: astern }), 'and there it still is');
  astern.alive = false;
  assert.ok(holds(f, 'sixClear', { enemy: astern }));
  const another = foe(sim, from(p, [0.5, 0, 1], 200));
  assert.ok(!holds(f, 'sixClear', { enemy: astern }), 'another takes its place');
  another.alive = false;
  const facing = foe(sim, from(p, [0, 0, -1], 400));
  facing.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), p.flight.position.clone().sub(facing.flight.position).normalize());
  assert.ok(!holds(f, 'youClear', { enemy: astern }), 'another comes straight at you');
  facing.flight.quaternion.copy(p.flight.quaternion);
  ahead.flight.quaternion.copy(p.flight.quaternion);
  assert.ok(holds(f, 'youClear', { enemy: astern }), 'the others fly away');
  const sniper = foe(sim, from(p, [0, 1, 0], 1200));
  sniper.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), p.flight.position.clone().sub(sniper.flight.position).normalize());
  assert.ok(!holds(f, 'youClear', { enemy: astern }), 'one lined up from afar');
  sniper.alive = false;
  assert.ok(holds(f, 'behindThem', { enemy: foe(sim, from(w, [0, 0, 1], 50)) }) && !holds(f, 'behindThem', { enemy: foe(sim, from(w, [0, 0, -1], 50)) }));
  w.mind.foe = ahead;
  assert.ok(holds(f, 'theirFoe', { enemy: ahead }) && !holds(f, 'theirFoe', { enemy: astern }));
  assert.ok(holds(f, 'beside'), 'the set-up: they arrived on your wing');
  w.flight.position.x += 1000;
  assert.ok(!holds(f, 'beside'));
  assert.ok(!holds(f, 'creature', { enemy: ahead }) && holds(f, 'creature', { enemy: sim.spawnEnemy('jelly', from(p, [0, 1, 0], 400)) }));
  w.dmg.hull = 0.5 * w.dmg.hullMax;
  assert.ok(!holds(f, 'unhurt'));
});

test('facts of a mate down: by a shot, beside whom, burning or broken up', () => {
  const f = flown(), [w, lost] = f.sim.wing.filter((s) => s.mate);
  assert.ok(holds(f, 'shot', { shot: true }) && !holds(f, 'shot', { shot: false }));
  assert.ok(holds(f, 'besideThem', { lost }));
  lost.flight.position.x += 1000;
  assert.ok(!holds(f, 'besideThem', { lost }));
  assert.ok(w !== lost);
  for (const how of ['burned', 'brokeUp']) {
    f.sim.pilotLog[lost.mate.id].downed = { how, by: 'other' };
    assert.deepEqual(['burned', 'brokeUp'].map((h) => holds(f, h, { lost })), ['burned', 'brokeUp'].map((h) => h === how));
  }
});

test('facts of a plain kill: where it was from you, what it was, and how many are left', () => {
  const f = flown(), { sim, w } = f, p = sim.player;
  sim.enemies.length = 0;
  const at = (dir, dist) => ({ enemy: foe(sim, from(p, dir, dist)) });
  const where = ['above', 'below', 'left', 'right', 'ahead'];
  for (const [dir, fact] of [[[0, 1, 0], 'above'], [[0, -1, 0], 'below'], [[-1, 0, 0], 'left'], [[1, 0, 0], 'right'], [[0, 0, -1], 'ahead']]) {
    const about = at(dir, 500);
    assert.deepEqual(where.filter((x) => holds(f, x, about)), [fact], fact);
    about.enemy.alive = false;
  }
  assert.ok(holds(f, 'close', at([0, 0, -1], 200)) && !holds(f, 'far', at([0, 0, -1], 200)));
  assert.ok(holds(f, 'far', at([0, 0, -1], 1200)) && !holds(f, 'close', at([0, 0, -1], 1200)));
  sim.enemies.length = 0;
  const left = () => ['noneLeft', 'oneLeft', 'fewLeft', 'manyLeft'].filter((x) => holds(f, x));
  assert.deepEqual(left(), ['noneLeft']);
  for (const [n, want] of [[1, ['oneLeft']], [3, ['fewLeft']], [4, []], [8, ['manyLeft']]]) {
    while (sim.enemies.length < n) foe(sim, from(p, [0, 0, -1], 600));
    assert.deepEqual(left(), want, `${n}`);
  }
  const is = (role) => ['fighter', 'gunboatKill', 'sniperKill', 'mineKill', 'rammerKill'].filter((x) => holds(f, x, { enemy: { role } }));
  assert.deepEqual(['dart', 'strafer', 'gunboat', 'sniper', 'minelayer', 'rammer', 'jelly'].map(is), [['fighter'], ['fighter'], ['gunboatKill'], ['sniperKill'], ['mineKill'], ['rammerKill'], []]);
  assert.ok(holds(f, 'eliteKill', { enemy: { kit: {} } }) && !holds(f, 'eliteKill', { enemy: { kit: null } }));
  assert.ok(holds(f, 'leechKind', { enemy: { role: 'leech' } }) && !holds(f, 'leechKind', { enemy: { role: 'dart' } }));
  assert.ok(holds(f, 'pilot', { enemy: { pilot: { callsign: 'VISE' } } }) && !holds(f, 'pilot', { enemy: {} }));
  assert.ok(holds(f, 'gone', { enemy: { alive: false } }) && !holds(f, 'gone', { enemy: { alive: true } }));
  assert.ok(holds(f, 'calledFor', { unanswered: true }) && !holds(f, 'calledFor', { unanswered: false }));
  const a = {}, b = {};
  for (const [target, want] of [[null, false], [a, false], [b, true], [{ friendly: true }, false]]) {
    p.target = target;
    assert.equal(holds(f, 'onOther', { enemy: a }), want);
  }
  p.target = null;
  w.dmg.hull = 0.4 * w.dmg.hullMax;
  p.dmg.hull = 0.4 * p.dmg.hullMax;
  assert.ok(holds(f, 'hurtBad') && holds(f, 'youHurt'));
  w.dmg.hull = w.dmg.hullMax;
  p.dmg.hull = p.dmg.hullMax;
  assert.ok(!holds(f, 'hurtBad') && !holds(f, 'youHurt'));
  assert.ok(!holds(f, 'longRun') && holds(flown({ run: { sector: 8 } }), 'longRun'));
  assert.ok(!holds(f, 'justUs'));
  for (const s of sim.wing) if (s !== w) s.alive = false;
  assert.ok(holds(f, 'justUs'));
  assert.ok(holds(f, 'few', { groups: [{ role: 'dart', count: 3 }] }) && !holds(f, 'few', { groups: [{ role: 'dart', count: 4 }] }));
});

test("a pilot's kills are those on their record, the run's and this sector's", () => {
  const [a, b] = matesOf(2), f = flown({ mates: [{ ...a, kills: 20 }, b], war: { met: { [a.id]: { downed: null, killedYou: false, kills: 3 } } } });
  f.sim.pilotLog[a.id].kills = 2;
  assert.equal(killsOf(f.sim, f.air, f.w), 25);
});

test('what a run has heard goes with it over its sectors, into the next run, and into the save', () => {
  const progress = { ...startingProgress(7), side: 'compact', heard: 'AAAA' };
  const mates = matesOf(3);
  const run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates, progress.heard), territory: HEGEMONY_SPACE, mix: { kind: 'squadron', role: 'attack', wing: 3 } };
  assert.deepEqual(run.radio, { heard: 'AAAA', said: '', turns: {} });
  const sim = createSim({ ...sectorOptions(run), ship: shipStats(progress) });
  const w = sim.wing.filter((s) => s.mate);
  sim.radio.say({ what: 'down', from: w, who: 'KITE' }, 50);
  const { said } = sim.radio.carried;
  assert.ok(said.length >= 4);
  const next = advanceRun(run, sim, routeCards(run)[0]);
  assert.deepEqual(next.radio, { heard: 'AAAA', ...sim.radio.carried });
  assert.deepEqual(sectorOptions(next).sector.radio.said, said);
  const sim2 = createSim({ ...sectorOptions(next), ship: shipStats(progress) });
  assert.equal(endRun(next, sim2, progress).progress.heard, `AAAA|${sim2.radio.carried.said}`);
  assert.ok(sim2.radio.carried.said.startsWith(said));
  assert.deepEqual(foldLeg(run, sim, 'surface').radio, { heard: 'AAAA', ...sim.radio.carried }, "and down a planet's legs");
  // Who saw you fall is told by how the run ended.
  const war = { ...newWar(8), campaign: picked(3) }, saw = (alive) => {
    sim2.player.alive = alive;
    return endRun({ ...next, over: false }, sim2, { ...progress, war }).progress.war.campaign.rosters.compact.find((p) => p.id === mates[0].id).last.saw;
  };
  assert.deepEqual([saw(false), saw(true)], [true, false]);
});

test('a radio with no run behind it knows nothing of one', () => {
  assert.deepEqual(createRadio(createRng(1), NO_AIR).carried, { said: '', turns: {} });
});

test('a line of what is remembered is said only while it is so', () => {
  const [a, b] = matesOf(2), deed = (what, id, more = {}) => ({ what, who: what === 'lost' ? 'pdead' : id, ...(what === 'lost' ? { by: id, name: 'LARK' } : {}), at: 1, ...more });
  const f = (deeds, past = { fallen: null, knew: [], changedSides: false }) => flown({ mates: [{ ...a, deeds }, b], war: { past } });
  const about = { rival: 'pfoe' };
  for (const [fact, what] of [['putMeDown', 'fell'], ['iPutThemDown', 'got'], ['killedFriend', 'lost'], ['avenged', 'lost']]) {
    assert.ok(holds(f([deed(what, 'pfoe')]), fact, about), fact);
    assert.ok(holds(f([deed(what, 'pfoe')]), 'remembers', about), fact);
    assert.ok(!holds(f([deed(what, 'pother')]), fact, about), `${fact}: another rival`);
    assert.ok(!holds(f([]), fact, about), `${fact}: nothing remembered`);
  }
  assert.ok(!holds(f([]), 'remembers', about));
  assert.ok(holds(f([], { fallen: 'LARK', knew: [a.id], changedSides: false }), 'slotEmpty') && !holds(f([]), 'slotEmpty'));
  assert.ok(!holds(f([], { fallen: 'LARK', knew: ['pother'], changedSides: false }), 'slotEmpty'), 'one who never flew with them');
  assert.ok(holds(f([], { fallen: null, knew: [], changedSides: true }), 'changedSides') && !holds(f([]), 'changedSides'));
  assert.ok(!holds(flown(), 'slotEmpty') && !holds(flown(), 'changedSides'), 'a run with no war remembered');
});

test('a rival one of the wing remembers is spoken of as they arrive and as they fall; an unknown one only as they fall', () => {
  const [a, b] = matesOf(2), c = picked(2), [pilot] = castFor(c, 'compact');
  const heard = (deeds, { exchanged = true } = {}) => {
    const f = flown({ mates: [{ ...a, deeds }, { ...b, deeds: [] }] });
    f.sim.enemies.length = 0;
    f.sim.phaseTimer = Infinity; // no wave: a word of its ships would take the mate's turn to speak
    // The sector's one exchange had, unless it is that asked about: a hail alone leaves the mate their word.
    if (exchanged) f.sim.radio.notes.exchangedIn = f.sim.sector;
    const lines = [];
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        f.sim.step(1 / 60, still(f.sim));
        for (const ev of f.sim.drainEvents()) if (ev.type === 'callout') lines.push(ev);
      }
    };
    step(600); // past the arrival's line and its gaps
    lines.length = 0;
    f.sim.spawnRival(pilot, new Vector3(0, 0, -1500));
    step(300);
    return lines.filter((l) => l.what === 'rivalIn' || l.what === 'swear' || l.talk);
  };
  const foe = pilot.callsign[0] + pilot.callsign.slice(1).toLowerCase();
  const said = (deed) => {
    const [line, ...more] = heard([{ name: 'LARK', at: 1, ...deed }]);
    assert.equal(more.length, 0);
    assert.equal(line.id, a.id, 'the one who remembers');
    assert.ok(BANK[line.what].some((l) => l.text.replaceAll('{foe}', foe).replaceAll('{who}', 'Lark') === line.text), line.text);
    return line.what;
  };
  assert.equal(said({ what: 'got', who: pilot.id }), 'rivalIn');
  assert.equal(said({ what: 'lost', who: 'pdead', by: pilot.id }), 'swear', 'a friend killed is a score to settle (story.js)');
  assert.deepEqual(heard([]), []);
  // Not had yet: the mate speaks first in an exchange with them instead, and says it once.
  const [first, ...rest] = heard([{ what: 'lost', who: 'pdead', by: pilot.id, name: 'LARK', at: 1 }], { exchanged: false });
  assert.deepEqual([first.what, first.id, first.text], ['hail', a.id, `That's ${foe}. That's the one who got Lark.`]);
  assert.ok(rest.every((l) => l.what === 'hail'), rest.map((l) => l.text).join());
});

test("a wave's ships count its rival flight: no 'only a few' while five pilots arrive with it", () => {
  const plain = [{ role: 'dart', count: 3 }], flown = [{ role: 'dart', count: 3, flight: [{}, {}, {}, {}, {}] }];
  assert.ok(FACTS.few({ groups: plain }) && !FACTS.few({ groups: flown }));
  assert.ok(!FACTS.many({ groups: [{ role: 'dart', count: 8 }] }) && FACTS.many({ groups: [{ ...flown[0], count: 8 }] }));
  assert.ok(FACTS.mostlyDarts({ groups: plain }) && !FACTS.mostlyDarts({ groups: flown }));
});

test('a squadmate has three lines for the lit road as a sector is cleared, and they wait until it is lit', () => {
  const lines = BANK.clear.filter((l) => l.needs.includes('roadLit'));
  assert.equal(lines.length, 3);
  assert.ok(FACTS.roadLit({ sim: { lit: true } }) && !FACTS.roadLit({ sim: { lit: false } }));
});

test('a squadmate has three lines for the two warships that parted in peace, as a sector is cleared, once they have', () => {
  assert.equal(BANK.clear.filter((l) => l.needs.includes('peaceKept')).length, 3);
  assert.ok(FACTS.peaceKept({ sim: { kept: true } }) && !FACTS.peaceKept({ sim: { kept: false } }));
});

test('a squadmate has three lines for the drones that stay, as a wreck field is entered, once they are tame', () => {
  assert.equal(BANK.arrive.filter((l) => l.needs.includes('dronesTame')).length, 3);
  const at = (tame, wrecks) => FACTS.dronesTame({ sim: { tame, derelictHulks: wrecks } });
  assert.deepEqual([at(true, [{}]), at(true, []), at(false, [{}])], [true, false, false]);
});
