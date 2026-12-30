// What each choice of a route is on the war map (mapsymbols.js): its kind, what it is in words and its picture, over the
// cards the game deals (warmapkit.js) and one of each kind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENVIRONMENT_NAMES } from '../src/gen/scene.js';
import { BOSS_DRAW, bossSector } from '../src/sim/run.js';
import { BOSS_NAMES, CAPITAL_NAMES } from '../src/ui/messages.js';
import { SHAPES } from '../src/ui/mapshapes.js';
import { TONES, WORLDS, symbolOf } from '../src/ui/mapsymbols.js';
import { card, flown } from './warmapkit.js';

const PILOTS = ['compact', 'hegemony', 'bloom', null];
const BLOOM = { kind: 'rival', sides: ['bloom'] }, OPEN = { kind: 'open', sides: ['rogue'] }, YOURS = { kind: 'yours', sides: ['hegemony'] };
const says = (c, side = 'compact') => { const { kind, what } = symbolOf(c, side); return `${kind}, ${what}`; };

test('every card the route deals has a symbol: its boss, its world or its capital is named, and its picture is of shapes there are', () => {
  let bosses = 0, worlds = 0, capitals = 0;
  for (const side of PILOTS) for (let seed = 1; seed <= 25; seed++) for (const { cards } of flown({ seed, side, extra: 1, sectors: 16 })) for (const c of cards) {
    const s = symbolOf(c, side), what = s.what.toUpperCase(), at = `${side} ${seed} ${JSON.stringify(c)}`;
    assert.ok(s.kind && s.what && s.w > 0 && s.h > 0 && s.pieces.length > 0, at);
    if (bossSector(c)) { bosses += 1; assert.ok(what.includes(BOSS_NAMES[c.boss]), at); }
    if (c.capital) { capitals += 1; assert.equal(what, CAPITAL_NAMES[c.capital], at); }
    if (c.planet && !c.capital) { worlds += 1; assert.ok(what.includes(c.biome.toUpperCase()) && s.pieces.some((p) => p.world === c.biome), at); }
    for (const p of s.pieces) {
      assert.ok(p.stroke || p.path || p.post !== undefined || WORLDS[p.world] || (SHAPES[p.ship] && TONES[p.tone]), at);
      if (!p.stroke && !p.path) assert.ok(Math.abs(p.x) <= s.w / 2 && Math.abs(p.y) <= s.h / 2, `off its picture: ${at}`);
    }
  }
  assert.ok(bosses > 100 && worlds > 100 && capitals > 10, `${bosses} ${worlds} ${capitals}`);
});

