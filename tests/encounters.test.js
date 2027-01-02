import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS, addCounts, addSideCounts, isEncounter } from '../src/sim/encounters.js';
import { countWords, encounterFacts, shareWords } from '../src/sim/encounterfacts.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { bossPay } from '../src/sim/bosspay.js';
import { foundLine } from '../src/ui/dockmodel.js';
import { SIZES } from '../src/sim/parthold.js';
import { ROLE_STATS, SHOAL_SIZE, WARD_FACTOR } from '../src/sim/ai.js';
import { DART_PACK, PLANET_FROM, RIDER_FROM } from '../src/sim/run.js';
import { BLOOM_FROM, BORDER_FROM } from '../src/sim/territory.js';
import { targetKinds } from '../src/sim/world.js';
import { WEAPON_KINDS, effectOf, layerHits, multiplier } from '../src/sim/matchups.js';
import { BASE_SHIP, mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards } from '../src/sim/run.js';
import { BOSS_FORMS } from '../src/sim/boss.js';
import { arena, dartAhead, high, inRun, settle, shoot, topOf, openRun, openStructures } from './simkit.js';

const ids = (title) => ENCOUNTER_SECTIONS.find((s) => s.title === title).ids;

/**
 * What each section holds, each with its place in the order shown (the Bloom's own first: its fighter, then its rider).
 * One a line, in alphabetical order, and a new one takes a number between its neighbours, so that two branches adding
 * different enemies merge by themselves.
 */
const HELD = {
  Ships: {
    aegis: 120,
    courier: 70,
    dart: 10,
    frigate: 80,
    grazer: 30,
    gunboat: 100,
    minelayer: 60,
    rammer: 40,
    reaver: 130,
    shielder: 90,
    sniper: 50,
    strafer: 20,
    tether: 140,
    destroyerhegemony: 150, destroyercompact: 150,
    warden: 110,
  },
  Machines: {
    buzzsaw: 30,
    pulsedrone: 10,
    scavenger: 20,
  },
  Creatures: {
    barbshell: 90,
    jelly: 40,
    leech: 30,
    mimic: 60,
    needlefin: 70,
    rider: 20,
    skimmer: 10,
    spore: 50,
    veilwing: 80,
    striker: 100,
    gunner: 110,
    shutter: 120,
  },
  Satellites: {
    derelict: 10,
    relay: 20,
    tender: 30,
    ironstar: 40,
    lensstation: 50,
    seedcrown: 60,
  },
  Ground: {
    airfield: 15,
    reactor: 17,
    balloon: 243,
    battery: 30,
    beamtower: 40,
    burner: 170,
    crawler: 200,
    divercore: 260,
    fortcore: 262,
    dropship: 160,
    eggsac: 150,
    flak: 20,
    flakbattery: 90,
    gasbarge: 246,
    generator: 10,
    hive: 130,
    mast: 230,
    mortar: 50,
    pod: 220,
    pointdef: 60,
    popup: 80,
    radar: 70,
    railcar: 190,
    repairrig: 110,
    rocketcarrier: 100,
    silo: 240,
    smokegun: 120,
    spitter: 140,
    tank: 210,
    truck: 180,
    walkercore: 250,
    waybuoy: 241,
  },
  'Ground war': { frontline: 1, postbunker: 2, shieldvehicle: 3, greatrockets: 4, arcgun: 5, commandcrawler: 6 },
  Guards: {
    anvil: 20,
    fork: 10,
  },
  Bosses: {
    arsenal: 30,
    carrier: 10,
    devilfish: 40,
    dreadnought: 20,
    droneswarm: 70,
    ghost: 90,
    greatgate: 130,
    ironmaw: 120,
    maelstrom: 80,
    organ: 60,
    barge: 65,
    ovarch: 100,
    prism: 110,
    stormfort: 50,
  },
  'Capital ships': {
    bastion: 20,
    hiveark: 30,
    meridian: 10,
  },
  Cruisers: {
    bombard: 30,
    crescent: 10,
    vigil: 20,
    sheath: 40,
  },
};

