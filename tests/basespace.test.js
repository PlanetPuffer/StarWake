// The attack on your base fought in space, over it (src/sim/basespace.js; the home-planet design's §4 "In space").
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { breaks, drops, forceAt, guardOf } from '../src/sim/baseattack.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { onDuty, thingAt } from '../src/sim/base.js';
import { CAIRN, CRUISER, OVER, THROUGH } from '../src/sim/basespace.js';
import { GUARD } from '../src/sim/baseshipsup.js';
import { BIG, HEAVIES, MANY, ON_YOU, RAIDERS_UP, RAIDER_PAY, createRaiders } from '../src/sim/baseraiders.js';
import { WITH_YOU, baseThink, withYouOf } from '../src/sim/baseships.js';
import { fair } from '../src/sim/wing.js';
import { sideQuarry } from '../src/sim/ai.js';
import { FIRES, errandGun } from '../src/sim/cruiserwave.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';
import { arrivalMessage } from '../src/ui/messages.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';

const OUT = new Vector3(...OVER.middle).normalize().negate(); // up from the planet

const over = (opts = {}) => {
  const sim = baseSim({ kind: 'space', base: BASES.full, sector: 8, ...opts }), fight = sim.baseFight, seen = [];
  const go = (seconds, each = null) => { for (let t = 0; t < seconds - 1e-9; t += DT) { each?.(); sim.step(DT, controls(sim)); seen.push(...sim.drainEvents().map((e) => ({ ...e, t: sim.time }))); } };
  return { sim, fight, seen, go, of: (type) => seen.filter((e) => e.type === type) };
};
/** Whoever flies for them but `kept` is taken off, so that nothing hurts the ships under test. */
const alone = (sim, kept = () => false) => () => { for (const e of sim.enemies) if (!e.friendly && !kept(e)) e.alive = false; };
const flown = (fight) => fight.ships.own.filter((o) => o.w);

test('up to eight of the base\'s ships rise from the planet five seconds after you, and pass you', () => {
  const { sim, fight, go, of } = over({ quiet: true });
  go(4.9);
  assert.equal(fight.ships.ships.length, 0);
  go(0.3);
  assert.equal(fight.ships.ships.length, 8);
  assert.deepEqual(of('baseRise').map((e) => e.count), [8]);
  assert.ok(fight.ships.ships.every((w) => w.flight.position.distanceTo(CAIRN) < 120), 'off the ground below');
  const near = new Map();
  go(10, () => { for (const w of fight.ships.ships) near.set(w, Math.min(near.get(w) ?? Infinity, w.flight.position.distanceTo(sim.player.flight.position))); });
  assert.ok([...near.values()].every((d) => d < 260 && d > 20), `${[...near.values()].map(Math.round)}`);
  assert.ok(fight.ships.own.filter((o) => o.at === 'up').length === 8, 'and fly by themselves from there');
});

test('they come up into your view wherever you have flown meanwhile, before you and to both sides', () => {
  const { sim, fight, go } = over({ quiet: true }), nose = new Vector3(), at = new Vector3();
  let left = 0, right = 0, seen = 0;
  go(5 + 9, () => {
    for (const w of fight.ships.ships) {
      at.copy(w.flight.position).sub(sim.player.flight.position);
      nose.set(0, 0, -1).applyQuaternion(sim.player.flight.quaternion);
      if (sim.time < 12 || at.length() > 260 || at.angleTo(nose) > 0.7) continue;
      seen++;
      if (at.applyQuaternion(sim.player.flight.quaternion.clone().invert()).x < 0) left++;
      else right++;
    }
  });
  assert.ok(seen > 400 && left > 100 && right > 100, `${seen} ${left} ${right}`);
});

