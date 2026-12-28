// The Starwake as it flies (the story design, Part 5): its place in the saves and the fleet, its healing hull, its wake,
// a best of its own, and how strong it is, by name and on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Quaternion, Vector3 } from 'three';
import {
  FLOWN_IDS, GIVEN_SHIP, PRICES, SHARED_SHIPS, SHIPS, SHIP_IDS, buy, chooseShip, chooseSide, choosePerk, listedShips, mergeLoadouts, mergeProgress, ownsShip, priceOf, resetProgress, shipStats, startingProgress,
} from '../src/sim/progress.js';
import { bankVoyage, giveShip, mergeVoyage, newVoyage } from '../src/sim/voyage.js';
import { applyDamage, createDamageable, stepDamageable } from '../src/sim/damage.js';
import { TRAIL, inTrail, newTrail, slotOf, stepTrail, widthAt } from '../src/sim/trail.js';
import { PLAYABLE_SIDES } from '../src/sim/sides.js';
import { createRun, endRun, mergeSummary } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { shipChoices, shipSheet, viewAfter } from '../src/ui/dockmodel.js';
import { shopCategories } from '../src/ui/hangar.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { GIVEN_PUSH, LINE_END, bankWar, mergeWar, mergeWarLine, shiftOf } from '../src/sim/campaign.js';
import { LINE_MAX } from '../src/sim/radio.js';
import { mayNotice, noticed } from '../src/sim/voices/facts.js';
import { unveiled } from '../src/ui/mystery.js';
import { STARWAKE_WORDS } from '../src/sim/voices/starwake.js';
import { armedCost, flying } from './curvekit.js';
import { DT, controls, openSpace } from './simkit.js';
import { STRONG, campaign, mates } from './warkit.js';
import { aboard } from './landingkit.js';
import { swapAboard } from '../src/sim/landing.js';
import { createTrailView } from '../src/render/trail.js';
import { worthSaving } from '../src/platform/savefmt.js';

const given = (over = {}) => { const p = { ...startingProgress(7), ...over }; return chooseShip({ ...p, voyage: giveShip(p.voyage) }, GIVEN_SHIP); };
const flight = (z = 0) => ({ position: new Vector3(0, 0, z), quaternion: new Quaternion() });
const fresh = (options = {}) => { const sim = createSim({ seed: 5, ship: shipStats(given()), ...options }); openSpace(sim); return sim; };

test('it is nobody\'s until the story gives it, then yours for good on every side', () => {
  const p = startingProgress(7);
  assert.equal(ownsShip(p, GIVEN_SHIP), false);
  assert.equal(chooseShip(p, GIVEN_SHIP), p, 'one who has not earned it cannot fly it');
  assert.deepEqual(shipChoices(p, 'wayfarer').map((c) => c.id), ['wayfarer', 'unknown'], 'a ship with no name (mystery.js)');
  const mine = given();
  assert.equal(mine.ship, GIVEN_SHIP);
  for (const side of PLAYABLE_SIDES) assert.equal(chooseSide(mine, side).ship, GIVEN_SHIP, side);
  assert.deepEqual(shipChoices(unveiled(mine), GIVEN_SHIP).map((c) => c.id), ['wayfarer', GIVEN_SHIP]);
  assert.equal(viewAfter('wayfarer', p, mine), 'wayfarer');
});

