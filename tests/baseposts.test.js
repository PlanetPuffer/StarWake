// Your outposts (src/sim/baseposts.js, and what of them is in base.js and baseattack.js): bought, broken, mended; gone for in one attack of two; what they do in a fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LANDINGS, OUTPOSTS, POST_FLOOR, POST_STRIP, onPost, outpostAt } from '../src/gen/baseplan.js';
import { POST_PRICES, breakAt, fall, fixAll, mergeBase, newBase, onDuty, postLeft, sceneOf, tryAct, yardOn } from '../src/sim/base.js';
import { POST_BREAKS, attackCard, drawBroken, guardOf, knownOf, postFor, settleAlone, worthTaking } from '../src/sim/baseattack.js';
import { POST_RAID, SOONER } from '../src/sim/baseposts.js';
import { POST_KEEPS, POST_UP, padOf } from '../src/sim/baseships.js';
import { createRng } from '../src/core/rng.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { messageFor } from '../src/ui/messages.js';
import { VIEW, baseMapModel } from '../src/ui/basemodel.js';
import { startingProgress } from '../src/sim/progress.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, withPosts } from './basefightkit.js';

const SIDES = OUTPOSTS.map(({ id }) => id), KEYS = SIDES.map((s) => `post${s}`);
const typed = (events, type) => events.filter((e) => e.type === type);
/** `sim` flown on for `seconds` with you held at `at`. */
function fly(sim, seconds, { at = [0, 840, 0], until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(events); i++) {
    sim.player.flight.position.set(...at);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents().map((e) => ({ ...e, t: sim.time })));
    each();
  }
  return events;
}
const over = (side, along = 0, off = 0, high = 20) => { const o = outpostAt(side), [x, z] = onPost(o, along, POST_STRIP.off + off); return [x, o.top + POST_FLOOR + high, z]; };

test('bought each by itself, in any order, and improved a level at a time to IV: 5,000, 8,000, 14,000 and 24,000', () => {
  for (const order of [KEYS, KEYS.toReversed()]) {
    let base = newBase();
    for (const at of order) {
      const r = tryAct(base, { do: 'buy', at }, 5000);
      assert.deepEqual([r.ok, r.cost], [true, POST_PRICES[0]]);
      assert.deepEqual(tryAct(base, { do: 'buy', at }, 4990).why, { short: 10 });
      assert.deepEqual(tryAct(r.base, { do: 'buy', at }).why, { taken: true });
      base = r.base;
    }
    assert.deepEqual(base.posts, withPosts(newBase()).posts);
  }
  assert.deepEqual(POST_PRICES, [5000, 8000, 14000, 24000]);
  let one = withPosts(newBase(), ['east']);
  for (const [i, cost] of POST_PRICES.slice(1).entries()) {
    assert.deepEqual(tryAct(one, { do: 'improve', at: 'posteast' }, cost - 1).why, { short: 1 });
    const r = tryAct(one, { do: 'improve', at: 'posteast' }, cost);
    assert.deepEqual([r.ok, r.cost, r.base.posts], [true, cost, { east: { level: i + 2 } }]);
    one = r.base;
  }
  assert.deepEqual(tryAct(one, { do: 'improve', at: 'posteast' }).why, { most: true });
  assert.equal(tryAct(newBase(), { do: 'buy', at: 'postsouthwest' }).ok, false);
});

test('a hit breaks its top level alone: it works a level lower, and that level is mended for a quarter of its own price', () => {
  for (const [i, cost] of [1250, 2000, 3500, 6000].entries()) {
    const level = i + 1, base = withPosts(newBase(), ['west'], level), hit = breakAt(base, 'postwest');
    assert.deepEqual([postLeft(base, 'west'), postLeft(base, 'west', ['postwest']), postLeft(hit, 'west'), postLeft(base, 'east')], [level, i, i, 0]);
    const fix = tryAct(hit, { do: 'fix', at: 'postwest' });
    assert.deepEqual([fix.cost, fix.base.posts], [cost, base.posts]);
    assert.equal(tryAct(hit, { do: 'improve', at: 'postwest' }).ok, false);
    assert.deepEqual(mergeBase(JSON.parse(JSON.stringify(hit))).base, hit);
  }
});