test('the encounters are in ten sections, each in its own, none lost and each once', () => {
  assert.deepEqual(ENCOUNTER_SECTIONS.map((s) => s.title), Object.keys(HELD));
  assert.deepEqual(ENCOUNTER_IDS, ENCOUNTER_SECTIONS.flatMap((s) => s.ids));
  assert.equal(new Set(ENCOUNTER_IDS).size, ENCOUNTER_IDS.length);
  for (const [title, held] of Object.entries(HELD)) assert.deepEqual(ids(title), Object.keys(held).sort((a, b) => held[a] - held[b]), title);
  assert.ok(isEncounter('dart') && isEncounter('silo') && isEncounter('devilfish'));
  for (const id of ['turret', 'leviathan', 'player', 'toString', '__proto__', 'constructor', '']) assert.equal(isEncounter(id), false, id);
});

test('addCounts sums two count records and changes neither', () => {
  const a = { dart: 2 }, b = { dart: 1, silo: 3 };
  assert.deepEqual(addCounts(a, b), { dart: 3, silo: 3 });
  assert.deepEqual(a, { dart: 2 });
  assert.deepEqual(b, { dart: 1, silo: 3 });
  assert.deepEqual(addCounts({}, {}), {});
});

test('an older save starts with nothing defeated, and bad counts are dropped', () => {
  assert.deepEqual(startingProgress(1).defeated, {});
  assert.deepEqual(mergeProgress({ credits: 5 }, 1).defeated, {}, 'a save from before encounters');
  for (const bad of [null, [], 'dart', 3, [['dart', 2]]]) assert.deepEqual(mergeProgress({ defeated: bad }, 1).defeated, {}, JSON.stringify(bad));
  const saved = JSON.parse('{"defeated":{"dart":3,"silo":1,"turret":2,"wyvern":4,"toString":1,"__proto__":5,"jelly":-1,"mimic":2.5,"leech":"3","sniper":null,"frigate":0}}');
  const { defeated } = mergeProgress({ defeated: { ...saved.defeated, rammer: NaN, gunboat: Infinity } }, 1);
  assert.deepEqual(defeated, { dart: 3, silo: 1 });
  assert.equal(Object.getPrototypeOf(defeated), Object.prototype);
});

test('reset keeps the encounters', () => {
  const p = { ...startingProgress(1), credits: 900, best: 4000, fleet: { ...startingProgress(1).fleet, gunship: startingProgress(1).fleet.wayfarer }, defeated: { dart: 2 }, sideDefeats: { compact: { dart: 2 } } };
  const r = resetProgress(p, 5);
  assert.deepEqual(r, { ...startingProgress(5), defeated: { dart: 2 }, sideDefeats: { compact: { dart: 2 } }, war: p.war }); // the war is kept too (campaign.js)
  assert.notEqual(r.defeated, p.defeated, 'the record is its own');
  assert.notEqual(r.sideDefeats.compact, p.sideDefeats.compact, 'the record by side is its own');
});

test("the record by side: an older save has none, and only each known side's whole counts of known types are kept", () => {
  assert.deepEqual(startingProgress(1).sideDefeats, {});
  assert.deepEqual(mergeProgress({ defeated: { dart: 3 } }, 1).sideDefeats, {}, 'a save from before sides in the tab: its per-type counts alone');
  assert.deepEqual(mergeProgress({ defeated: { dart: 3 } }, 1).defeated, { dart: 3 });
  for (const bad of [null, [], 'compact', 3, { compact: 4 }, { compact: [] }]) assert.deepEqual(mergeProgress({ sideDefeats: bad }, 1).sideDefeats, {}, JSON.stringify(bad));
  const saved = JSON.parse('{"compact":{"dart":2,"wyvern":1,"gunboat":-1},"rogue":{"strafer":4,"frigate":1.5},"crystal":{"dart":1},"__proto__":{"dart":1},"hegemony":{}}');
  const { sideDefeats } = mergeProgress({ sideDefeats: saved }, 1);
  assert.deepEqual(sideDefeats, { compact: { dart: 2 }, rogue: { strafer: 4 } });
  assert.equal(Object.getPrototypeOf(sideDefeats), Object.prototype);
});

test('addSideCounts sums two records by side and changes neither', () => {
  const a = { compact: { dart: 2 } }, b = { compact: { dart: 1, strafer: 1 }, rogue: { dart: 3 } };
  assert.deepEqual(addSideCounts(a, b), { compact: { dart: 3, strafer: 1 }, rogue: { dart: 3 } });
  assert.deepEqual(a, { compact: { dart: 2 } });
  assert.deepEqual(b, { compact: { dart: 1, strafer: 1 }, rogue: { dart: 3 } });
  assert.deepEqual(addSideCounts({}, {}), {});
});