test('one that falls is followed by the next that waits, one badly hurt dives home and comes up again mended, and none is lost on the planet', () => {
  const { sim, fight, go } = over({ quiet: true });
  go(16);
  const [first, second] = flown(fight);
  first.w.dmg.hull = 0.35 * first.w.dmg.hullMax;
  go(0.1);
  assert.equal(first.at, 'home');
  const was = first.w;
  let gone = null;
  go(40, () => { if (first.at === 'mends') gone ??= sim.time; });
  assert.ok(gone !== null && !was.alive, 'the planet has it');
  go(REPAIR_TIME + 2);
  assert.ok(['waits', 'rises', 'up'].includes(first.at), first.at);
  assert.equal(fight.broken.length, 0);
  second.w.dmg.hull = 0; second.w.alive = false;
  go(8);
  assert.equal(flown(fight).length, 8, 'the next is up');
});

test('never more than eight fly at once, and all sixteen have their turn', () => {
  const { fight, go } = over({ quiet: true }), had = new Set();
  let most = 0;
  go(200, () => {
    const up = flown(fight);
    most = Math.max(most, up.length);
    for (const o of up) { had.add(o.i); if (o.at === 'up') o.w.dmg.hull = Math.min(o.w.dmg.hull, 0.3 * o.w.dmg.hullMax); }
  });
  assert.equal(most, 8);
  assert.equal(had.size, onDuty(BASES.full).length);
});

test('one of the base\'s ships that goes for a dropship first takes it over a nearer raider, whichever came first', () => {
  for (const raiderFirst of [true, false]) {
    const { sim, fight, go } = over({ quiet: true });
    go(16);
    const w = flown(fight).find((o) => o.w.firstFor === 'dropship').w, at = w.flight.position, away = (n) => at.clone().addScaledVector(new Vector3(...OVER.middle).normalize(), -n);
    const bring = [() => sim.spawnGroup('frigate', away(300), 1, undefined, undefined, { side: 'hegemony' })[0], () => Object.assign(sim.spawnGroup('frigate', away(420), 1, undefined, undefined, { side: 'hegemony' })[0], { landing: true })];
    const [a, b] = (raiderFirst ? bring : [...bring].reverse()).map((f) => f()), dropship = raiderFirst ? b : a;
    for (const e of [a, b]) e.arrival = 0;
    w.guards = null;
    w.mind.foe = null;
    go(DT);
    assert.equal(w.mind.foe, dropship, raiderFirst ? 'the raider first' : 'the dropship first');
  }
});

test('those on guard go for the great ship while it has pods to let go, and leave it for a pod on its way, twice as far off, once it has none', () => {
  const { sim, fight, go } = over({ by: 'bloom', size: 'assault' });
  for (let t = 0; t < 80 && !(sim.crescent && !(sim.crescent.arrival > 0)); t++) go(1);
  const c = sim.crescent, w = flown(fight).find((o) => o.w.firstFor === 'cruiser').w, part = c.parts.find((e) => fair(e)), at = w.flight.position;
  const pod = { alive: true, arrival: 0, landing: true, flight: { position: new Vector3() }, mount: null };
  const goesFor = (bare) => {
    c.laden.bare = bare;
    at.set(0, 0, 0);
    w.guards = null;
    w.mind.foe = null;
    part.flight.position.set(0, 0, 150);
    pod.flight.position.set(0, 300, 0);
    baseThink(w, { enemies: [part, pod], wing: [w], player: sim.player });
    return w.mind.foe;
  };
  assert.equal(goesFor(false), part);
  assert.equal(goesFor(true), pod);
});

test('the message as you arrive names the sector and Cairn, no planet to descend to', () => {
  const said = JSON.stringify(arrivalMessage(over().sim));
  assert.ok(said.includes('CAIRN') && !said.includes('PLANET SECTOR'), said);
});

test('the dropships come in twos, side by side', () => {
  const { sim, fight, go } = over({ sector: 12, size: 'assault' }), at = [];
  go(110, () => { while (at.length < fight.landings.length) at.push(sim.time); });
  assert.ok(at.length >= 4 && at[1] - at[0] < 2.1 && at[3] - at[2] < 2.1 && at[2] - at[1] > 30, at.map(Math.round).join());
});