test('saved, loaded, reset and banked, it stays; an old save has none and loads as before', () => {
  const mine = { ...given({ credits: 5 }), bestGiven: 900 };
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(mine)), 1), mine);
  assert.deepEqual(Object.keys(mergeLoadouts({}, null, mine)), ['wayfarer', GIVEN_SHIP]);
  const reset = resetProgress(mine, 9);
  assert.equal(ownsShip(reset, GIVEN_SHIP), true);
  assert.equal(reset.bestGiven, 900);
  assert.equal(reset.ship, 'wayfarer');
  const old = mergeProgress({ credits: 3, ship: GIVEN_SHIP, fleet: { [GIVEN_SHIP]: { tracks: {} } }, voyage: { heard: 2, done: 0 } }, 1);
  assert.equal(old.ship, 'wayfarer', 'a record in the fleet gives nothing');
  assert.equal(ownsShip(old, GIVEN_SHIP), false);
  assert.deepEqual(old.voyage, { heard: 2, done: 0 });
  assert.equal('bestGiven' in old, false);
  assert.deepEqual(mergeVoyage({ heard: 0, done: 0, ship: 'yes' }), newVoyage());
  assert.deepEqual(bankVoyage(giveShip(newVoyage()), { heard: 1, done: 0 }), { heard: 1, done: 0, ship: true });
});

test('it is not sold, upgraded, mastered or given to anyone else, and the Shop never shows it', () => {
  const mine = { ...given(), credits: 1e6 };
  assert.ok(!SHIP_IDS.includes(GIVEN_SHIP) && !SHARED_SHIPS.includes(GIVEN_SHIP) && !(GIVEN_SHIP in PRICES.ship));
  assert.deepEqual(FLOWN_IDS, [...SHIP_IDS, GIVEN_SHIP]);
  for (const purchase of [{ kind: 'ship', id: GIVEN_SHIP }, { kind: 'track', ship: GIVEN_SHIP, id: 'hull' }, { kind: 'slot', ship: GIVEN_SHIP, group: 'module' }]) {
    assert.equal(priceOf(mine, purchase), null);
    assert.equal(buy(mine, purchase).ok, false);
  }
  assert.equal(choosePerk(mine, GIVEN_SHIP, 1, 'b'), mine);
  assert.ok(!listedShips(mine).includes(GIVEN_SHIP));
  assert.doesNotMatch(JSON.stringify(shopCategories(mine, viewAfter('wayfarer', mine, mine))), /starwake/i);
});

test('its numbers are the design\'s, whatever is bought', () => {
  const s = shipStats(given());
  assert.deepEqual([s.hull, s.shield, s.turn, s.speed, s.damage, s.hit], [3.2, 1.8, 1.62, 1.38, 1.39, 4.5]);
  assert.deepEqual(s.mend, { rate: 0.8, wait: 8 });
  assert.deepEqual(SHIPS[GIVEN_SHIP].slots, { secondary: [4, 4], module: [3, 3] });
  const sheet = shipSheet(given(), GIVEN_SHIP);
  assert.ok(sheet.rows.every((r) => r.now <= r.scale), 'its bars stay on the sheet');
  assert.equal(shipSheet(given(), 'wayfarer').rows[0].scale, shipSheet(startingProgress(1), 'wayfarer').rows[0].scale, 'and move no other\'s');
});

// Which comparison this holds: like for like, as the design's own table was made. Both ships have everything bought and
// guns and gear at level 5 and fly for the same side; only the ship differs. (With the shop's first guns on both the
// Starwake reads about 3, for its own numbers are then most of what there is: that is not what is held here.)
test('overpowered on purpose: it alone is exempt, and like for like (everything bought, the best guns on both) lasts 2.0 to 2.6 times the Wayfarer in sector 12', () => {
  const attrition = (ship, side) => armedCost(12, flying(ship, 5, 5, side)).attrition;
  for (const side of [null, ...PLAYABLE_SIDES]) {
    const times = attrition('wayfarer', side) / attrition(GIVEN_SHIP, side);
    assert.ok(times >= 2 && times <= 2.6, `${side}: ${times.toFixed(2)}`);
  }
});