test("a player kill of a shared type counts for the side that built it too; one no other side builds counts by type alone", () => {
  for (const side of ['compact', 'hegemony', 'rogue']) {
    const sim = arena({}, {}, 5, { raiders: side });
    const dart = dartAhead(sim, 80);
    assert.equal(dart.side, side);
    shoot(sim, sim.player.flight.position.clone(), dart.flight.position.clone(), { damage: 1e6 });
    assert.equal(dart.alive, false);
    assert.deepEqual(sim.defeated, { dart: 1 }, side);
    assert.deepEqual(sim.sideDefeats, { [side]: { dart: 1 } }, side);
  }
  const sim = arena();
  for (const role of ['jelly', 'aegis']) {
    const e = sim.spawnEnemy(role, sim.player.flight.position.clone().add(new Vector3(0, 0, -80)));
    shoot(sim, sim.player.flight.position.clone(), e.flight.position.clone(), { damage: 1e6 });
    assert.equal(e.alive, false, role);
  }
  assert.deepEqual(sim.defeated, { jelly: 1, aegis: 1 });
  assert.deepEqual(sim.sideDefeats, {}, "the Bloom's creatures and the Compact's own Aegis: one side builds each");
});

test("a fusion counts by type alone: the Bloom flies it, and no side's page holds the Bloom's darts", () => {
  const sim = arena();
  const e = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -80)), undefined, 7, { side: 'bloom', host: 'hegemony' });
  shoot(sim, sim.player.flight.position.clone(), e.flight.position.clone(), { damage: 1e6 });
  assert.equal(e.alive, false);
  assert.deepEqual(sim.defeated, { dart: 1 });
  assert.deepEqual(sim.sideDefeats, {});
});

test('a player kill and a structure brought down are defeats', () => {
  const sim = arena();
  const dart = dartAhead(sim, 80);
  shoot(sim, sim.player.flight.position.clone(), dart.flight.position.clone(), { damage: 1e6 });
  assert.equal(dart.alive, false);
  assert.deepEqual(sim.defeated, { dart: 1 });

  const surface = openRun(['silo']);
  surface.invincible = true;
  const silo = openStructures(surface, 'silo')[0];
  shoot(surface, topOf(silo).add(new Vector3(0, 60, 0)), topOf(silo), { damage: 1e6, hold: high(surface) });
  assert.equal(silo.alive, false);
  assert.equal(surface.defeated.silo, 1);
});

test('a death the player did not cause is not a defeat', () => {
  const sim = arena();
  const spore = sim.spawnEnemy('spore', sim.player.flight.position.clone().add(new Vector3(0, 0, -200)));
  spore.ai.life = 0; // it withers
  settle(sim, 2);
  assert.equal(spore.alive, false);
  assert.deepEqual(sim.defeated, {});

  // A spore that pops on the hull, and a rammer that crashes into it, are gone by their own doing.
  for (const role of ['spore', 'rammer']) {
    const s = arena();
    s.invincible = false; // so its hit lands
    const hp = () => s.player.dmg.hull + s.player.dmg.shield;
    const before = hp();
    const e = s.spawnEnemy(role, s.player.flight.position.clone().add(new Vector3(0, 0, -1)));
    settle(s, 2);
    assert.equal(e.alive, false, `${role} still flies`);
    assert.ok(hp() < before, `${role} never reached the player`);
    assert.ok(s.player.alive);
    assert.deepEqual(s.defeated, {}, `a ${role} that reached the player counted as a defeat`);
  }
});

/** A stand-in for a finished sector's sim, as run.test.js has it, with its defeats. */
const sectorSim = (defeated, sideDefeats = {}) => ({
  score: 100, kills: 1, cleared: true, chips: 0, bounty: 0, defeated, elites: {}, sideDefeats, stowed: {}, plan: { environment: 'belt' }, wing: [], beacon: null, ship: BASE_SHIP,
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
    consumables: [], pick: 0, overcharge: 0,
  },
});