test('a dropship that gets down breaks one thing, never the tower, and one shot down none', () => {
  const { sim, fight, go, of } = over({ sector: 5, size: 'raid', seed: 3, base: BASES.start });
  let shot = null;
  go(85, () => {
    for (const e of sim.enemies) if (!e.friendly && !e.ofLanding) e.alive = false;
    shot ??= fight.landings[0]?.ship ?? null;
    if (shot?.alive && fight.landings[0].gone > 300) shot.alive = false;
  });
  const past = drops(5, 'raid') - 1;
  assert.equal(of('dropshipPast').length, past);
  assert.equal(fight.broken.length, past);
  assert.equal(of('baseBroken').length, past);
  assert.equal(fight.towerShare(), 1);
  assert.equal(fight.over, 'won');
  assert.ok(sim.gate, 'and the gate opens');
});

for (const by of ['hegemony', 'compact']) {
  for (const land of ['open', 'rival']) test(`the ${by}'s cruiser fires on Cairn from its place, each shot breaks one thing and takes an eighth of the tower, and the eighth fells it: ${land} space`, () => {
    const { sim, fight, go, of } = over({ by, side: null, base: BASES.start, land });
    assert.equal(sim.rivalSat, null, 'no satellite of theirs over your base');
    const clear = alone(sim, (e) => e.mount?.host === fight.cruiser);
    fight.landings.push = () => 0;
    go(CRUISER.at + 1, clear);
    const c = fight.cruiser;
    assert.equal(c.fireEvery.pdturret, CRUISER.rests * FIRES[c.design].pdturret, 'its small guns slower than those of one that comes for you');
    assert.equal(c.design, by === 'hegemony' ? 'bombard' : 'vigil');
    go(CRUISER.first + 4, clear);
    const [warned] = of('cruiserCharge'), [hit] = of('baseStruck');
    assert.ok(warned.errand && hit.t - warned.t > 6 && hit.t - warned.t < 9, `${warned.t} ${hit?.t}`);
    assert.ok(Math.abs(c.flight.position.length() - CRUISER.off) < 60, `${c.flight.position.length()}`);
    assert.ok(new Vector3(...OVER.middle).distanceTo(c.flight.position) > OVER.radius + 300);
    assert.equal(fight.towerShare(), 7 / 8);
    go(160, clear);
    assert.equal(fight.over, 'fell');
    assert.equal(of('baseStruck').length, 8);
    assert.equal(of('baseFell').length, 1);
  });
}

test('a quarter of its gun\'s hull lost in the warning spoils the shot, and its gun gone ends them', () => {
  const { sim, fight, go, of } = over({ by: 'compact', base: BASES.start });
  const clear = alone(sim, (e) => e.mount?.host === fight.cruiser);
  go(CRUISER.at + CRUISER.first - 3, clear);
  const c = fight.cruiser, gun = errandGun(c);
  assert.equal(gun.role, 'keellens');
  assert.ok(c.volley, 'its lane is lit');
  gun.dmg.hull -= 0.26 * gun.dmg.hullMax;
  go(6, clear);
  assert.equal(of('shotSpoiled').length, 1);
  assert.equal(of('baseStruck').length, 0);
  gun.dmg.hull = 0; gun.alive = false;
  go(60, clear);
  assert.equal(of('baseStruck').length, 0);
});

test('the base\'s ships leave a dropship far out to you, and meet it nearer the way down', () => {
  const { sim, fight, go } = over({ sector: 12, seed: 5 }), met = [];
  go(90, () => {
    for (const e of sim.enemies) if (!e.friendly && !e.ofLanding) e.alive = false;
    for (const w of fight.ships.ships) if (w.mind.foe?.landing) met.push(w.mind.foe.flight.position.length());
  });
  assert.ok(met.length > 100 && Math.max(...met) <= GUARD + 400, `${met.length}, ${Math.round(Math.max(...met))}`);
  assert.ok(fight.landings.some((k) => k.from.distanceTo(THROUGH) > 2 * GUARD), 'they come from far beyond it');
});