test('broken it is mended for a quarter, an eighth after the fall, less with a Workshop, by the yard for nothing, and never salvaged', () => {
  const base = withPosts(newBase(), ['west']), hit = breakAt(base, 'postwest'), fix = (b) => tryAct(b, { do: 'fix', at: 'postwest' });
  assert.deepEqual(hit.posts, { west: { level: 1, broken: true } });
  assert.equal(fix(hit).cost, 1250);
  assert.deepEqual(fix(hit).base.posts, base.posts);
  assert.equal(fix(fall(base, 'compact', [])).cost, 625);
  assert.equal(fix({ ...hit, lots: { l1: { id: 'workshop', level: 3 } } }).cost, 875);
  assert.equal(tryAct(hit, { do: 'salvage', at: 'postwest' }).ok, false);
  assert.deepEqual(fixAll(hit).keys, ['postwest']);
  assert.deepEqual(yardOn({ ...hit, lots: { l1: { id: 'builders', level: 3 } } }).posts, base.posts);
  assert.equal(sceneOf({ ...hit, lots: { l1: { id: 'builders', level: 1 } } }).posts.west.mending, true);
  const alone = { ...newBase(), posts: base.posts };
  assert.deepEqual([worthTaking(newBase()), worthTaking(alone), worthTaking(breakAt(alone, 'postwest'))], [false, true, false]);
});

test('an old save has none, and what is wrong in one is left out', () => {
  const { posts, ...old } = newBase();
  assert.deepEqual(mergeBase(old).base, newBase());
  assert.deepEqual(mergeBase({ ...old, posts: { west: { level: 1, broken: 'fell' }, east: { level: 5 }, up: { level: 1 }, north: null } }).base.posts, { west: { level: 1, broken: 'fell' } });
  const base = withPosts(newBase());
  assert.deepEqual(mergeBase(JSON.parse(JSON.stringify(base))).base, base);
});

test('one attack on the ground in two goes for one, none in space, the first whole one in an order drawn; a Radar station at II tells which', () => {
  const cards = Array.from({ length: 4000 }, (_, seed) => attackCard({ seed, k: 8, curve: 8, by: 'compact' }).fight), going = cards.filter((f) => f.posts), ground = cards.filter((f) => f.kind === 'ground');
  assert.ok(Math.abs(going.length / ground.length - 0.5) < 0.03);
  assert.ok(going.every((f) => f.kind === 'ground') && ground.length < cards.length);
  for (const f of going) assert.deepEqual([...f.posts].sort(), [...SIDES].sort());
  for (const side of SIDES) assert.ok(Math.abs(going.filter((f) => f.posts[0] === side).length / going.length - 0.25) < 0.04, side);
  const base = withPosts(newBase()), [first, second] = going[0].posts;
  assert.equal(postFor(base, going[0].posts), first);
  assert.equal(postFor(breakAt(base, `post${first}`), going[0].posts), second);
  assert.equal(postFor(newBase(), going[0].posts), null);
  assert.equal(postFor(base, null), null);
  const radar = (level) => ({ ...base, lots: { l1: { id: 'radar', level } } });
  assert.deepEqual([knownOf(radar(1), going[0]).post, knownOf(radar(2), going[0]).post], [undefined, first]);
});

test('skipped, it breaks 4, 3, 2 or 1 times in 10 by its level, in the place of one other thing; at level I nothing else of the attack is drawn anew', () => {
  const often = [1, 2, 3, 4].map((level) => { let hit = 0, n = 0; for (let seed = 0; seed < 1500; seed++) { const base = withPosts(BASES.tenth, SIDES, level), { fight } = attackCard({ seed, k: 8, curve: 8, by: 'compact' }); if (fight.posts) { n++; hit += SIDES.filter((s) => settleAlone(base, fight).base.posts[s].broken).length; } } return hit / n; });
  often.forEach((p, i) => assert.ok(Math.abs(p - POST_BREAKS[i]) < 0.05, `${i + 1}: ${p}`));
  assert.deepEqual(POST_BREAKS, [0.4, 0.3, 0.2, 0.1]);
  for (let seed = 0; seed < 1500; seed++) {
    const { fight } = attackCard({ seed, k: 8, curve: 8, by: 'compact' }), bare = settleAlone(BASES.tenth, fight), got = settleAlone(withPosts(BASES.tenth), fight);
    assert.deepEqual(got, settleAlone(withPosts(BASES.tenth), fight));
    const broken = SIDES.filter((s) => got.base.posts[s].broken);
    assert.ok(broken.length <= 1 && (fight.posts || !broken.length));
    if (!broken.length) assert.deepEqual({ ...got.base, posts: {} }, bare.base);
    else assert.equal(got.broken, Math.max(1, bare.broken));
  }
  const guard = (level) => guardOf(withPosts(BASES.tenth, ['west', 'south'], level)) - guardOf(BASES.tenth);
  assert.deepEqual([1, 2, 3, 4].map(guard), [0, 4, 8, 12], 'two for each level above the first');
  assert.deepEqual(drawBroken(newBase(), 0, createRng(1), [], 'posteast'), ['posteast']);
});