test('defeats cross the warp and the legs, and bank with the run', () => {
  const run = createRun(1);
  assert.deepEqual(run.defeated, {});
  const next = advanceRun(run, sectorSim({ dart: 2 }), routeCards(run)[0]);
  assert.deepEqual(next.defeated, { dart: 2 });
  const leg = foldLeg(next, sectorSim({ dart: 1, flak: 1 }), 'surface');
  assert.deepEqual(leg.defeated, { dart: 3, flak: 1 });
  const progress = { ...startingProgress(1), defeated: { flak: 4, carrier: 1 } };
  const r = endRun(leg, sectorSim({ carrier: 1 }), progress);
  assert.deepEqual(r.progress.defeated, { flak: 5, carrier: 2, dart: 3 }, "the last sector's defeats bank with the rest");
  assert.deepEqual(progress.defeated, { flak: 4, carrier: 1 }, 'the progress passed in is unchanged');
});

test('the record by side crosses the warp and the legs, and banks with the run', () => {
  const run = createRun(1);
  assert.deepEqual(run.sideDefeats, {});
  const next = advanceRun(run, sectorSim({ dart: 2 }, { compact: { dart: 2 } }), routeCards(run)[0]);
  assert.deepEqual(next.sideDefeats, { compact: { dart: 2 } });
  const leg = foldLeg(next, sectorSim({ dart: 1 }, { rogue: { dart: 1 } }), 'surface');
  assert.deepEqual(leg.sideDefeats, { compact: { dart: 2 }, rogue: { dart: 1 } });
  const progress = { ...startingProgress(1), sideDefeats: { compact: { strafer: 4 } } };
  const r = endRun(leg, sectorSim({ dart: 1 }, { compact: { dart: 1 } }), progress);
  assert.deepEqual(r.progress.sideDefeats, { compact: { strafer: 4, dart: 3 }, rogue: { dart: 1 } });
  assert.deepEqual(progress.sideDefeats, { compact: { strafer: 4 } }, 'the progress passed in is unchanged');
});

// ---- The entries ----

test('every entry is complete', () => {
  for (const id of ENCOUNTER_IDS) {
    const f = encounterFacts(id);
    assert.equal(f.id, id);
    for (const k of ['name', 'description', 'tip', 'class']) assert.ok(typeof f[k] === 'string' && f[k].length > 0, `${id}: no ${k}`);
    assert.ok(f.weaknesses.length > 0, `${id}: no weaknesses`);
    assert.ok(f.found.places.length > 0 && f.found.places.every((p) => typeof p === 'string' && p), `${id}: found nowhere`);
    assert.ok(Number.isFinite(f.hull) && f.hull > 0 && Number.isFinite(f.shield) && f.shield >= 0, `${id}: stats`);
    // Everything scores but a derelict satellite, which pays in its drop instead.
    assert.ok(id === 'derelict' ? f.points === 0 : f.points > 0, `${id}: points`);
    assert.equal(f.section, ENCOUNTER_SECTIONS.find((s) => s.ids.includes(id)).title);
  }
  assert.throws(() => encounterFacts('turret'));
});

test("a boss's points are its whole pay where it is first found, its kill, its parts and its share of the clear", () => {
  for (const id of ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids) {
    const f = encounterFacts(id);
    assert.equal(f.points, 10 * bossPay(id, f.found.from), id);
  }
  assert.deepEqual(['carrier', 'ironmaw'].map((id) => encounterFacts(id).points), [1500, 9000], 'sector 1, its bottom; sector 8, its top');
});

test("weaknesses are the matchup table's", () => {
  for (const id of ENCOUNTER_IDS) {
    for (const { layer, hits } of encounterFacts(id).weaknesses) {
      assert.deepEqual(hits.map((h) => h.kind), WEAPON_KINDS, `${id} ${layer}`);
      for (const h of hits) {
        assert.equal(h.multiplier, multiplier(h.kind, layer), `${id} ${layer} ${h.kind}`);
        assert.equal(h.effect, effectOf(h.multiplier));
      }
    }
  }
  assert.deepEqual(layerHits('shield').map((h) => [h.kind, h.multiplier, h.effect]), [['energy', 1.5, 'strong'], ['kinetic', 0.75, 'weak'], ['explosive', 1, null], ['acid', 1.5, 'strong']]);
  assert.deepEqual(layerHits('armoured').find((h) => h.kind === 'acid'), { kind: 'acid', multiplier: 0.75, effect: 'weak' }, "acid's row is the creatures' own fire's");
});