test('the last raider is shot down by two of the base\'s ships alone: its shield does not grow back faster than they shoot it off', () => {
  const { sim, fight, go } = over({ quiet: true, sector: 12, base: usualAt(8), by: 'hegemony', side: null, invincible: true }), aside = new Vector3(...OVER.middle).normalize().multiplyScalar(-700);
  go(16);
  const [saw] = sim.spawnGroup('buzzsaw', new Vector3(200, 200, 0), 1, undefined, undefined, { side: 'hegemony' });
  go(200, () => { sim.player.flight.position.copy(aside); });
  assert.ok(fight.ships.ships.length === 2 && !saw.alive, `${Math.round(saw.dmg.hull)} and ${Math.round(saw.dmg.shield)} left`);
});

test('a raider keeps out of the planet\'s air, where nobody could come at it', () => {
  const { sim, go } = over({ quiet: true, by: 'hegemony', side: null, invincible: true }), middle = new Vector3(...OVER.middle), low = middle.clone().normalize().multiplyScalar(-(OVER.radius + 60)).add(middle);
  const [boat] = sim.spawnGroup('frigate', new Vector3(0, 0, 0), 1, undefined, undefined, { side: 'hegemony' });
  let least = Infinity;
  go(60, () => { sim.player.flight.position.copy(low); boat.dmg.hull = boat.dmg.hullMax; least = Math.min(least, boat.flight.position.distanceTo(middle) - OVER.radius); });
  assert.ok(boat.alive && least > 150, `${Math.round(least)} over it`);
});

test('a raid brings no cruiser', () => {
  const { sim, fight, go } = over({ size: 'raid' });
  go(90, alone(sim));
  assert.equal(fight.cruiser, null);
});

test('what their dropships and cruiser are worth is the whole of the force\'s pay', () => {
  const { sim, fight, go } = over({ base: BASES.start });
  let sum = 0;
  const met = new Set();
  go(230, () => {
    alone(sim, (e) => e.ofLanding || e.mount?.host === fight.cruiser)();
    for (const k of fight.landings) if (!met.has(k)) { met.add(k); sum += fight.worth(k.ship); }
    if (fight.cruiser && !met.has(fight.cruiser)) { met.add(fight.cruiser); for (const p of fight.cruiser.parts) sum += fight.worth(p); }
  });
  assert.ok(Math.abs(sum - 1) < 1e-9, `${sum}`);
});

test('gone from it undecided, what is left of them breaks what it would alone, and the tower falls if under half', () => {
  const base = usualAt(8), { sim, fight, go } = over({ base });
  const all = fight.settle(), alone8 = breaks(forceAt(8), guardOf(base));
  assert.ok(!all.fell && Math.abs(all.broken - alone8) <= 1, `${all.broken} of ${alone8}`);
  go(CRUISER.at + CRUISER.first + 90, alone(sim, (e) => e.mount?.host === fight.cruiser));
  assert.ok(fight.towerShare() < 0.5 && fight.over === null);
  assert.ok(fight.settle().fell);
});

test('the same attack twice is the same fight, and things break that are there', () => {
  const [a, b] = [0, 1].map(() => { const o = over({ seed: 11, base: usualAt(8) }); o.go(140); return o; });
  assert.deepEqual(a.fight.broken, b.fight.broken);
  assert.deepEqual(a.sim.player.flight.position.toArray(), b.sim.player.flight.position.toArray());
  for (const at of a.fight.broken) assert.ok(thingAt(usualAt(8), at), at);
  assert.equal(new Set(a.fight.broken).size, a.fight.broken.length);
});