test('in a fight one group goes for the outpost with the second wave, in the place of one that came for you: every raid on the base still comes', () => {
  const got = [null, ['west', 'north', 'east', 'south']].map((posts) => {
    const sim = baseSim({ base: withPosts(BASES.full), posts, seed: 3 }), raids = [];
    let far = 0;
    const seen = new Set(), events = fly(sim, 200, { each: () => { for (const e of sim.baseFight.fliers) if (e.raid && !seen.has(e.id)) { seen.add(e.id); if (e.raid.far) far++; else raids.push(e.raid.job); } } });
    return { raids: new Set(raids).size, far, events, sim };
  });
  assert.equal(got[0].far, 0);
  assert.equal(typed(got[0].events, 'postRaid').length, 0);
  assert.ok(got[1].far > 0);
  assert.equal(got[1].raids, got[0].raids);
  const [set] = typed(got[1].events, 'postRaid'), second = typed(got[1].events, 'waveNext')[0];
  assert.equal(typed(got[1].events, 'postRaid').length, 1);
  assert.equal(set.side, 'west');
  assert.ok(set.t > second.t);
  assert.match(messageFor(set).news.text, /^RAIDERS GOING FOR THE WEST OUTPOST$/);
});

test('it stands nine of their shells and breaks on the tenth, once; no other shot or shell touches it; the wreck is solid and gives nothing', () => {
  const sim = baseSim({ base: withPosts(BASES.start), posts: ['north'], quiet: true }), { posts, stands } = sim.baseFight, there = stands.posts.find((s) => s.stand.at === 'postnorth');
  const shell = (source) => sim.ordnance.spawn({ kind: 'shell', pos: there.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -60, 0), fall: 0, life: 2, damage: 60, blast: 20, owner: 'enemy', source, side: 'hegemony', size: 1.5 });
  const drop = (n, source) => { const events = []; for (let i = 0; i < n; i++) { shell(source); events.push(...fly(sim, 1)); } return events; };
  posts.came([{ id: 777, alive: true, raid: { far: true } }]);
  drop(12, 778);
  assert.equal(drop(POST_RAID.stands, 777).filter((e) => e.type === 'baseBroken').length, 0);
  assert.ok(there.alive);
  const [hit] = typed(drop(1, 777), 'baseBroken');
  assert.deepEqual([hit.at, hit.level], ['postnorth', 1]);
  assert.match(messageFor(hit).news.text, /^NORTH OUTPOST HIT · LEVEL I BROKEN$/);
  assert.equal(typed(drop(12, 777), 'baseBroken').length, 0);
  assert.deepEqual(sim.baseFight.broken, ['postnorth']);
  assert.ok(sim.baseFight.solid.some((s) => s.stand.at === 'postnorth'), 'its wreck');
  assert.ok(sim.standing.every((s) => s.stand.kind !== 'post'), 'never a target of theirs');
  sim.player.dmg.shield = 1;
  assert.equal(typed(fly(sim, 2, { at: over('north') }), 'postShield').length, 0);
  assert.equal(sim.baseFight.settle().base.posts.north.broken, true);
  assert.equal(sim.baseFight.settle().base.posts.south.broken, undefined);
});

