// The pod a downed mate leaves and the shuttle that fetches it (the hangar command design, §2): where a pod is left and
// where none is, the shuttle out and back, shot down either way, its price and refusals, and what the bank makes of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/sim/run.js';
import { bankWar } from '../src/sim/campaign.js';
import { hiresFor } from '../src/sim/squadron.js';
import { rankPerks } from '../src/sim/ranks.js';
import { startingProgress } from '../src/sim/progress.js';
import { SHUTTLE_PRICE, bayModel, fetchAboard, fetchPrice, landingFactor } from '../src/sim/landing.js';
import { LIFT_AFTER } from '../src/sim/bayorders.js';
import { Vector3 } from 'three';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { rosterRows } from '../src/ui/hud.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { DT } from './simkit.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { bank, battle, bombed, calm, land, send, squadron, toHire, typed, unshield } from './baykit.js';

const mateOf = (sim) => sim.wing.find((w) => w.alive && w.mate);
/** Mate `w` shot down by an enemy's bolt of `damage` (their shield gone): the events of the step it lands in. */
function shoot(sim, w, damage) {
  w.dmg.shield = 0;
  const source = sim.enemies.find((e) => e.alive && !e.friendly) ?? sim.spawnEnemy('dart', sim.player.flight.position.clone().addScalar(900));
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  return calm(sim, DT);
}
/** `w` burned: down by a last small blow. */
function burn(sim, w) {
  w.dmg.hull = 1;
  return shoot(sim, w, 3);
}
/** `w` burned `away` off your capital's side, everybody of the enemy stunned. */
function burnAt(sim, w, away = 260) {
  hullPoint(sim.home.cap, new Vector3(away, 40, 0), w.flight.position);
  w.flight.velocity.set(0, 0, -30);
  return burn(sim, w);
}
const shuttleOf = (sim) => sim.freighters.find((f) => f.shuttle);
const rowOf = (sim, id) => sim.homeStatus().rows.find((r) => r.id === id);

test('a mate whose ship burned leaves a pod where they fell; one broken up, an anonymous wingman and no capital leave none', () => {
  const sim = squadron({ wing: 3, mates: 2 }), [a, b] = sim.wing.filter((w) => w.mate), plain = sim.wing.find((w) => !w.mate), at = a.flight.position.clone();
  const events = burn(sim, a);
  assert.equal(sim.pods.length, 1);
  assert.equal(sim.pods[0].callsign, a.callsign);
  assert.ok(sim.pods[0].pos.distanceTo(at) < 5);
  const [down] = typed(events, 'wingDown');
  assert.match(messageFor(down, sim, createBoard()).news.text, new RegExp(`^${a.callsign} DOWN · .* · POD ADRIFT$`));
  shoot(sim, b, 1e6);
  assert.equal(sim.pilotLog[b.mate.id].downed.how, 'brokeUp');
  burn(sim, plain);
  assert.equal(sim.pods.length, 1);
  const none = squadron({ wing: 2, mates: 2 });
  none.home = null;
  burn(none, mateOf(none));
  assert.equal(none.pods.length, 0, 'nobody to fetch it');
});

test('your capital fallen, a mate leaves no pod and the ones adrift are gone from view', () => {
  const sim = battle({ mates: 2 }), [a, b] = sim.wing.filter((w) => w.mate);
  burn(sim, a);
  assert.equal(sim.pods[0].state, 'adrift');
  sim.home.cap.core = true;
  assert.equal(sim.homeStatus(), null);
  const [down] = typed(burn(sim, b), 'wingDown');
  assert.ok(!down.pod);
  assert.deepEqual(sim.pods.map((p) => p.state), ['lost']);
});

test('a pod from past the arena\'s edge drifts inside it, where the shuttle can go', () => {
  for (const [make, arena] of [[() => squadron({ wing: 2, mates: 1 }), ARENA_RADIUS], [() => battle({ mates: 1 }), BATTLE_ARENA_RADIUS]]) {
    const sim = make(), w = mateOf(sim);
    w.flight.position.set(0, 0, arena + 250);
    burn(sim, w);
    assert.ok(sim.pods[0].pos.length() < arena, `${sim.pods[0].pos.length()} of ${arena}`);
    land(sim);
    assert.ok(sim.fetchPod(w.id, 470));
    for (let i = 0; i < 240 && sim.pods[0].state !== 'home'; i++) calm(sim, 1);
    assert.equal(sim.pods[0].state, 'home');
  }
});

test('what the pod and its shuttle say is among the events the world lists', () => {
  for (const type of ['podAboard', 'podFetched', 'shuttleLost']) assert.ok(EVENT_TYPES.includes(type), type);
});