/** The raiders of an attack flown for `seconds` with nobody shooting at them but the base's ships, counted each step from the time the first came: the places they fill (`n`, a destroyer BIG.room) and whether a heavy one or the destroyer, which comes in the heavies' place, is among them. */
function counted(opts, seconds = 170) {
  const { sim, fight, go } = over(opts), up = [], roles = new Set(), seen = { ship: 0, cruiser: 0, you: 0, ours: 0 };
  go(seconds, () => {
    if (fight.over) return;
    const now = fight.fliers.filter((e) => e.alive);
    up.push({ n: now.reduce((n, e) => n + (isDestroyer(e.role) ? BIG.room : 1), 0), heavy: now.some((e) => HEAVIES[e.role] || isDestroyer(e.role)) });
    for (const e of now) {
      roles.add(e.role);
      if (e.raider.beside?.landing) seen.ship++;
      if (e.raider.beside && e.raider.beside === fight.cruiser) seen.cruiser++;
      if (sideQuarry(e, sim)?.ofBase) seen.ours++;
      else seen.you++;
    }
  });
  const share = (of) => up.filter(of).length / up.length;
  return { up, roles, seen, share, mean: up.reduce((n, u) => n + u.n, 0) / up.length };
}
for (const by of ['hegemony', 'compact']) {
  test(`the ${by} keeps four to six raiders' places filled through an assault, a heavy ship or its destroyer among them, from its whole roster`, () => {
    const roles = new Set();
    for (const seed of [2, 3, 4]) {
      const c = counted({ by, side: null, seed });
      assert.ok(c.mean >= 4 && Math.max(...c.up.map(({ n }) => n)) <= RAIDERS_UP.assault.most, `${c.mean.toFixed(1)}`);
      assert.ok(c.share(({ n }) => n === 0) <= 0.1, 'none a tenth of the time at most');
      assert.ok(c.share(({ heavy }) => heavy) > 0.7, `a heavy one ${c.share(({ heavy }) => heavy).toFixed(2)}`);
      assert.ok(c.seen.ship > 300 && c.seen.cruiser > 300, `beside the dropships ${c.seen.ship}, by the cruiser ${c.seen.cruiser}`);
      assert.ok(c.seen.ours > 0.15 * (c.seen.ours + c.seen.you) && c.seen.you > 0, `at the base's ships ${c.seen.ours}, at you ${c.seen.you}`);
      for (const r of c.roles) roles.add(r);
    }
    assert.ok(roles.has(`destroyer${by}`), 'its destroyer came');
    assert.ok(roles.has('gunboat') && roles.has('frigate') && roles.has(by === 'compact' ? 'aegis' : 'tether') && !roles.has(by === 'compact' ? 'tether' : 'aegis'), [...roles].join());
    assert.ok(roles.size >= 8, [...roles].join());
  });
}

test('a raid has fewer raiders up, four at most', () => {
  const c = counted({ size: 'raid' }, 60);
  assert.ok(c.mean >= 2 && Math.max(...c.up.map(({ n }) => n)) <= RAIDERS_UP.raid.most, `${c.mean.toFixed(1)}`);
});

test('three raiders at most go for you, and two with few of the base\'s ships up: the others leave you to them', () => {
  for (const [ships, most] of [[2, ON_YOU.few], [MANY - 1, ON_YOU.few], [MANY, ON_YOU.many], [8, ON_YOU.many]]) {
    const { fight, go } = over({ base: { ...BASES.full, ships: BASES.full.ships.slice(0, ships) } });
    for (const w of [16, 4, 4]) {
      go(w, () => { for (const e of [...fight.fliers, ...fight.ships.ships]) e.dmg.hull = e.dmg.hullMax; });
      go(0.6);
      assert.ok(fight.fliers.length >= RAIDERS_UP.assault.least);
      assert.equal(fight.fliers.filter((e) => !e.raider.leavesYou).length, most, `${ships} ships`);
    }
  }
});