test('the full shield: once an attack each, low along its strip, only when you are short of one, and never the hull', () => {
  const sim = baseSim({ base: withPosts(BASES.start), quiet: true }), { dmg } = sim.player, short = () => { dmg.shield = 1; dmg.hull = 50; };
  assert.equal(typed(fly(sim, 1, { at: over('west') }), 'postShield').length, 0, 'full already');
  assert.ok(sim.baseFight.posts.lit('west'));
  for (const at of [over('west', 0, 0, 60), over('west', 0, 45), over('west', 90)]) { short(); assert.equal(typed(fly(sim, 0.5, { at }), 'postShield').length, 0); }
  short();
  const [got] = typed(fly(sim, 0.5, { at: over('west', 40, -20, 30) }), 'postShield');
  assert.equal(got.side, 'west');
  assert.equal(dmg.shield, dmg.shieldMax);
  assert.ok(dmg.hull <= 50.5);
  assert.match(messageFor(got).news.text, /^SHIELD FULL$/);
  assert.ok(!sim.baseFight.posts.lit('west'));
  short();
  assert.equal(typed(fly(sim, 1, { at: over('west') }), 'postShield').length, 0, 'once');
  assert.equal(typed(fly(sim, 1, { at: over('south') }), 'postShield').length, 1, 'and each');
  const none = baseSim({ base: BASES.start, quiet: true });
  none.player.dmg.shield = 1;
  assert.equal(typed(fly(none, 1, { at: over('west') }), 'postShield').length, 0);
});

test('it tells of a landing on its own side 15 s before the dropship starts, the south one of the raids, and moves nothing that comes', () => {
  const all = [[], ['west', 'north', 'east'], SIDES].map((sides) => { const sim = baseSim({ base: withPosts(BASES.start, sides), seed: 5 }); return { sim, events: fly(sim, 60) }; });
  const starts = ({ events }) => typed(events, 'dropship').map((e) => e.t);
  assert.deepEqual(starts(all[1]), starts(all[0]));
  assert.deepEqual(starts(all[2]), starts(all[0]));
  assert.equal(all[0].events.filter((e) => ['landingSoon', 'raidSoon'].includes(e.type)).length, 0);
  const soon = typed(all[1].events, 'landingSoon');
  assert.equal(soon.length, starts(all[1]).length);
  assert.ok(Math.abs(starts(all[1])[0] - soon[0].t - SOONER.landing) < 0.1);
  assert.match(messageFor(soon[0]).news.text, /^LANDING IN THE (NORTH|EAST|WEST|NORTH-EAST|NORTH-WEST)$/);
  assert.equal(typed(all[1].events, 'raidSoon').length, 0);
  assert.equal(typed(all[2].events, 'raidSoon')[0].at, 'tower');
  assert.match(messageFor(typed(all[2].events, 'raidSoon')[0]).news.text, /^RAIDERS FOR THE TOWER$/);
  const west = baseSim({ base: withPosts(BASES.start, ['west']), seed: 5 }), said = typed(fly(west, 60), 'landingSoon');
  assert.ok(said.every((e) => e.from.includes('west')) && said.length < soon.length);
});

/** `side`'s outpost broken in `sim` by the shells of a raid at it. */
function hitAt(sim, side) {
  const { posts, stands } = sim.baseFight;
  posts.raid();
  posts.came([{ id: 777, alive: true, raid: { far: true } }]);
  for (let i = 0; i <= POST_RAID.stands; i++) posts.burst(stands.posts.find((s) => s.stand.at === `post${side}`).flight.position, 777);
}

test('broken, it tells of nothing more that comes', () => {
  for (const [side, says] of [['west', 'landingSoon'], ['south', 'raidSoon']]) {
    const [whole, broken] = [false, true].map((hit) => { const sim = baseSim({ base: withPosts(BASES.full, [side]), posts: [side], seed: 2 }); if (hit) hitAt(sim, side); return typed(fly(sim, 130), says).length; });
    assert.ok(whole > 0, `${side}: ${whole}`);
    assert.equal(broken, 0, side);
  }
});

test('a raid on the base is told of 10 s before it comes, after a breath too, and never long before', () => {
  const ahead = [];
  for (const [size, seed] of [['assault', 1], ['assault', 4], ['siege', 4], ['siege', 13]]) {
    const sim = baseSim({ base: withPosts(BASES.full), posts: ['west'], size, seed }), seen = new Set(), came = [];
    const events = fly(sim, 300, { until: () => sim.baseFight.over !== null, each: () => {
      const raid = sim.baseFight.fliers.filter((f) => f.raid && !f.raid.far && !seen.has(f.id));
      if (raid.length) came.push(sim.time);
      for (const f of raid) seen.add(f.id);
    } });
    for (const { t } of typed(events, 'raidSoon')) { const at = came.find((c) => c >= t); if (at || sim.time > t + SOONER.raid + 6) ahead.push([size, seed, t, at - t]); }
  }
  const later = ahead.filter(([, , t]) => t > 1); // (the first comes 3 s into the attack)
  assert.ok(later.length > 6, `${later.length}`);
  for (const [size, seed, t, by] of later) assert.ok(by > SOONER.raid - 0.1 && by < SOONER.raid + 6, `${size} ${seed}: told at ${t}, ${by} s before`);
});