test('a mate lost aboard a bay that is destroyed leaves no pod', () => {
  const sim = battle({ mates: 1 }), w = mateOf(sim);
  unshield(sim, sim.home.cap);
  land(sim);
  assert.ok(sim.callHome(w.id));
  for (let i = 0; i < 60 && sim.home.stowed.length === 0; i++) calm(sim, 1);
  const part = sim.home.cap.parts.find((p) => p.role === 'bay' && p.mount.bay === sim.home.stowed[0].bay), events = [];
  for (let i = 0; i < 5 && part.alive; i++) events.push(...bombed(sim, part));
  assert.equal(typed(events, 'wingDown').length, 1);
  assert.equal(sim.pilotLog[w.mate.id].downed.how, 'burned');
  assert.equal(sim.pods.length, 0);
});

test('the shuttle flies out to the pod and back: their pilot lives, and trusts you more', () => {
  for (const make of [() => squadron({ wing: 2, mates: 1 }), () => battle({ mates: 1 }), () => squadron({ side: 'hegemony', wing: 2, mates: 1 })]) {
    const sim = make(), w = mateOf(sim);
    burnAt(sim, w);
    land(sim);
    assert.deepEqual([rowOf(sim, w.id).state, rowOf(sim, w.id).act], ['pod adrift', 'fetch']);
    const placed = sim.orderStatus().placed, wing = sim.wing.length;
    assert.ok(sim.fetchPod(w.id, 470));
    assert.equal(sim.fetchPod(w.id, 470), false, 'one goes at a time');
    assert.deepEqual([rowOf(sim, w.id).state, rowOf(sim, w.id).act], ['fetching', null]);
    assert.equal(sim.orderStatus().placed, placed, 'none of the three orders');
    const events = calm(sim, LIFT_AFTER + 0.1), f = shuttleOf(sim);
    assert.ok(f, 'lifted off');
    const plain = sim.wing.find((x) => !x.mate);
    if (plain) assert.deepEqual([f.dmg.hullMax, f.dmg.shieldMax], [plain.dmg.hullMax, plain.dmg.shieldMax], "a plain wingman's hull"); // a battle's wing is all mates
    assert.equal(f.plan.guns.length, 0, 'no guns');
    assert.equal(sim.wing.length, wing, 'and no place in the wing');
    assert.equal(rosterRows(sim).at(-1).callsign, 'SHUTTLE');
    assert.equal(typed(events, 'orderAway')[0].order, 'shuttle');
    for (let i = 0; i < 120 && sim.pods[0].state !== 'home'; i++) calm(sim, 1, events);
    assert.equal(typed(events, 'podAboard').length, 1);
    const [home] = typed(events, 'podFetched');
    assert.equal(messageFor(home, sim, createBoard()).news.text, `POD FETCHED · ${w.callsign} LIVES`);
    assert.equal(shuttleOf(sim), undefined, 'aboard again');
    assert.equal(sim.pilotLog[w.mate.id].downed.fetched, true);
    assert.equal(sim.pilotLog[w.mate.id].trust, w.mate.trust + 1);
    if (sim.homeStatus()) assert.deepEqual([rowOf(sim, w.id).state, rowOf(sim, w.id).act], ['safe', null]);
  }
});

