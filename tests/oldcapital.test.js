// The ship you left when you changed sides, met as an enemy, and the rival's scars (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// "What if you switch sides?"): it says it knows you and shows what you bought, all of it at work (tests/oldship.test.js), and with
// nothing bought it fights to the last bit as one nobody improved; the parts you broke of a rival's capital that went home stay burnt till it is destroyed, the war ends or you leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankWar, mergeWar, newWar, nextCampaign } from '../src/sim/campaign.js';
import { CAPITAL_PARTS } from '../src/sim/capitalparts.js';
import { AS_BUILT, foesOf, scarsAfter } from '../src/sim/capitalstate.js';
import { chooseSide, mergeProgress, startingProgress } from '../src/sim/progress.js';
import { createRun, endRun, sectorOptions } from '../src/sim/run.js';
import { RIVAL_LINES } from '../src/sim/voices/rivals.js';
import { switchCards } from '../src/ui/hangar.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { squadron } from './baykit.js';
import { breakPart, raidSector } from './capitalkit.js';

const LEVELS = { bays: 3, defences: 3, engines: 3, decks: 3 }, OWN = ['foundry', 'armour'];
/** A save that flew for the Hegemony, bought everything for its ship and left it with `broken`, and flies for `side` now. */
const left = ({ side = 'compact', broken = ['defences', 'decks'], scars } = {}) => {
  const p = startingProgress(1), war = newWar(3);
  if (scars) war.campaign.scars = scars;
  return { ...p, side, war, standing: { ...p.standing, hegemony: { points: 40 } }, capitals: { hegemony: { broken, levels: LEVELS, own: OWN } } };
};
const SCARS = { side: 'hegemony', broken: ['bays', 'engines'] };

test('a run knows the ships of the navies you flew for, what was bought and no more, and the scars of the rival of this campaign', () => {
  assert.deepEqual(foesOf(left()), { ships: { hegemony: { levels: LEVELS, own: OWN } }, scars: null }, 'not what of it is broken');
  assert.deepEqual(foesOf(left({ scars: SCARS })).scars, SCARS);
  assert.deepEqual(foesOf({ ...startingProgress(1), side: 'compact' }), { ships: {}, scars: null }, 'one you never flew for is a stranger');
  assert.deepEqual(foesOf(left({ side: 'hegemony' })).ships, {}, 'your own is no foe');
  assert.deepEqual(foesOf({ ...left(), capitals: {} }).ships, { hegemony: { levels: {}, own: [] } }, 'flown for, nothing bought: it knows you all the same');
});

/** Every number of the fight as it stands. */
function state(sim) {
  const of = (s) => [s.id, s.alive, ...s.flight.position, ...s.flight.quaternion, ...s.flight.velocity, s.dmg?.hull ?? s.hullBar?.hp ?? 0, s.dmg?.shield ?? 0];
  return JSON.stringify([sim.time, sim.score, sim.capitals.map((c) => [of(c), c.drive, c.guards.length, c.crew.length, c.parts.map((p) => [of(p), p.dmg.hullMax, p.radius])]), sim.enemies.map(of), sim.wing.map(of), of(sim.player)]);
}
const met = (progress) => ({ ...foesOf(progress) });

/** One you left with nothing bought for it. */
const bare = (more = {}) => met({ ...left({ scars: SCARS, ...more }), capitals: {} });

test('one you bought nothing for fights a battle to the last bit as any, scarred or not; only its look and its crew differ', () => {
  const plain = battleSector({ seed: 5 }), old = battleSector({ seed: 5, foes: bare() });
  for (let i = 0; i < 45; i++) {
    for (const sim of [plain, old]) fly(sim, 1);
    assert.equal(state(old), state(plain), `after ${i + 1} s`);
  }
  const a = capitalsOf(plain).theirs, b = capitalsOf(old).theirs;
  assert.deepEqual([a.improved, a.knows], [null, false]);
  assert.deepEqual([b.improved, b.knows], [{ levels: {}, own: [], dark: SCARS.broken, scars: SCARS.broken }, true]);
  assert.deepEqual([b.guards, b.crew], [[], []]);
});