test('a shielded enemy lists its shield first, then its class', () => {
  const layers = (id) => encounterFacts(id).weaknesses.map((w) => w.layer);
  assert.deepEqual(layers('strafer'), ['shield', 'light']);
  assert.deepEqual(layers('dart'), ['light']);
  assert.deepEqual(layers('generator'), ['shield', 'structure']);
  assert.deepEqual(layers('gunboat'), ['shield', 'armoured']);
  assert.deepEqual(layers('pod'), ['creature']);
  assert.ok(encounterFacts('strafer').traits.includes('Shielded'));
  assert.ok(encounterFacts('tank').traits.includes('Explodes'));
  assert.deepEqual(encounterFacts('dart').traits, ['Light ship']);
  assert.deepEqual(encounterFacts('generator').traits, ['Structure', 'Shielded']);
});

test('where they are found', () => {
  const found = (id) => encounterFacts(id).found;
  assert.equal(found('dart').from, 1);
  assert.equal(found('rammer').from, 2);
  assert.equal(found('sniper').from, 3);
  assert.equal(found('gunboat').from, 4);
  // A creature of an incursion's mix is found there too; the skimmer, the Bloom's own, there and in its borders.
  assert.deepEqual(found('jelly'), { from: 2, places: ['Star corona', 'Nebula', 'Bloom incursions from sector 3'] });
  assert.deepEqual(found('leech').places, ['Ringed giant', 'Nebula', 'Wreck field', 'Bloom incursions from sector 3']);
  assert.deepEqual(found('skimmer'), { from: BLOOM_FROM, places: ['Bloom incursions', 'Borders with the Bloom from sector 7'] });
  assert.deepEqual(found('rider'), { from: RIDER_FROM, places: ['Bloom incursions, and borders with the Bloom'] }, "with the Bloom's raiders, from RIDER_FROM");
  assert.match(encounterFacts('rider').description, /takes/i);
  assert.equal(foundLine(encounterFacts('mimic')), 'From sector 2: Asteroid belt · Wreck field · Bloom incursions, and lying dormant on planet surfaces, from sector 3');
  assert.ok(found('mimic').places.includes('Asteroid belt'));
  assert.deepEqual(found('carrier'), { from: 1, places: ['The boss of some of the sectors from 1; the route card says which'] });
  assert.deepEqual(found('dreadnought'), { from: 1, places: ['The boss of some of the sectors from 1; the route card says which'] });
  assert.deepEqual(found('devilfish'), { from: 3, places: ['The boss of a few of the sectors from 3; the route card says which'] });
  assert.deepEqual(found('stormfort'), { from: 4, places: ['The boss of some of the sectors from 4; the route card says which'] });
  assert.deepEqual(found('barge'), { from: 5, places: ['The boss of rogue space, always; met nowhere else'] });
  assert.deepEqual(found('ovarch'), { from: 6, places: ['The boss of a few of the sectors from 6; the route card says which'] });
  assert.equal(found('flak').from, 3);
  assert.deepEqual(found('crescent').places, ['The last wave of a Bloom incursion with no boss', 'Cairn, in any attack by the Bloom larger than a raid']);
  for (const [id, from] of [['battery', 3], ['radar', 4], ['mortar', 5], ['beamtower', 6], ['pointdef', 7], ['popup', 4], ['flakbattery', 4], ['rocketcarrier', 6], ['repairrig', 5], ['smokegun', 5]]) {
    assert.equal(found(id).from, from, id);
    assert.match(foundLine(encounterFacts(id)), new RegExp(`^From sector ${from}: `), id);
  }
  assert.ok(found('tank').places.some((p) => /outpost/i.test(p)) && found('tank').places.some((p) => /camp/i.test(p)));
  assert.ok(found('pod').places.some((p) => /nest/i.test(p)));
  assert.ok(found('generator').places.some((p) => /shield networks?, as their relays/i.test(p)), 'a relay is a generator too');
  assert.match(encounterFacts('generator').description, /relay/i);
  assert.ok(found('spore').places.some((p) => /jell/i.test(p)) && found('spore').places.some((p) => /hive/i.test(p)));
});

test('a Found line names its first sector once, up front, and a later place its own', () => {
  const line = (id) => foundLine(encounterFacts(id));
  assert.equal(line('flak'), 'From sector 3: Planet surfaces, as a target · Ground sites and nests, standing guard from sector 4 · Convoys on planet surfaces, riding the last vehicle from sector 5');
  assert.equal(line('truck'), 'From sector 5: Convoys on rocky, forest, icy, desert and lava worlds, about one surface in three');
  assert.equal(line('battery'), 'From sector 3: Planet surfaces, as a target · Ground sites and nests, standing guard');
  assert.equal(line('dart'), 'Every environment · Elites from sector 4');
  for (const id of ENCOUNTER_IDS) {
    const f = encounterFacts(id);
    const sectors = [...line(id).replace(/ · Elites from sector \d+$/, '').matchAll(/from sector (\d+)/gi)].map((m) => Number(m[1]));
    assert.equal(new Set(sectors).size, sectors.length, `${id}: a sector twice in "${line(id)}"`);
    assert.ok(sectors.every((s) => s >= f.found.from), `${id}: a place before its first sector`);
  }
});