test('shot down on its way out the money is gone and the pod still drifts, for another; on its way home the pod goes too', () => {
  const sim = squadron({ wing: 2, mates: 1 }), w = mateOf(sim);
  burnAt(sim, w, 700);
  land(sim);
  const kill = () => {
    const f = shuttleOf(sim), source = sim.spawnEnemy('dart', sim.player.flight.position.clone().addScalar(900));
    sim.projectiles.spawn({ pos: f.flight.position.clone(), vel: f.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
    return calm(sim, DT);
  };
  assert.ok(sim.fetchPod(w.id, 470));
  calm(sim, 6);
  let events = kill();
  assert.equal(messageFor(typed(events, 'shuttleLost')[0], sim, createBoard()).news.text, 'SHUTTLE LOST');
  assert.equal(typed(events, 'orderRefunded').length, 0);
  assert.equal(sim.wingLost, 1, 'no wingman of yours');
  assert.equal(rowOf(sim, w.id).act, 'fetch');
  assert.ok(sim.fetchPod(w.id, 470));
  for (let i = 0; i < 60 && sim.pods[0].state !== 'aboard'; i++) calm(sim, 1);
  events = kill();
  assert.equal(typed(events, 'shuttleLost')[0].had, true);
  assert.deepEqual([rowOf(sim, w.id).state, rowOf(sim, w.id).act], ['down', null]);
  assert.equal(sim.fetchPod(w.id, 470), false);
  assert.equal(sim.pilotLog[w.mate.id].downed.fetched, undefined, 'the roll stands');
});

test('its price climbs with the sector and never with the orders; short of it, and with no pod, it is refused', () => {
  const sim = squadron({ wing: 2, mates: 1 }), w = mateOf(sim);
  burnAt(sim, w);
  land(sim);
  const [run, progress] = bank(sim), price = fetchPrice(sim);
  assert.equal(price, Math.round((SHUTTLE_PRICE * landingFactor(8, 1) * (1 - sim.ship.perks.aboard)) / 10) * 10);
  send(sim, 'fighters');
  assert.equal(fetchPrice(sim), price);
  const row = (progress) => bayModel(run, sim, progress).home.rows.find((r) => r.id === w.id);
  assert.deepEqual([row(progress).price, row(progress).disabled], [String(price), false]);
  assert.deepEqual([row({ ...progress, credits: 0 }).price, row({ ...progress, credits: 0 }).disabled], [`${price}, short`, true]);
  assert.deepEqual(fetchAboard(run, sim, { ...progress, credits: 0 }, w.id), { ok: false, reason: 'credits' });
  assert.deepEqual(fetchAboard(run, sim, progress, -5), { ok: false, reason: 'late' });
  const r = fetchAboard(run, sim, progress, w.id);
  assert.equal(r.run.spent - run.spent, price);
});

test('still inside as its bay goes the shuttle is refunded and the pod drifts on; its own bay gone, it makes for another', () => {
  const sim = battle({ mates: 1 }), w = mateOf(sim), cap = sim.home.cap;
  burnAt(sim, w);
  unshield(sim, cap);
  land(sim);
  const bay = cap.plan.bays.indexOf(sim.player.landing.bay);
  const blow = (i) => {
    const part = cap.parts.find((p) => p.role === 'bay' && p.mount.bay === i), events = [];
    for (let k = 0; k < 8 && part.alive; k++) events.push(...bombed(sim, part));
    assert.equal(part.alive, false);
    return calm(sim, 0.5, events);
  };
  assert.ok(sim.fetchPod(w.id, 470));
  assert.deepEqual(typed(blow(bay), 'orderRefunded').map((e) => e.amount), [470]);
  assert.equal(sim.pods[0].state, 'adrift');
  assert.equal(shuttleOf(sim), undefined);
  const again = cap.plan.bays.findIndex((_, i) => cap.parts.some((p) => p.alive && p.role === 'bay' && p.mount.bay === i));
  sim.player.landing.bay = cap.plan.bays[again]; // as if you had landed in the next
  assert.ok(sim.fetchPod(w.id, 470));
  for (let i = 0; i < 60 && sim.pods[0].state !== 'aboard'; i++) calm(sim, 1);
  calm(sim, 0.5);
  const to = shuttleOf(sim).dock.bay;
  blow(to);
  assert.notEqual(shuttleOf(sim).dock.bay, to, 'another bay');
  for (let i = 0; i < 60 && sim.pods[0].state === 'aboard'; i++) calm(sim, 1);
  assert.equal(sim.pods[0].state, 'home');
});

test('warping out of a cleared sector with the shuttle still out counts as home; a pod nobody was sent for does not', () => {
  for (const sent of [true, false]) {
    const sim = squadron({ wing: 2, mates: 1 }), w = mateOf(sim);
    burnAt(sim, w, 900);
    land(sim);
    if (sent) assert.ok(sim.fetchPod(w.id, 470));
    calm(sim, 4);
    sim.launch();
    sim.cleared = true;
    sim.phase = 'gate';
    const f = sim.player.flight, events = [];
    calm(sim, 1);
    sim.gate = { pos: f.position.clone().addScaledVector(f.velocity, 0.5), normal: f.velocity.clone().normalize(), radius: 40, hole: false };
    for (let i = 0; i < 120 && sim.phase !== 'warped'; i++) calm(sim, DT, events);
    assert.equal(sim.phase, 'warped');
    assert.equal(Boolean(sim.pilotLog[w.mate.id].downed.fetched), sent);
    assert.equal(typed(events, 'podFetched').length, sent ? 1 : 0);
  }
});

test('a pod a capital comes over drifts off its hull', () => {
  const sim = squadron({ wing: 2, mates: 1 }), w = mateOf(sim), cap = sim.home.cap;
  burnAt(sim, w);
  sim.pods[0].pos.copy(cap.flight.position);
  calm(sim, 12);
  assert.ok(hullGap(cap, sim.pods[0].pos) >= 25, `${hullGap(cap, sim.pods[0].pos)} clear`);
});

test('fetched, a pilot lives for certain and is out one run, whatever their medic or your rank', () => {
  const { war: { campaign } } = startingProgress(5), side = campaign.sides[0], perks = rankPerks(2), hires = hiresFor(campaign, side, perks), [who] = hires;
  const met = { [who.id]: { downed: { how: 'burned', by: 'other', fetched: true }, killedYou: false, kills: 0, hired: true } };
  for (let seed = 0; seed < 40; seed++) {
    const r = { ...createRun(seed, [], 'wayfarer', side, {}, 0, [], [], '', null, null, hires), sector: 8 };
    const { war } = bankWar({ campaign, history: [] }, r, {}, met, perks), p = war.campaign.rosters[side].find((x) => x.id === who.id);
    assert.equal(p?.out, 1, `seed ${seed}`);
  }
});

test('a hired pilot shot down leaves a pod too, and flies no more this sector', () => {
  const [mate] = toHire('compact', ['regular']), sim = squadron({ wing: 1, rank: 2, hires: [mate] });
  land(sim);
  assert.ok(send(sim, 'pilot', 'with', mate.id));
  calm(sim, 8);
  const w = sim.wing.find((x) => x.mate?.id === mate.id);
  burn(sim, w);
  assert.equal(sim.pods[0].mate.id, mate.id);
  assert.equal(sim.orderStatus().hires.length, 0);
});

test('a drifting pod is drawn and on the radar until the shuttle has it', async () => {
  const { Group, Quaternion } = await import('three');
  const { createLostPods } = await import('../src/render/lostpods.js');
  const { createBlips, radarBlips } = await import('../src/ui/radarmodel.js');
  const sim = squadron({ wing: 2, mates: 1 }), root = new Group(), drawn = createLostPods(root), blips = createBlips();
  const crosses = () => blips.slice(0, radarBlips(sim, { position: sim.player.flight.position, quaternion: new Quaternion() }, [], blips)).filter((b) => b.shape === 'plus').length;
  drawn.sync(sim.pods, 0);
  assert.deepEqual([drawn.mesh.visible, crosses()], [false, 0]);
  burn(sim, mateOf(sim));
  drawn.sync(sim.pods, 1);
  assert.deepEqual([drawn.mesh.visible, drawn.mesh.count, crosses()], [true, 1, 1]);
  sim.pods[0].state = 'aboard';
  drawn.sync(sim.pods, 2);
  assert.deepEqual([drawn.mesh.visible, crosses()], [false, 0]);
  drawn.dispose();
  assert.equal(root.children.length, 0);
});

test('a drifting pod is the lifeboat, whole and lit, and the ones a capital throws off are its far shape: one size, nose and tail alike', async () => {
  const { Group } = await import('three');
  const { createLostPods } = await import('../src/render/lostpods.js');
  const { podGeometry } = await import('../src/render/pods.js');
  const { SLOTS } = await import('../src/gen/shipkit/kit.js');
  const near = createLostPods(new Group()).mesh.geometry, far = podGeometry(), { position, aGlow } = far.attributes;
  const worn = new Set(near.attributes.slot.array);
  for (const paint of ['glass', 'accent', 'soot', 'lamp']) assert.ok(worn.has(SLOTS.indexOf(paint)), `no ${paint} on it`);
  near.computeBoundingBox();
  const box = { min: [9, 9, 9], max: [-9, -9, -9] };
  for (let i = 0; i < position.count; i++) if (aGlow.getX(i) !== 1) for (const a of [0, 1, 2]) { const v = position.array[3 * i + a]; box.min[a] = Math.min(box.min[a], v); box.max[a] = Math.max(box.max[a], v); }
  for (const end of ['min', 'max']) near.boundingBox[end].toArray().forEach((v, a) => assert.ok(Math.abs(v - box[end][a]) < 0.16, `${end} ${a}: near ${v}, far ${box[end][a]}`));
  assert.ok(near.attributes.position.count / 3 <= 3800 && position.count / 3 < 260, `${near.attributes.position.count / 3} and ${position.count / 3} triangles`);
  const out = (g) => { const p = g.attributes.position.array; let v = 0; for (let i = 0; i < p.length; i += 9) v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) + p[i + 1] * (p[i + 5] * p[i + 6] - p[i + 3] * p[i + 8]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]); return v; };
  assert.ok(out(far) > 0, 'its faces look inward');
});