test('each ground told of is marked till its own dropship is down', () => {
  const sim = baseSim({ base: withPosts(BASES.start), size: 'siege', seed: 1 }), { landings, posts } = sim.baseFight, marked = () => posts.marks.filter((m) => m.what === 'landing');
  let most = 0;
  fly(sim, 200, { until: () => sim.baseFight.over !== null, each: () => {
    if (sim.baseFight.over !== null) return;
    const gliding = landings.filter((k) => k.phase === 'glide' && k.ship.alive).length;
    assert.ok(marked().length >= gliding && marked().length <= gliding + 1, `${marked().length} marks, ${gliding} gliding at ${sim.time}`);
    most = Math.max(most, marked().length);
  } });
  assert.ok(most > 1, `${most}`);
});

test('the radar: the ground told of, and the outpost that is gone for held in at its rim till it is over', () => {
  const sim = baseSim({ base: withPosts(BASES.start), posts: ['west'], quiet: true }), me = { position: new Vector3(500, 300, 0), quaternion: sim.player.flight.quaternion }, out = createBlips();
  const shown = () => out.slice(0, radarBlips(sim, me, [], out)).filter((b) => b.pinned);
  assert.equal(shown().length, 0);
  sim.baseFight.posts.raid();
  assert.equal(shown().length, 1);
  assert.ok(Math.abs(Math.hypot(shown()[0].x, shown()[0].y) - 1) < 0.01);
  sim.baseFight.posts.over();
  assert.equal(shown().length, 0);
});