test("the ground targets' places are the world's target kinds", () => {
  const sectors = Array.from({ length: 12 }, (_, i) => i + 1).filter((s) => s >= PLANET_FROM);
  const kinds = new Set(sectors.flatMap((s) => targetKinds(s, true)));
  for (const id of ENCOUNTER_SECTIONS.find((s) => s.title === 'Ground').ids) {
    const target = encounterFacts(id).found.places.find((p) => p.includes('as a target'));
    assert.equal(Boolean(target), kinds.has(id), id);
    if (!target) continue;
    const first = sectors.find((s) => targetKinds(s, true).includes(id));
    assert.ok(encounterFacts(id).found.from <= first, id);
    if (first > encounterFacts(id).found.from) assert.ok(target.endsWith(`from sector ${first}`), id);
    assert.equal(target.includes('where creatures live'), !sectors.some((s) => targetKinds(s, false).includes(id)), id);
  }
});

test("the prose's numbers are the game's", () => {
  assert.equal(shareWords(0.25), 'a quarter');
  assert.equal(shareWords(0.5), 'half');
  assert.throws(() => shareWords(0.3));
  assert.match(encounterFacts('dart').description, new RegExp(`packs of ${countWords(DART_PACK)}`));
  assert.match(encounterFacts('needlefin').description, new RegExp(`one shoal of ${countWords(SHOAL_SIZE)}`));
  assert.match(encounterFacts('shielder').description, new RegExp(`take ${shareWords(WARD_FACTOR)} of the damage`));
});