test('a raid on it, the same; and one you improved shows and has all of it, whole, whatever was broken as you left', () => {
  const plain = raidSector(3, 8, 'hegemony'), old = raidSector(3, 8, 'hegemony', bare());
  for (let i = 0; i < 20; i++) {
    for (const sim of [plain, old]) fly(sim, 1);
    assert.equal(state(old), state(plain));
  }
  const paid = battleSector({ seed: 5, foes: met(left({ scars: SCARS })) });
  fly(paid, 12);
  const { theirs } = capitalsOf(paid);
  assert.deepEqual(theirs.improved, { levels: LEVELS, own: OWN, dark: SCARS.broken, scars: SCARS.broken });
  assert.equal(theirs.guards.filter((g) => g.solid).length, 4, 'broken as you left it, its defences are at work');
});

test('its crew say once on the radio that they know you, under its name, once you are out of your bay; a stranger\'s say nothing', () => {
  const said = (foes) => {
    const sim = battleSector({ seed: 5, foes }), out = [];
    fly(sim, 40, (e) => { if (e.type === 'callout' && e.what === 'capitalKnows') out.push([e, sim.opening, sim.time]); });
    return out;
  };
  const [[line, opening, at], ...more] = said(met(left()));
  assert.equal(more.length, 0);
  assert.deepEqual([line.side, line.foe, opening], ['hegemony', true, null]);
  assert.ok(RIVAL_LINES.capitalKnows.any.includes(line.text), line.text);
  assert.ok(at < 15, `${at}`);
  assert.deepEqual(said(met({ ...startingProgress(1), side: 'compact' })), []);
});

const DECKS = { side: 'hegemony', broken: ['decks'] };

test('what you broke of a rival\'s capital that went home stays burnt, more with each battle', () => {
  const sim = battleSector({ seed: 5 });
  fly(sim, 1);
  const { theirs } = capitalsOf(sim);
  assert.equal(sim.foeShip, theirs);
  assert.equal(scarsAfter(null, theirs), null, 'nothing broken');
  for (const p of theirs.parts) if (p.role === 'bay') p.alive = false;
  assert.deepEqual(scarsAfter(null, theirs), { side: 'hegemony', broken: ['bays'] });
  assert.deepEqual(scarsAfter(DECKS, theirs), { side: 'hegemony', broken: ['bays', 'decks'] });
  assert.deepEqual(scarsAfter(DECKS, squadron().foeShip), DECKS, 'a sector without it');
  assert.deepEqual(scarsAfter(DECKS, raidSector(3, 8, 'bloom').foeShip), DECKS, 'the Hive-ark is not in the war');
  const raid = raidSector(3, 8, 'hegemony');
  fly(raid, 8);
  for (const p of raid.capitals[0].parts) if (p.role === 'pdturret' || p.role === 'terracegun') breakPart(raid, p);
  assert.deepEqual(scarsAfter(null, raid.foeShip), { side: 'hegemony', broken: ['defences'] }, 'a raid you leave');
});

test('destroyed, in a battle or a raid, it leaves none, however long you stay; crippled and jumped away, it comes back burnt all over', () => {
  /** `sim` flown till its enemy capital has gone, `each` second handed on; the scars it leaves, from the moment `from` says and after. */
  const after = (sim, from, each = () => {}) => {
    const seen = new Set();
    for (let i = 0; i < 150 && sim.capitals.includes(sim.foeShip); i++) {
      each(sim);
      fly(sim, 1);
      if (from(sim.foeShip)) seen.add(JSON.stringify(scarsAfter(DECKS, sim.foeShip)));
    }
    assert.ok(!sim.capitals.includes(sim.foeShip), 'gone');
    seen.add(JSON.stringify(scarsAfter(DECKS, sim.foeShip)));
    return [...seen].map((s) => JSON.parse(s));
  };
  const battle = battleSector({ seed: 5 });
  fly(battle, 8);
  battle.foeShip.hullBar.hp = 1; // the next shell of yours has it
  assert.deepEqual(after(battle, (cap) => cap.hullBar.hp <= 0), [null], 'a battle won');
  /** Every part of a raided ship broken as it opens, its forge too if `finish`. */
  const raze = (finish) => (sim) => { for (const p of sim.foeShip.parts) if (p.alive && (finish || p.role !== 'forge')) breakPart(sim, p); };
  for (const [finish, left, from] of [[true, null, (cap) => cap.finishedBy], [false, { side: 'hegemony', broken: [...CAPITAL_PARTS] }, (cap) => cap.crippled]]) {
    const raid = raidSector(3, 8, 'hegemony');
    fly(raid, 8);
    assert.deepEqual(after(raid, from, raze(finish)), [left], finish ? 'a raid finished' : 'a raid whose finisher is missed');
  }
});