test('left before it is settled it breaks as often as one nobody guards; won, it holds', () => {
  let hit = 0;
  const N = 60;
  for (let seed = 1; seed <= N; seed++) {
    const sim = baseSim({ base: withPosts(BASES.start), posts: ['east'], seed });
    sim.step(DT, controls(sim));
    const { base } = sim.baseFight.settle();
    if (base.posts.east.broken) hit++;
    assert.ok(!base.posts.west.broken);
  }
  assert.ok(hit > N * 0.2 && hit < N * 0.6, `${hit}`);
  const sim = baseSim({ base: withPosts(BASES.start), posts: ['east'] });
  fly(sim, 400, { until: () => sim.baseFight.over !== null, each: () => { for (const e of sim.baseFight.fliers) if (e.raid?.far) e.raid.wait = 9; for (const k of sim.baseFight.landings) if (k.ship.alive) k.ship.dmg.hull = 0.01, sim.projectiles.spawn({ pos: k.ship.flight.position.clone().setY(k.ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, owner: 'player' }); for (const v of sim.baseFight.vehicles) sim.projectiles.spawn({ pos: v.ship.flight.position.clone().setY(v.ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, owner: 'player' }); } });
  assert.equal(sim.baseFight.over, 'won');
  assert.ok(!sim.baseFight.settle().base.posts.east.broken);
  assert.equal(onDuty(sim.baseFight.settle().base).length, 0);
});

test('on the map: four marks at its edge on their own bearings, what one does said before it is bought, what a hit costs after, and what the next level adds', () => {
  const model = (base, pick, more = {}) => baseMapModel({ ...startingProgress(1), credits: 6000, base }, { pick }, more), posts = model(newBase(), null).places.filter((p) => p.kind === 'post');
  assert.deepEqual(posts.map((p) => p.at), KEYS);
  for (const [i, p] of posts.entries()) {
    const x = VIEW[0] + p.x * VIEW[2], z = VIEW[1] + p.y * VIEW[3], o = OUTPOSTS[i];
    assert.ok(p.x > 0.01 && p.x < 0.99 && p.y > 0.01 && p.y < 0.98);
    assert.ok(Math.abs(Math.atan2(z, x) - Math.atan2(o.z, o.x)) < 1e-6, p.at);
    assert.equal(p.label, `${o.id[0].toUpperCase()}${o.id.slice(1)} outpost, not built`);
  }
  const bare = model(newBase(), 'postwest').panel;
  assert.deepEqual([bare.title, bare.sub, bare.buttons.map((b) => b.label)], ['West outpost', 'Not built', ['Build']]);
  assert.match(bare.then, /landings.*sooner.*full shield/);
  assert.match(model(newBase(), 'postsouth').panel.then, /raids sooner/);
  const built = model(withPosts(newBase()), 'postwest').panel;
  assert.match(built.line, /full shield.* Hit, 1,250 to fix\.$/);
  assert.deepEqual([built.sub, built.hits, built.then, built.buttons.map((b) => b.label)], ['Level I', null, 'Level II: two flak guns.', ['Improve']]);
  const [, , three, four] = [1, 2, 3, 4].map((level) => model(withPosts(newBase(), SIDES, level), 'postwest').panel);
  assert.deepEqual([three.sub, three.hits.words, three.then], ['Level III', 'HITS AIR', 'Level IV: a second flak battery and a second, better ship.']);
  assert.match(three.line, / Two flak guns, a flak battery, a ship\. Hit, 3,500 to fix\.$/);
  assert.deepEqual([four.then, four.buttons], ['At its best.', []]);
  const lost = [2, 3].map((level) => model(breakAt(withPosts(newBase(), SIDES, level), 'postwest'), 'postwest').panel);
  assert.deepEqual(lost.map((p) => [p.line, p.hits?.words]), [['Level II broken. Works as level I.', undefined], ['Level III broken. Works as level II.', 'HITS AIR']]);
  const hit = model(breakAt(withPosts(newBase()), 'postwest'), 'postwest').panel;
  assert.equal(hit.line, 'Broken. It does nothing till fixed.');
  assert.deepEqual(hit.buttons.map((b) => b.label), ['Fix']);
  assert.match(model(withPosts(newBase()), null, { foe: { by: 'compact', size: 'raid', drops: 3, post: 'west' } }).panel.line, /They will go for the west outpost\.$/);
});

// ---------- what it shoots with, and its ships ----------

const near = (o, far = 0, up = 80) => new Vector3(o.x + far, o.top + POST_FLOOR + up, o.z);
/** One of theirs, `role`, made at `at` and never worn down. */
function foeAt(sim, at, role = 'gunboat') {
  const [e] = sim.spawnGroup(role, at, 1, undefined, undefined, { side: 'hegemony' });
  e.dmg.hull = e.dmg.hullMax = 1e7;
  return e;
}

test('from level II it has guns of its own, two flak guns, then one flak battery, then two; they are none of the base\'s', () => {
  for (const [level, roles] of [[1, []], [2, ['flak', 'flak']], [3, ['flak', 'flak', 'flakbattery']], [4, ['flak', 'flak', 'flakbattery', 'flakbattery']]]) {
    const sim = baseSim({ base: withPosts(BASES.start, ['west'], level), quiet: true }), fight = sim.baseFight;
    assert.deepEqual(fight.postGuns.all.map(({ ship }) => ship.role), roles);
    assert.equal(fight.guns.guns.length, 2);
    const wreck = baseSim({ base: breakAt(withPosts(BASES.start, ['west'], level), 'postwest'), quiet: true }).baseFight;
    assert.equal(wreck.postGuns.all.length, Math.max(0, roles.length - (level === 2 ? 2 : 1)), 'without its top level');
  }
});

test('its guns sleep, no part of the fight, till an enemy flies near, and each hits what flies and nothing on the ground', () => {
  const o = outpostAt('west'), sim = baseSim({ base: withPosts(BASES.start, SIDES, 4), quiet: true }), { postGuns } = sim.baseFight;
  fly(sim, 2);
  assert.deepEqual([postGuns.all.length, postGuns.awake.length], [16, 0]);
  assert.ok(postGuns.all.every(({ ship }) => !sim.enemies.includes(ship)));
  const [{ ship: tank }] = sim.baseFight.driven.setDown('west', { x: o.x + 150, z: o.z });
  fly(sim, 3);
  assert.equal(postGuns.awake.length, 0, 'nor for what drives');
  const blips = createBlips(), squares = () => blips.slice(0, radarBlips(sim, { position: near(o, 0, 60), quaternion: sim.player.flight.quaternion }, [], blips)).filter((b) => b.shape === 'square').length, before = squares();
  assert.ok(before > 0, 'what drives there is on it');
  const e = foeAt(sim, near(o, 200, 160)), shot = new Set();
  const hits = fly(sim, 14, { each: () => { e.flight.position.copy(near(o, 200, 160)); for (const { ship } of postGuns.awake) { assert.ok(ship.ai.quarry === null || ship.ai.quarry === e); if (ship.ai.quarry) shot.add(ship.id); } } }).filter((ev) => ev.type === 'hit' && ev.targetId === e.id);
  assert.equal(postGuns.awake.length, 4, 'that outpost\'s alone');
  assert.equal(squares(), before, 'no square comes on the radar with them');
  assert.equal(shot.size, 4);
  assert.ok(e.dmg.hull + e.dmg.shield < 1e7 + e.dmg.shieldMax - 20, `they hurt it (${hits.length})`);
  assert.equal(tank.dmg.hull, tank.dmg.hullMax);
  e.alive = false;
  fly(sim, 3);
  assert.equal(postGuns.awake.length, 0, 'and sleep again');
});

test('its guns are no mark of theirs and nothing hurts them: they go with the level they came with', () => {
  const sim = baseSim({ base: withPosts(BASES.start, ['north'], 3), posts: ['north'], quiet: true }), { postGuns, stands } = sim.baseFight, o = outpostAt('north');
  const e = foeAt(sim, near(o, 120, 60), 'strafer');
  sim.player.flight.position.set(900, 840, 900);
  fly(sim, 6, { at: [900, 840, 900], each: () => { assert.ok(!e.ai.quarry?.ofPost); e.flight.position.copy(near(o, 120, 60)); } });
  const guns = postGuns.all.map(({ ship }) => ship);
  for (const g of guns) sim.ordnance.spawn({ kind: 'shell', pos: g.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -60, 0), fall: 0, life: 2, damage: 1e6, blast: 40, owner: 'enemy', source: 999, side: 'hegemony', size: 1.5 });
  fly(sim, 2);
  assert.ok(guns.every((g) => g.alive && g.dmg.hull === g.dmg.hullMax));
  sim.baseFight.posts.came([{ id: 777, alive: true, raid: { far: true } }]);
  const there = stands.posts[0].flight.position, broke = [];
  for (let i = 0; i <= POST_RAID.stands; i++) {
    sim.ordnance.spawn({ kind: 'shell', pos: there.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -60, 0), fall: 0, life: 2, damage: 60, blast: 20, owner: 'enemy', source: 777, side: 'hegemony', size: 1.5 });
    broke.push(...typed(fly(sim, 1), 'baseBroken'));
  }
  assert.match(messageFor(broke[0]).news.text, /^NORTH OUTPOST HIT · LEVEL III BROKEN$/);
  assert.deepEqual(guns.map((g) => g.alive), [true, true, false]);
  assert.deepEqual(postGuns.all.map(({ ship }) => ship.role), ['flak', 'flak']);
  assert.equal(sim.baseFight.posts.lit('north'), true);
  sim.player.dmg.shield = 1;
  assert.equal(typed(fly(sim, 2, { at: over('north') }), 'postShield').length, 1, 'what is under it works on');
});