test('its hull mends 0.8 a second once 8 seconds go without a hit, never past whole, and not at all under fire', () => {
  const d = createDamageable({ hull: 320, shield: 100, mend: { rate: 0.8, wait: 8 } });
  applyDamage(d, 300);
  const left = d.hull;
  for (let t = 0; t < 7.9; t += DT) stepDamageable(d, DT);
  assert.equal(d.hull, left, 'waiting');
  for (let t = 0; t < 60.1; t += DT) stepDamageable(d, DT);
  assert.ok(Math.abs(d.hull - left - 48) < 0.2, `a minute gives 48: ${d.hull - left}`);
  assert.equal(d.shield, 100, 'the shield full long since');
  applyDamage(d, 1);
  const hit = d.hull;
  for (let t = 0; t < 7.9; t += DT) stepDamageable(d, DT);
  assert.equal(d.hull, hit, 'a hit the shield took starts the wait again');
  for (let t = 0; t < 400; t += DT) stepDamageable(d, DT);
  assert.equal(d.hull, 320);
  const other = createDamageable({ hull: 320 });
  applyDamage(other, 100);
  for (let t = 0; t < 60; t += DT) stepDamageable(other, DT);
  assert.equal(other.hull, 220, 'no other hull does');
});

test('for a Bloom pilot the flesh heals first, then the hull, never both', () => {
  const d = createDamageable({ hull: 320, flesh: 100, fleshRate: 4, mend: { rate: 0.8, wait: 8 } });
  applyDamage(d, 200);
  let both = false;
  for (let t = 0; t < 60; t += DT) {
    const { hull, flesh } = d;
    stepDamageable(d, DT);
    both ||= d.hull > hull && d.flesh > flesh;
    if (d.flesh < 100) assert.equal(d.hull, 220);
  }
  assert.equal(both, false);
  assert.ok(d.hull > 220);
});

test('the wake: six seconds of two bands, narrow at the slot, 3 wide half a second on, 9 where it fades', () => {
  assert.deepEqual([widthAt(0.5), widthAt(6)], [3, 9]);
  assert.ok(widthAt(0) < 1);
  const t = newTrail();
  let now = 0;
  for (; now < 10; now += DT) stepTrail(t, flight(-83 * now), now, DT);
  const behind = (s, seconds) => slotOf(flight(-83 * (now - seconds)), s, new Vector3());
  for (const s of [-1, 1]) {
    assert.ok(inTrail(t, behind(s, 3), 0.1, now));
    assert.ok(inTrail(t, behind(s, 5.8).add(new Vector3(0, 4, 0)), 0.1, now), 'wide by then');
    assert.ok(!inTrail(t, behind(s, 6.4), 0.1, now), 'gone');
  }
  assert.ok(!inTrail(t, flight(-83 * (now - 3)).position, 1.5, now), 'clear between the bands');
  stepTrail(t, null, now, DT);
  for (let k = 0; k < 10; k++) stepTrail(t, flight(-83 * now - 2000), now += TRAIL.every, TRAIL.every);
  assert.ok(!inTrail(t, new Vector3(-7.4, -0.1, -83 * now - 900), 3, now), 'no band across a jump');
});

test('in the sim only the Starwake leaves one: it mends a mate, never you, and a missile that crosses it loses you', () => {
  assert.equal(createSim({ seed: 5 }).trail, null);
  const sim = fresh(), { player } = sim;
  assert.equal(player.radius, 4.5);
  assert.equal(player.dmg.hullMax, 320);
  for (let k = 0; k < 120; k++) sim.step(DT, controls(sim));
  const at = slotOf({ position: player.flight.position.clone().addScaledVector(player.flight.velocity, -1.2), quaternion: player.flight.quaternion }, 1, new Vector3());
  assert.ok(inTrail(sim.trail, at, 1, sim.time));
  const [mate] = sim.callBeacon(), [away] = sim.wing.slice(1);
  for (const w of [mate, away]) { w.dmg.hull = 10; w.dmg.shield = w.dmg.shieldMax; }
  player.dmg.hull = 100;
  mate.flight.position.copy(at);
  const chase = (pos) => sim.ordnance.spawn({ kind: 'missile', pos, vel: new Vector3(0, 0, -5), damage: 10, life: 10, turnRate: 2, speed: 5, target: player, targetId: player.id, owner: 'enemy' });
  const crossing = chase(at.clone()), beside = chase(at.clone().setX(player.flight.position.x));
  sim.drainEvents();
  sim.step(DT, controls(sim));
  assert.ok(mate.dmg.hull > 10 && mate.dmg.hull < 10 + 2 * TRAIL.mend * mate.dmg.hullMax * DT, 'a mate in it mends');
  assert.equal(away.dmg.hull, 10, 'one out of it does not');
  assert.ok(Math.abs(player.dmg.hull - 100 - 0.8 * DT) < 1e-9, 'you only by your own mending');
  assert.equal(crossing.target, null, 'lost');
  assert.equal(beside.target, player, 'one between the bands comes on');
  const all = sim.drainEvents();
  assert.deepEqual(['trailMend', 'trailShake'].map((type) => all.filter((e) => e.type === type).length), [1, 1]);
});