test('only the base\'s ships that are up count, those of the Beacon\'s among them: not one on its way up, flying home hurt or diving', () => {
  const { fight, go } = over({ quiet: true, base: { ...BASES.full, ships: BASES.full.ships.slice(0, MANY) } }), { ships } = fight;
  const hold = () => { for (const o of flown(fight)) if (o.at === 'up') o.w.dmg.hull = o.w.dmg.hullMax; };
  go(6);
  assert.deepEqual([ships.ships.length, ships.up()], [MANY, 0], 'on their way up');
  go(10, hold);
  assert.equal(ships.up(), MANY);
  const [a, b] = flown(fight);
  a.w.dmg.hull = 0.3 * a.w.dmg.hullMax;
  go(DT);
  assert.deepEqual([a.at, ships.ships.length, ships.up()], ['home', MANY, MANY - 1]);
  for (let t = 0; t < 40 && a.at === 'home'; t += DT) go(DT);
  assert.deepEqual([a.at, ships.up()], ['dives', MANY - 1]);
  b.w.alive = false;
  assert.equal(ships.up(), MANY - 2, 'nor one shot down this moment');
  ships.call(2);
  assert.equal(ships.up(), MANY);
});

test('with one of five of the base\'s ships flying home, two raiders go for you, not three', () => {
  const { fight, go } = over({ base: { ...BASES.full, ships: BASES.full.ships.slice(0, MANY) } }), on = () => fight.fliers.filter((e) => !e.raider.leavesYou).length;
  const hold = () => { for (const e of [...fight.fliers, ...fight.ships.ships]) if (!e.dock && !e.taxi) e.dmg.hull = e.dmg.hullMax; };
  go(20, hold);
  go(0.6);
  assert.equal(on(), ON_YOU.many);
  const { w } = flown(fight).find((o) => o.at === 'up');
  w.dmg.hull = 0.3 * w.dmg.hullMax;
  go(0.6);
  assert.ok(w.alive && fight.ships.ships.length === MANY && fight.fliers.length > ON_YOU.few, `${fight.ships.ships.length} listed, ${fight.fliers.length} raiders`);
  assert.equal(on(), ON_YOU.few);
});

test('with nothing to fly beside, raiders are sent for till four are up, and five from five of the base\'s ships up', () => {
  for (const [up, more] of [[0, 0], [MANY - 1, 0], [MANY, 1], [8, 1]]) {
    const sim = { player: { flight: { position: new Vector3() } }, difficulty: { damage: 1 } };
    const fly = (role, n, { from }) => Array.from({ length: n }, () => ({ role, alive: true, ai: {}, dmg: {}, flight: { position: from.clone() } }));
    const raiders = createRaiders({ sim, rng: createRng(1), mix: [['dart', 1]], size: 'assault', way: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0), out: OUT, fly, dropships: () => [], cruiser: () => null, ours: () => up });
    for (let t = 0; t < 30; t += DT) { raiders.step(DT); raiders.next(DT); }
    assert.equal(raiders.fliers.length, RAIDERS_UP.assault.least + more, `${up} up`);
  }
});

test('a raider that flew beside a dropship or the cruiser fights on its own once that is gone', () => {
  const { sim, fight, go } = over({ base: BASES.start });
  go(23);
  const mate = fight.fliers.find((e) => e.raider.beside?.landing);
  assert.ok(mate && mate.flight.position.distanceTo(mate.raider.beside.flight.position) < 200, 'it is beside its dropship');
  mate.raider.beside.alive = false;
  go(DT);
  assert.equal(mate.keeps, null);
  assert.ok(sim.enemies.includes(mate) && mate.alive);
});

test('two of the base\'s ships go with you, however far; the rest stand between their way in and the planet', () => {
  const { sim, fight, go } = over({ quiet: true }), { player } = sim, post = OUT.clone().multiplyScalar(900).addScaledVector(fight.way, -900);
  go(15);
  const from = player.flight.position.clone();
  let t = 0;
  go(30, () => { t += DT; player.flight.position.copy(from).lerp(post, Math.min(1, t / 25)); });
  const far = (w) => w.flight.position.distanceTo(player.flight.position), { ships } = fight.ships;
  assert.equal(ships.filter((w) => far(w) < 220).length, WITH_YOU.ships, ships.map((w) => Math.round(far(w))).join());
  assert.deepEqual(flown(fight).filter((o) => o.w.withYou).map((o) => o.n), [0, 1], 'the first two on duty');
  for (const w of ships.filter((o) => !o.withYou)) {
    assert.ok(w.flight.position.length() < GUARD, `${Math.round(w.flight.position.length())} from the way down`);
    assert.ok(w.flight.position.clone().dot(fight.way) > -120, 'on the side they come from');
  }
});