/** A run of `progress`'s that ends in a battle left with `role` broken of the rival's ship. */
function flown(progress) {
  const run = { ...createRun(5, [], 'wayfarer', progress.side, {}, 0, [], [], '', null, null, [], AS_BUILT, null, null, foesOf(progress)), battle: { rival: 'hegemony' } };
  assert.deepEqual(sectorOptions(run, {}).sector.foes, run.foes);
  const sim = battleSector({ seed: 5, foes: run.foes });
  fly(sim, 1);
  for (const p of capitalsOf(sim).theirs.parts) if (p.role === 'bay') p.alive = false;
  return endRun(run, sim, progress).progress;
}

test('the campaign keeps the scars; they go as you switch sides, and with the war', () => {
  const after = flown(left());
  assert.deepEqual(after.war.campaign.scars, { side: 'hegemony', broken: ['bays'] });
  assert.deepEqual(after.capitals.hegemony, left().capitals.hegemony, 'nothing done to it comes back to yours');
  assert.deepEqual(chooseSide(after, 'compact').war.campaign.scars, after.war.campaign.scars);
  for (const side of ['hegemony', 'bloom']) assert.ok(!('scars' in chooseSide(after, side).war.campaign), side);
  assert.equal(nextCampaign(after.war.campaign, []).scars, undefined);
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(after)), 1).war.campaign.scars, after.war.campaign.scars, 'saved');
  const run = { side: 'compact', sector: 3, seed: 1, war: { line: 0, squadron: [] } };
  assert.deepEqual(bankWar(after.war, run, {}).war.campaign.scars, after.war.campaign.scars, 'a run that knows nothing of them leaves them');
});

test('a save from before has no scars, and a bad one none', () => {
  const war = newWar(3), merged = (scars) => mergeWar({ ...war, campaign: { ...war.campaign, scars } }, 1).campaign;
  for (const bad of [undefined, null, 3, {}, { side: 'bloom', broken: ['bays'] }, { side: 'compact', broken: 'bays' }, { side: 'compact', broken: ['wings'] }]) assert.ok(!('scars' in merged(bad)));
  assert.deepEqual(merged({ side: 'compact', broken: ['decks', 'bays', 'bays', 'x'], more: 1 }).scars, { side: 'compact', broken: ['bays', 'decks'] });
});

test('the side screen says how the ship you leave waits, and that you will meet it', () => {
  const says = (progress) => Object.fromEntries(switchCards(progress).map((c) => [c.key, c.ship]));
  assert.deepEqual(says(left({ side: 'hegemony' })), {
    'side:compact': 'Your Bastion waits as you left it, two parts broken. You will meet it in battle, with everything you bought.',
    'side:hegemony': null,
    'side:bloom': 'Your Bastion waits as you left it, two parts broken.',
  });
  const compact = says({ ...startingProgress(1), side: 'compact' });
  assert.equal(compact['side:hegemony'], 'Your Meridian waits as you left it, whole. You will meet it in battle, with everything you bought.');
  assert.ok(says(left({ side: 'hegemony', broken: [...CAPITAL_PARTS] }))['side:compact'].includes('every part broken'));
  const ark = 'Your Hive-ark waits as you left it, whole.';
  assert.deepEqual(Object.values(says(left({ side: 'bloom' }))).sort(), [ark, ark, null].sort(), 'the Hive-ark waits too, and is not in the war');
});