test('the wake of the one you fight is thin and dim at your eye and at the ship, and yours is whole', () => {
  const slim = (of) => createTrailView(new Group(), of).mesh.material.uniforms.uSlim.value.toArray();
  assert.equal(slim()[0], 1);
  assert.deepEqual(slim({ slim: { to: 0.35, eye: 160, ship: 1.2 } }), [0.35, 160, 1.2]);
});

/** The left band as `view` draws it: its points in the world, oldest first, and whether each joins the one before. */
const drawn = (view) => {
  const { array: data } = view.mesh.geometry.attributes.l0.data, n = view.mesh.visible ? view.mesh.geometry.instanceCount : 0;
  return Array.from({ length: n + 1 }, (_, k) => ({ at: new Vector3(...data.slice((k + 1) * 8, (k + 1) * 8 + 3)).add(view.mesh.position), cut: data[(k + 1) * 8 + 7] === 1 }));
};
test('the wake drawn runs from the drawn ship back along its path, behind it as it drops out of a jump, with no band across a blink, and goes with the ship', () => {
  const sim = fresh(), view = createTrailView(new Group()), { flight: f } = sim.player, on = new Vector3(0, 0, -1).applyQuaternion(f.quaternion), slid = new Vector3();
  const draw = () => view.update(sim, { position: f.position.clone().add(slid), quaternion: f.quaternion }, 1, 'high', slid);
  const step = (k) => { for (let i = 0; i < k; i++) sim.step(DT, controls(sim)); };
  for (let k = 1; k <= 30; k++) { // as the view slides it in
    step(1);
    slid.copy(on).multiplyScalar(-280 * (1 - k / 30) ** 4);
    draw();
    const tip = slotOf({ position: f.position.clone().add(slid), quaternion: f.quaternion }, -1, new Vector3());
    const band = drawn(view);
    for (const { at } of band) assert.ok(at.clone().sub(tip).dot(on) < 1e-2, `no light ahead of its wingtip: frame ${k}`);
    assert.ok(band.at(-1).at.distanceTo(tip) < 1e-2, `and it ends there: frame ${k}`);
  }
  for (let k = 0; k < 500; k++) { step(1); draw(); }
  const band = drawn(view), tip = slotOf(f, -1, new Vector3());
  assert.ok(band.at(-1).at.distanceTo(tip) < 1e-2, 'it ends at the wingtip');
  assert.ok(band.length > 118 && band.slice(1).every(({ at, cut }, k) => !cut && at.distanceTo(band[k].at) < 8), 'whole, six seconds of it, in order');
  for (const phase of [0, 1, 2]) { // a point is kept every third step: the blink before, on and after one
    step(9 + phase);
    f.position.addScaledVector(on, 200);
    for (let k = 0; k < 6; k++) {
      step(1);
      draw();
      const now = drawn(view);
      assert.ok(now.slice(1).every(({ at, cut }, i) => cut || at.distanceTo(now[i].at) < 8), `no band across blink ${phase}, ${k} frames on`);
    }
  }
  view.hide();
  assert.equal(view.mesh.visible, false);
  view.dispose();
  assert.equal(view.mesh.parent, null);
});

