// Your outposts (src/sim/baseposts.js, and what of them is in base.js and baseattack.js): bought, broken, mended; gone for in one attack of two; what they do in a fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { OUTPOSTS, POST_FLOOR, POST_STRIP, onPost, outpostAt } from '../src/gen/baseplan.js';
import { POST_PRICES, breakAt, fall, fixAll, mergeBase, newBase, onDuty, sceneOf, tryAct, yardOn } from '../src/sim/base.js';
import { POST_BREAKS, attackCard, drawBroken, knownOf, postFor, settleAlone, worthTaking } from '../src/sim/baseattack.js';
import { POST_RAID, SOONER } from '../src/sim/baseposts.js';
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

test('bought each by itself, in any order, 5,000 each, and there is no second level to buy', () => {
  for (const order of [KEYS, KEYS.toReversed()]) {
    let base = newBase();
    for (const at of order) {
      const r = tryAct(base, { do: 'buy', at }, 5000);
      assert.deepEqual([r.ok, r.cost], [true, POST_PRICES[0]]);
      assert.deepEqual(tryAct(base, { do: 'buy', at }, 4990).why, { short: 10 });
      assert.deepEqual(tryAct(r.base, { do: 'buy', at }).why, { taken: true });
      assert.deepEqual(tryAct(r.base, { do: 'improve', at }).why, { most: true });
      base = r.base;
    }
    assert.deepEqual(base.posts, withPosts(newBase()).posts);
  }
  assert.equal(POST_PRICES[0], 5000);
  assert.equal(tryAct(newBase(), { do: 'buy', at: 'postsouthwest' }).ok, false);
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

test('one attack in two goes for one, the first whole one in an order drawn; a Radar station at II tells which', () => {
  const cards = Array.from({ length: 4000 }, (_, seed) => attackCard({ seed, k: 8, curve: 8, by: 'compact' }).fight), going = cards.filter((f) => f.posts);
  assert.ok(Math.abs(going.length / cards.length - 0.5) < 0.03);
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

test('skipped, it breaks 4 times in 10 in the place of one other thing, and nothing else of the attack is drawn anew', () => {
  let hit = 0, n = 0;
  for (let seed = 0; seed < 1500; seed++) {
    const { fight } = attackCard({ seed, k: 8, curve: 8, by: 'compact' }), bare = settleAlone(BASES.tenth, fight), got = settleAlone(withPosts(BASES.tenth), fight);
    assert.deepEqual(got, settleAlone(withPosts(BASES.tenth), fight));
    const broken = SIDES.filter((s) => got.base.posts[s].broken);
    assert.ok(broken.length <= 1 && (fight.posts || !broken.length));
    if (!broken.length) assert.deepEqual({ ...got.base, posts: {} }, bare.base);
    else assert.equal(got.broken, Math.max(1, bare.broken));
    if (fight.posts) { n++; hit += broken.length; }
  }
  assert.ok(Math.abs(hit / n - POST_BREAKS) < 0.05, `${hit / n}`);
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

test('on the map: four marks at its edge on their own bearings, what one does said before it is bought, what a hit costs after; no level that is not there', () => {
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
  assert.deepEqual([built.sub, built.then, built.buttons], ['Level I', '', []]);
  const hit = model(breakAt(withPosts(newBase()), 'postwest'), 'postwest').panel;
  assert.equal(hit.line, 'Broken. It does nothing till fixed.');
  assert.deepEqual(hit.buttons.map((b) => b.label), ['Fix']);
  assert.match(model(withPosts(newBase()), null, { foe: { by: 'compact', size: 'raid', drops: 3, post: 'west' } }).panel.line, /They will go for the west outpost\.$/);
});