test('each kind of choice says what it is, a boss and a world both named', () => {
  assert.equal(says(card({ mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' } })), 'Fleet battle, Bastion');
  assert.equal(says(card({ capital: 'bastion' })), 'Raid, Bastion');
  assert.equal(says(card({ capital: 'hiveark', territory: BLOOM })), 'Incursion, Hive-ark');
  assert.equal(says(card({ mix: { kind: 'squadron', role: 'attack', wing: 3, duel: { theirs: 4 } }, boss: 'carrier' })), 'Duel, 3 against 4');
  assert.equal(says(card({ mix: { kind: 'squadron', role: 'attack', wing: 2 }, boss: 'arsenal' })), 'Attack, Arsenal');
  assert.equal(says(card({ mix: { kind: 'squadron', role: 'defence', wing: 3 }, territory: YOURS })), 'Defence, Asteroid belt');
  assert.equal(says(card({ mix: { kind: 'escort', wing: 2 } })), 'Escort, Three freighters');
  assert.equal(says(card({ mix: { kind: 'defend', wing: 2 }, territory: YOURS })), 'Defend, Your station');
  assert.equal(says(card({ mix: { kind: 'intercept', wing: 0 } })), 'Intercept, Courier');
  assert.equal(says(card({ planet: true, biome: 'desert', boss: 'dreadnought' })), 'Landing, Desert · Dreadnought');
  assert.equal(says(card({ planet: true, biome: 'alien', territory: BLOOM })), 'Incursion, Alien world');
  assert.equal(says(card({ boss: 'stormfort' })), 'Boss, Storm Fort');
  assert.equal(says(card({ territory: OPEN, environment: 'ringed' })), 'Raiders, Ringed giant');
  assert.equal(says(card({ territory: { kind: 'border', sides: ['hegemony', 'bloom'] }, environment: 'wrecks' })), 'Border, Wreck field');
  const ROGUE = { kind: 'rogue', sides: ['rogue'] };
  assert.equal(says(card({ planet: true, biome: 'shore', territory: ROGUE, environment: 'rogue', boss: 'stormfort' })), 'Rogue space, Shore · Storm Fort');
  assert.equal(says(card({ territory: ROGUE, environment: 'rogue', boss: 'arsenal' }), 'hegemony'), 'Rogue space, Arsenal');
  assert.equal(new Set(Object.values(ENVIRONMENT_NAMES)).size, Object.keys(ENVIRONMENT_NAMES).length, 'each sky by its own name');
});

test('a battle on a planet\'s ground says so and what it is for you, with its five places under the picture from your end, a gap where the line runs', () => {
  const at = (role, side = 'compact', more = {}) => symbolOf(card({ planet: true, biome: 'desert', boss: null, territory: { kind: role === 'push' ? 'open' : 'rival', sides: [role === 'push' ? 'rogue' : side === 'compact' ? 'hegemony' : 'compact'] }, front: { theirs: side === 'compact' ? 'hegemony' : 'compact', role }, ...more }), side);
  const posts = (s) => s.pieces.filter((p) => p.post !== undefined);
  assert.deepEqual([at('attack').kind, at('attack').what, at('push').what], ['Front line', 'Attack · Desert', 'Both attack · Desert']);
  assert.equal(at('attack', 'compact', { mix: { kind: 'squadron', role: 'attack', wing: 3 } }).kind, 'Front line');
  assert.deepEqual(posts(at('attack')).map((p) => p.post), ['compact', 'hegemony', 'hegemony', 'hegemony', 'hegemony']);
  assert.deepEqual(posts(at('push')).map((p) => p.post), ['compact', 'compact', null, 'hegemony', 'hegemony']);
  const [a, b, c] = posts(at('attack')).map((p) => p.x);
  assert.ok(a < b && b - a > c - b, 'the line runs after your own');
  const theirs = posts(at('attack', 'hegemony'));
  assert.ok(theirs[0].post === 'hegemony' && theirs[0].x > theirs[4].x, 'the Hegemony\'s end is on the right, as on the map');
  for (const role of ['attack', 'push']) { const s = at(role), low = Math.max(...s.pieces.filter((p) => p.post === undefined).map((p) => p.y + (p.r ?? p.h / 2))); for (const p of posts(s)) assert.ok(p.y - 5 > low && p.y + 5 <= s.h / 2 && Math.abs(p.x) + 5 <= s.w / 2); }
});

test('as many ships are drawn as fly, and all of every picture is inside its box', () => {
  const box = (c) => { // within 4, the room there is between a picture and its name
    const s = symbolOf(c, 'compact');
    for (const p of s.pieces.filter((q) => q.ship)) assert.ok(Math.abs(p.x) + p.w / 2 <= s.w / 2 + 4 && Math.abs(p.y) + p.h / 2 <= s.h / 2 + 4, `${s.kind}, ${s.what}: ${p.ship} at ${p.x} ${p.y}, ${p.w} by ${p.h}, in ${s.w} by ${s.h}`);
    return s;
  };
  for (const wing of [1, 2, 3, 4]) {
    for (const theirs of [1, 2, 3, 4, 5]) {
      const { pieces } = box(card({ mix: { kind: 'squadron', role: 'attack', wing, duel: { theirs } } }));
      assert.deepEqual([pieces.filter((p) => p.tone === 'compact').length, pieces.filter((p) => p.tone === 'hegemony').length], [wing, theirs]);
    }
    for (const role of ['attack', 'defence']) for (const land of [{}, { planet: true, biome: 'ice' }]) for (const boss of [null, 'carrier', 'droneswarm', 'maelstrom']) {
      assert.equal(box(card({ mix: { kind: 'squadron', role, wing }, territory: role === 'attack' ? undefined : YOURS, ...land, boss, ...(role === 'attack' && { territory: { kind: 'rival', sides: ['hegemony'] } }) })).pieces.filter((p) => p.tone === 'compact').length, wing);
    }
  }
  for (const boss of Object.keys(BOSS_DRAW)) box(card({ boss }));
  const { pieces } = box(card({ mix: { kind: 'escort', wing: 0 } })), clear = (a, b) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
  assert.equal(pieces.length, 3);
  assert.ok(pieces.every((a, i) => pieces.slice(i + 1).every((b) => clear(a, b))), 'a convoy ship over another');
});

test("a ship wears its own side's colour whoever looks at it, the Compact's flying to the right and the Hegemony's to the left", () => {
  const battle = (rival) => card({ mix: { kind: 'battle', wing: 0 }, battle: { rival }, territory: { kind: 'rival', sides: [rival] } });
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const ships = symbolOf(battle(rival), side).pieces, blue = ships.find((p) => p.tone === 'compact'), bronze = ships.find((p) => p.tone === 'hegemony');
    assert.ok(blue.ship === 'meridian' && bronze.ship === 'bastion');
    assert.ok(blue.x < bronze.x && !blue.back && bronze.back, `${side}: the Compact's on the left, looking right`);
  }
  for (const boss of ['devilfish', 'ovarch']) assert.ok(symbolOf(card({ boss }), 'compact').pieces.every((p) => p.tone === 'bloom'), `${boss} is the Bloom's own`);
  for (const boss of Object.keys(BOSS_DRAW)) assert.ok(symbolOf(card({ boss }), 'compact').pieces.every((p) => p.tone !== 'you'));
});

test('a run that has bought at its base is still the sector it leaves on the map, not the base', () => {
  const left = card({ territory: { kind: 'yours', sides: ['compact'] } }), bought = { ...left, base: { lots: {} }, baseSpent: 800 };
  assert.deepEqual(symbolOf(bought, 'compact'), symbolOf(left, 'compact'));
});