test('once no dropship and no cruiser is left or to come, those who guard go out after the last raiders, wherever they are', () => {
  const { sim, fight, go } = over({ size: 'raid' }), far = OUT.clone().multiplyScalar(300).addScaledVector(fight.way, 1600), last = () => fight.fliers.find((e) => e.alive);
  go(15);
  const boat = last(), hold = () => { boat.flight.position.copy(far); boat.flight.velocity.set(0, 0, 0); boat.dmg.hull = boat.dmg.hullMax; for (const e of sim.enemies) if (e !== boat && !e.friendly) e.alive = false; };
  const at = () => fight.ships.ships.filter((w) => !w.withYou && w.mind.foe === boat).length;
  go(5, hold);
  assert.equal(at(), 0, 'they guard while there is more to come');
  for (let t = 0; t < 100 && fight.flying === 0; t += 1) go(1, hold);
  assert.equal(fight.dropsLeft(), 0);
  go(15, hold); // (before the last of them turns away, see lastfliers.js)
  assert.ok(at() > 0 && fight.over === null, `${at()}`);
});

test('of those who guard one in three stays, and as the others fall the shares are made even again, both ways', () => {
  const { fight, go } = over({ quiet: true }), jobs = () => flown(fight).filter((o) => o.at === 'up' && !o.w.withYou).map((o) => o.w.firstFor);
  go(16);
  const count = (job) => jobs().filter((j) => j === job).length;
  assert.deepEqual([count('dropship'), count('cruiser')], [2, 4]);
  for (const o of flown(fight).filter(({ w }) => w.firstFor === 'cruiser')) { o.w.dmg.hull = 0; o.w.alive = false; }
  go(0.7);
  assert.deepEqual([count('dropship'), count('cruiser')], [1, 1]);
});

test('those who guard leave a raider far from the way down to you and to the two with you', () => {
  const { sim, fight, go } = over({ quiet: true }), away = OUT.clone().multiplyScalar(300).addScaledVector(fight.way, -1500);
  go(16);
  sim.player.flight.position.copy(away);
  const [boat] = sim.spawnGroup('gunboat', away.clone().addScaledVector(OUT, 200), 1, undefined, undefined, { side: 'hegemony' });
  const ats = () => fight.ships.ships.filter((w) => w.mind.foe === boat);
  for (const w of fight.ships.ships.filter((o) => o.withYou)) w.flight.position.copy(away).addScaledVector(OUT, 60);
  go(1);
  assert.ok(ats().length > 0 && ats().every((w) => w.withYou), `${ats().length}`);
});

test('one that went with you and falls, or goes home hurt, is followed by the next', () => {
  const { fight, go } = over({ quiet: true }), mine = () => flown(fight).filter((o) => o.at === 'up' && o.w.withYou);
  go(16);
  const [a, b] = mine();
  a.w.dmg.hull = 0; a.w.alive = false;
  go(1);
  assert.deepEqual(mine().map((o) => o.n).sort(), [b.n, 2].sort());
  b.w.dmg.hull = 0.3 * b.w.dmg.hullMax;
  go(1);
  assert.deepEqual(mine().map((o) => o.n).sort(), [2, 3]);
});