test('boarded in mid-run it marks the run for good and its wake comes and goes with it; a refit aboard is no way past the hull\'s wait', () => {
  const { sim } = aboard(), progress = { ...given(), side: 'compact', credits: 1e5 };
  let run = createRun(7, [], 'wayfarer', 'compact');
  const into = (id) => { const r = swapAboard(run, sim, progress, id); assert.equal(r.ok, true); run = r.run; sim.player.landing.swapped = false; assert.ok(sim.changeShip(r.ship, r.loadout, r.consumables)); };
  assert.ok(!run.given);
  into(GIVEN_SHIP);
  assert.deepEqual([run.given, sim.player.radius, sim.trail !== null, sim.player.dmg.mend.rate], [true, 4.5, true, 0.8]);
  applyDamage(sim.player.dmg, 250);
  assert.ok(sim.refit(sim.loadout, []));
  assert.equal(sim.player.dmg.mendWait, 8);
  sim.player.landing.swapped = false;
  into('wayfarer');
  assert.deepEqual([run.given, sim.player.radius, sim.trail, sim.player.dmg.mend], [true, sim.player.plan.radius, null, null]);
});

test('a game with nothing banked but the ship is kept before another is loaded over it', () => {
  const fallow = resetProgress(given(), 9);
  assert.deepEqual([fallow.credits, fallow.best], [0, 0]);
  assert.equal(worthSaving({ progress: fallow }), true);
  assert.equal(worthSaving({ progress: startingProgress(7) }), false);
  assert.equal(worthSaving({}), false);
});

test('a run it flew in keeps a best of its own, and pays in full', () => {
  const p = { ...given(), best: 5000 };
  const run = createRun(3, [], GIVEN_SHIP, null);
  assert.equal(run.given, true);
  const sim = createSim({ seed: 3, ship: shipStats(p) });
  sim.score = 700;
  const { progress, summary } = endRun(run, sim, p);
  assert.equal(progress.best, 5000);
  assert.equal(progress.bestGiven, 700);
  assert.deepEqual(progress.mastery, {});
  assert.equal(summary.newBest, true);
  assert.match(JSON.stringify(summaryModel({ ...summary, newBest: false })), /Your best in the Starwake is/);
  assert.equal(mergeSummary(JSON.parse(JSON.stringify(summary))).given, true);
  const plain = endRun(createRun(3), sim, startingProgress(7));
  assert.equal(plain.progress.best, 700);
  assert.equal('bestGiven' in plain.progress || 'given' in plain.summary, false);
  assert.equal(plain.summary.credits, summary.credits);
});

const pilotOf = (id, side = 'compact') => ({ id, callsign: id.toUpperCase(), habit: 'wingmate', traits: { nerve: 0.5, aggression: 0.5 }, seed: 5, side });
test('the radio notices it: once a sector, twice a run, and never when another ship is flown', () => {
  const ask = (sim) => { // a wing arrives, over and over, with only the Starwake to speak of
    const w = { pilot: pilotOf('kite'), mate: { id: 'kite', kills: 0 } };
    const heard = [];
    for (let k = 0; k < 60; k++) {
      const line = noticed(sim, sim.radio.say({ what: 'arrive', from: [w], is: (f) => f === 'starwake' && mayNotice(sim) }, sim.time + k * 100));
      if (line && STARWAKE_WORDS.has(line.text)) heard.push(line.text);
    }
    return heard.length;
  };
  const sim = createSim({ seed: 5, ship: shipStats(given()) });
  assert.equal(mayNotice(sim), true);
  assert.equal(ask(sim), 1, 'once here');
  assert.equal(mayNotice(sim), false);
  sim.radio.notes.noticedIn = [4, 5];
  assert.equal(mayNotice(sim), false, 'twice in the run already');
  assert.equal(ask(createSim({ seed: 5 })), 0);
  for (const text of STARWAKE_WORDS) assert.ok(text.length <= LINE_MAX, text);
});