/** An attack on `base` as its first dropship is on its way. */
function begun(base) {
  const sim = baseSim({ base, seed: 3 });
  fly(sim, 21);
  return sim;
}
const ofPosts = (sim) => sim.baseFight.ships.ships.filter((w) => w.home && w.alive);

test('its ships rise as the first dropship sets out: one from each outpost, the nearest to it first, never past four, and the next as one falls', () => {
  const sim = baseSim({ base: withPosts(BASES.start, SIDES, 4), seed: 3 });
  assert.equal(ofPosts(sim).length, 0);
  assert.ok(SIDES.every((side) => sim.baseFight.ships.stands[padOf(side, 0)] && sim.baseFight.ships.stands[padOf(side, 1)]));
  const lifts = typed(fly(sim, 30, { each: () => assert.ok(ofPosts(sim).length <= POST_UP) }), 'postLift');
  const { x, z } = LANDINGS.find(({ id }) => id === sim.baseFight.landings[0].on.id), off = (side) => Math.hypot(outpostAt(side).x - x, outpostAt(side).z - z);
  assert.deepEqual(lifts.map((e) => e.side), SIDES.toSorted((a, b) => off(a) - off(b)));
  assert.ok(ofPosts(sim).every((w) => w.role !== 'gunship' && !sim.baseFight.ships.stands[padOf(lifts[0].side, 0)] && sim.baseFight.ships.stands[padOf(lifts[0].side, 1)]));
  ofPosts(sim)[0].alive = false;
  const next = typed(fly(sim, 2, { each: () => assert.ok(ofPosts(sim).length <= POST_UP) }), 'postLift');
  assert.deepEqual([next.length, next[0].side], [1, lifts[0].side]);
  assert.deepEqual(sim.baseFight.broken.filter((at) => at.startsWith('ship')), [], 'one lost costs nothing');
  const two = begun(withPosts(BASES.start, ['west', 'south'], 4));
  assert.equal(ofPosts(two).length, 4, 'both of two outposts');
  assert.equal(ofPosts(begun(withPosts(BASES.start, SIDES, 2))).length, 0);
  assert.equal(ofPosts(begun(withPosts(BASES.start, ['west'], 3))).length, 1);
});