test('never more go with you than guard: none of one, one of two or three, two of four or more', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 8].map(withYouOf), [0, 0, 1, 1, 2, 2, 2]);
  for (const [n, mine] of [[1, 0], [2, 1], [3, 1], [4, 2], [5, 2]]) {
    const { fight, go } = over({ quiet: true, base: { ...BASES.full, ships: BASES.full.ships.slice(0, n) } });
    go(16);
    const up = flown(fight).filter((o) => o.at === 'up').map((o) => o.w);
    assert.equal(up.length, n);
    assert.equal(up.filter((w) => w.withYou).length, mine, `${n} up`);
    assert.ok(up.every((w) => Boolean(w.withYou) !== Boolean(w.guards)));
  }
});

test('as the count falls whoever is with you beyond it goes back on guard at once, and another comes only once enough have been up a while', () => {
  const { fight, go } = over({ quiet: true, base: { ...BASES.full, ships: BASES.full.ships.slice(0, 5) } });
  const up = () => flown(fight).filter((o) => o.at === 'up'), mine = () => up().filter((o) => o.w.withYou).map((o) => o.n), hurt = (o) => { o.w.dmg.hull = 0.3 * o.w.dmg.hullMax; };
  let turns = 0, was = '';
  const count = () => { const now = mine().join(); if (now !== was) turns++; was = now; };
  go(16, count);
  assert.deepEqual([mine(), turns], [[0, 1], 1]);
  const [, , c, d] = up();
  c.w.dmg.hull = 0; c.w.alive = false;
  go(1, count);
  assert.deepEqual(mine(), [0, 1], 'four are up');
  hurt(d);
  go(0.7, count);
  assert.deepEqual([up().length, mine(), turns], [3, [0], 2], 'three are up: one goes back, the first in line stays');
  assert.ok(up().filter((o) => o.n > 0).every((o) => o.w.guards && o.w.firstFor));
  go(REPAIR_TIME + 30, () => { count(); if (up().length < 4) assert.deepEqual(mine(), [0]); });
  assert.deepEqual([up().length, mine(), turns], [5, [0, 1], 3], 'the mended one is up again, and the one the Medical bay had: one came back to you, three turns in all');
});

test('nobody of the base\'s follows you in a fight on the ground', () => {
  const sim = baseSim({ base: BASES.full, sector: 8 });
  for (let t = 0; t < 40; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(sim.baseFight.ships.ships.length > 4 && sim.baseFight.ships.ships.every((w) => !w.withYou && !w.guards));
});

test('one of so many raiders pays its share of the points, and leaves its share of the chips and patches', () => {
  const { sim, fight, go } = over({ base: BASES.start });
  go(8);
  assert.ok(fight.fliers.length > 0 && fight.fliers.every((e) => e.raider.paysShare === RAIDER_PAY));
  const nose = new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion), of = (share) => {
    const { sim: s } = over({ quiet: true, base: BASES.start });
    let points = 0, drops = 0;
    for (let i = 0; i < 300; i++) { // (each off to a side of the last, whose wreck would stop the shot)
      const [e] = s.spawnGroup('frigate', s.player.flight.position.clone().addScaledVector(nose, 120).add(new Vector3(0, 40 * (i % 12) - 220, 0)), 1, undefined, 7, { side: 'hegemony' });
      Object.assign(e, { raider: share && { paysShare: share }, stun: 100 });
      e.flight.velocity.set(0, 0, 0);
      s.player.flight.velocity.set(0, 0, 0);
      for (let k = 0; k < 60 && e.alive; k++) {
        s.combo = 1; s.comboTimer = 0;
        if (k % 6 === 0) s.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(nose, -10), vel: nose.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
        s.step(DT, controls(s));
      }
      assert.ok(!e.alive);
      for (const ev of s.drainEvents()) { if (ev.type === 'kill') points += ev.points; if (ev.type === 'drop') drops++; }
      for (const p of s.pickups) p.alive = false;
    }
    return { points, drops };
  };
  const whole = of(undefined), part = of(RAIDER_PAY);
  assert.equal(part.points, whole.points * RAIDER_PAY);
  assert.ok(whole.drops > 40 && part.drops > 0 && part.drops < 0.3 * whole.drops, `${part.drops} of ${whole.drops}`);
});