test('a mate mended while the air is taken says so once it is free; one with no name says nothing', () => {
  assert.deepEqual(mendedLines({ reserve: true }), []);
  const heard = mendedLines({});
  assert.equal(heard.length, 1);
  assert.ok(heard[0] >= 90);
});
/** The steps a mate (`more` of its own) in the wake says it mends at, the air taken till the 90th. */
function mendedLines(more) {
  const sim = fresh();
  for (let k = 0; k < 120; k++) sim.step(DT, controls(sim));
  const [mate] = sim.callBeacon();
  Object.assign(mate, { pilot: pilotOf('kite', sim.player.side), mate: { id: 'kite', kills: 0, ...more }, flying: { habit: 'stubborn' } });
  mate.dmg.hull = 0.7 * mate.dmg.hullMax;
  const say = sim.radio.say.bind(sim.radio), heard = [];
  let busy = true, mended = 0;
  sim.radio.say = (ask, now) => (busy && ask.what === 'mending' ? null : say(ask, now));
  sim.drainEvents();
  for (let k = 0; k < 180; k++) {
    if (k === 90) busy = false;
    mate.flight.position.copy(slotOf({ position: sim.player.flight.position.clone().addScaledVector(sim.player.flight.velocity, -1), quaternion: sim.player.flight.quaternion }, 1, new Vector3()));
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'trailMend') mended++; else if (e.type === 'callout' && e.what === 'mending') heard.push(k);
  }
  assert.equal(mended, 1);
  return heard;
}

test('one pilot in the Starwake ends no war in fewer than five runs, their pilots pushing with them, and no other ship is held back', () => {
  const PILOTS = [{ key: 'ourPilots', count: 8, move: 30 }, { key: 'theirPilots', count: 0, move: 0 }]; // all of yours veterans, none of theirs left
  const runsToWin = (pilots, most, cleared = 30) => {
    let at = 0, runs = 0;
    while (at < LINE_END) [at, runs] = [shiftOf(at, { rivalCleared: cleared }, 30, pilots, most).to, runs + 1];
    return runs;
  };
  assert.equal(runsToWin([], GIVEN_PUSH), 5);
  assert.equal(runsToWin(PILOTS, GIVEN_PUSH), 5);
  assert.equal(runsToWin([], undefined), 1);
  const back = [{ key: 'theirPilots', count: 5, move: -12 }];
  assert.equal(shiftOf(0, { rivalCleared: 8 }, 8, back, GIVEN_PUSH).push, 28, 'theirs pushing back leaves room under it');
  const short = shiftOf(0, { rivalCleared: 1 }, 1, [{ key: 'ourPilots', count: 8, move: 30 }], GIVEN_PUSH);
  assert.deepEqual([short.push, short.reasons.at(-1)], [30, { key: 'oneShip', count: 1, move: -1.25 }], 'a short run is held after its share is taken');
  const war = mergeWar(null), side = war.campaign.sides[0], tally = { rivalCleared: 30 };
  const bank = (given) => bankWar(war, { side, sector: 30, seed: 1, given, war: { line: 0, squadron: [], hires: [] } }, tally).line;
  const held = bank(true), free = bank(false);
  assert.ok(held.to < free.to);
  assert.equal(held.to, GIVEN_PUSH);
  assert.equal(held.reasons.at(-1).key, 'oneShip');
  assert.equal(free.reasons.some((r) => r.key === 'oneShip'), false);
  assert.deepEqual(mergeWarLine(held).reasons, held.reasons, 'kept with the summary');
});

test('in the war\'s model the best of pilots in it takes five runs at the least, where any other ship takes two', () => {
  const best = { ...STRONG, reach: [12, 24], downs: 0.9, battles: 0.9, duels: 0.85, killedBy: 0.1 };
  const quickest = (invest) => Math.min(...Array.from({ length: 30 }, (_, seed) => campaign(seed, best, 40, invest, mates).runs));
  assert.equal(quickest((p) => chooseShip({ ...p, voyage: giveShip(p.voyage) }, GIVEN_SHIP)), 5);
  assert.equal(quickest(undefined), 2);
});