test('one rises straight up and leaves along its strip, no step of it a leap, and none waits on a pad whose level is burnt', () => {
  const sim = baseSim({ base: withPosts(BASES.start, ['east'], 4), seed: 3 }), at = new Map();
  let steps = 0, high = Infinity;
  fly(sim, 30, { each: () => { for (const w of ofPosts(sim)) { const p = w.flight.position; if (at.has(w.id)) { assert.ok(p.distanceTo(at.get(w.id)) < 3, `${p.distanceTo(at.get(w.id))}`); steps++; } at.set(w.id, p.clone()); if (w.taxi) high = Math.min(high, p.y); } } });
  assert.ok(steps > 100);
  assert.ok(high >= outpostAt('east').top + POST_FLOOR);
  const other = baseSim({ base: withPosts(BASES.start, ['east'], 4), seed: 3 });
  other.baseFight.stands.posts[0].alive = false;
  fly(other, 1);
  assert.deepEqual([other.baseFight.ships.stands[padOf('east', 0)], other.baseFight.ships.stands[padOf('east', 1)]], [true, false]);
  fly(other, 25);
  assert.equal(ofPosts(other).length, 1);
});

test('an outpost\'s gun does nothing to a dropship you have not hit, and what the base\'s own do to one you have', () => {
  const sim = baseSim({ base: withPosts(BASES.start, ['west'], 4), quiet: true }), { baseFight: fight } = sim, [{ ship: gun }] = fight.postGuns.all, own = fight.guns.guns[0].ship, drop = { ofLanding: true, spottedAt: -Infinity }, flier = {};
  assert.equal(fight.takes(drop, gun.id), 0);
  assert.ok(fight.takes(drop, own.id) > 0);
  fight.mark(drop);
  assert.ok(fight.takes(drop, gun.id) > 0);
  assert.equal(fight.takes(drop, gun.id), fight.takes(drop, own.id));
  assert.equal(fight.takes(flier, gun.id), 1);
});

test('its ships go for nobody past 450 of their outpost, so for none over the town or at a landing ground, and circle it when there is nobody', () => {
  const o = outpostAt('west'), sim = baseSim({ base: withPosts(BASES.start, ['west'], 3), quiet: true }), e = foeAt(sim, near(o, 300, 120));
  sim.baseFight.landings.push({ on: { id: 'west' }, ship: { alive: false }, phase: 'down', squad: [] });
  const [w] = (fly(sim, 9, { each: () => e.flight.position.copy(near(o, 300, 120)) }), ofPosts(sim));
  assert.equal(w.mind.foe, e);
  assert.ok(e.dmg.hull < 1e7 || e.dmg.shield < e.dmg.shieldMax);
  const beyond = near(o, 520, 160);
  fly(sim, 12, { each: () => { e.flight.position.copy(beyond); assert.notEqual(sim.time > 9.1 && w.mind.foe, e); } });
  fly(sim, 20, { each: () => { e.flight.position.set(-250, 420, 0); assert.equal(w.mind.foe, null); assert.ok(Math.hypot(w.flight.position.x - o.x, w.flight.position.z - o.z) < 480); } });
  for (const p of OUTPOSTS) for (const g of LANDINGS) assert.ok(Math.hypot(p.x - g.x, p.z - g.z) > POST_KEEPS + 50, `${g.id} is out of reach of the ${p.id}`);
});