test("an entry names its type's colour; ground targets have none", async () => {
  const { TYPE_COLORS } = await import('../src/gen/palettes.js');
  assert.equal(encounterFacts('dart').color, TYPE_COLORS.red);
  assert.equal(encounterFacts('shielder').color, TYPE_COLORS.green);
  assert.equal(encounterFacts('devilfish').color, TYPE_COLORS.gold);
  for (const id of ['flak', 'generator', 'hive', 'silo', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun']) assert.equal(encounterFacts(id).color, null, id);
});

test("the Storm Fort's entry names each of its attacks, says its hull is never closed to you, and how to meet each", () => {
  const { description, tip } = encounterFacts('stormfort');
  for (const said of [/darts on wires/, /lay gas/, /balls of lightning/, /live wall/, /surge/, /bubble/]) assert.match(description, said);
  for (const said of [/from anywhere/, /each great coil lost weakens the bubble/, /till it snaps/, /beyond it goes dead/, /over or under the surge/, /arcs cross it/]) assert.match(tip, said);
});

test("the ovarch's entry names the shapes of its acid and their rings, its shoals sent at you and its jets, and how to meet each", () => {
  const { description, tip } = encounterFacts('ovarch');
  assert.match(description, /ring where it will burst/);
  assert.match(description, /wall with a gap/);
  assert.match(description, /straight at you/);
  assert.match(description, /three straight jets/);
  assert.doesNotMatch(description, /stream|sprays/, 'the stream and the spray are gone');
  assert.match(tip, /[Rr]ead the rings/);
  assert.match(tip, /change course/i);
  assert.match(tip, /shoot/);
  assert.match(tip, /head-on/);
  assert.match(tip, /square/);
  assert.match(description, /ring of acid/);
  assert.match(description, /clings/);
  assert.match(tip, /straight away/);
  assert.match(tip, /rock/);
  assert.match(tip, /gap a dead gland leaves/);
  assert.doesNotMatch(tip, /get behind it/, 'the stream sweeps; there is no safe side to get to');
});

test("a boss's page says its hull hardens, how that shows, and where it seals; a page whose parts harden says from which sector; a ground defence's that it does; no other says anything of it", () => {
  const GROUND_HARDENS = /^From sector 4 it gives way more slowly the harder you hit it at once/;
  for (const id of ENCOUNTER_IDS) {
    const { staying, section, class: cls } = encounterFacts(id);
    const partly = id === 'sheath' || id.startsWith('destroyer') ? /From sector 4 its hull and its parts give way more slowly/ : /From sector 4 its parts give way more slowly the harder they are hit at once/, hard = ['barge', 'sheath', 'walkercore', 'divercore', 'fortcore', 'meridian', 'bastion', 'hiveark', 'crescent', 'vigil', 'bombard', 'destroyerhegemony', 'destroyercompact'].includes(id);
    if (hard) assert.match(staying, partly, id);
    else assert.doesNotMatch(staying ?? '', partly, id);
    if (section === 'Ground' && !hard) { assert.equal(GROUND_HARDENS.test(staying ?? ''), id in SIZES, id); continue; }
    if (section !== 'Bosses') { assert.equal(staying !== null, hard, id); continue; }
    assert.equal(staying.includes('never harden'), !hard && !ROLE_STATS[id].bodies, id);
    assert.match(staying, /hull hardens/, id);
    assert.match(staying, /Past sector 6 its own attacks hit harder/, id);
    assert.match(staying, cls === 'creature' ? /hide pales/ : /seams glow/, id);
    assert.match(staying, id === 'droneswarm' ? /At 50% of its hull it seals/ : id === 'prism' || id === 'greatgate' ? /^(?!.*it seals)/ : id === 'organ' ? /At 80% and again at 50% of its hull it seals/ : id === 'barge' ? /At 75%, 50% and again at 25% of its hull it seals/ : id === 'stormfort' ? /At 70% and again at 40% of its hull it seals/ : BOSS_FORMS[id] ? /At 65% and again at 30% of its hull it seals/ : /At 60% and again at 30% of its hull it seals/, id);
    assert.equal(staying.includes(`${SEAL_TIME} s`), id !== 'prism' && id !== 'greatgate', id); // (the Gate's marks open it, with no seal)
    assert.doesNotMatch(staying, /parts never harden/, `${id}: a part that never breaks passes its hits to the hull`);
  }
});

test('a boss lists its parts, each with its own weaknesses', () => {
  const parts = (id) => encounterFacts(id).parts.map((p) => p.role);
  assert.deepEqual(parts('carrier'), ['deckgun', 'hangar', 'bridge']);
  assert.deepEqual(parts('dreadnought'), ['broadside', 'slab', 'rack', 'turret', 'core']);
  assert.deepEqual(parts('devilfish'), ['rayhorn', 'raywing', 'raytail']);
  assert.deepEqual(parts('stormfort'), ['stormcoil', 'speargun']);
  assert.deepEqual(parts('organ').sort(), ['organbay', 'organgun', 'organsat']);
  assert.deepEqual(parts('ovarch'), ['plate', 'gland']);
  for (const id of ['carrier', 'dreadnought', 'arsenal', 'devilfish', 'stormfort', 'ovarch', 'maelstrom']) {
    for (const p of encounterFacts(id).parts) {
      assert.ok(p.name && p.description, `${id} ${p.role}`);
      assert.ok(p.weaknesses.length > 0, `${id} ${p.role}`);
    }
  }
  assert.equal(encounterFacts('stormfort').color, encounterFacts('devilfish').color, 'gold, as the other bosses');
  assert.equal(encounterFacts('ovarch').color, encounterFacts('devilfish').color);
  assert.deepEqual(encounterFacts('dart').parts, []);
});

test("the dreadnought's entry tells of its great guns, its missiles and its beam, and how to meet each", () => {
  const { description, tip } = encounterFacts('dreadnought');
  assert.match(description, /great guns/i);
  assert.match(description, /beam/i);
  assert.match(description, /missile/i);
  assert.match(tip, /boost/i);
  assert.match(tip, /flare/i);
  assert.match(tip, /slabs/i);
  assert.match(tip, /racks/i);
  const gun = encounterFacts('dreadnought').parts.find((p) => p.role === 'broadside');
  assert.equal(gun.name, 'Great gun');
  assert.match(gun.description, /side/i);
});

test("the carrier and the dreadnought are command ships; only the Meridian and the Bastion are capital ships", async () => {
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  for (const id of ['carrier', 'dreadnought']) {
    const { description } = encounterFacts(id);
    assert.match(description, /command ship/, id);
    assert.doesNotMatch(description, /capital/i, id);
  }
  for (const id of ['meridian', 'bastion']) assert.match(encounterFacts(id).description, /capital ship/, id);
});
