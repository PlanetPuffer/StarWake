// The attack on your base from first dropship to last: who comes, what it pays, how it is won and lost, and what it leaves broken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANDINGS } from '../src/gen/baseplan.js';
import { PerspectiveCamera, Vector3 } from 'three';
import { DEFENCES, fall, keysOf, thingAt } from '../src/sim/base.js';
import { DROPS_MOST, SIZES, attackPay, breaks, drawBroken, drops, guardOf, wavesOf } from '../src/sim/baseattack.js';
import { FLIERS_MOST, ON_TOWER, RAIDS, VEHICLES_MOST, leftAtTower, towerFire } from '../src/sim/basefight.js';
import { SPOTTED_FOR } from '../src/sim/spotted.js';
import { battlePay } from '../src/sim/bosspay.js';
import { createRng } from '../src/core/rng.js';
import { pickQuarry } from '../src/sim/ai.js';
import { createRun, endRun, extraGroup, mergeSummary, roleMix } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { bossBar, phaseLabel } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith, withMore } from './basefightkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
function fly(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) {
    sim.player.flight.position.set(0, 840, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    each();
  }
  return events;
}
const kill = (sim, ship, by = { owner: 'player' }) => sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, ...by });
/** Everything of the attack destroyed as it comes, by a shot fired as `by` (yours, or a gun's of your base). */
const slay = (sim, by) => () => {
  for (const k of sim.baseFight.landings) if (k.ship.alive) kill(sim, k.ship, by);
  for (const v of sim.baseFight.vehicles) kill(sim, v.ship, by);
};

test("the fliers are the navy's whole roster at every sector: every role of its mix is drawn, never a creature, an ace or a boss", () => {
  for (const by of ['compact', 'hegemony']) for (const sector of [5, 8, 12]) {
    const mix = roleMix(sector, null, 1, { [by]: 1 }), seen = new Set(), rng = createRng(3);
    for (let i = 0; i < 3000; i++) seen.add(extraGroup(rng, mix, []).role);
    assert.deepEqual([...seen].sort(), mix.filter(([, w]) => w > 0).map(([role]) => role).sort(), `${by} ${sector}`);
  }
});

test('never past eight fliers or twelve vehicles, all of them of the attacking navy, and every dropship of the table comes', () => {
  const seen = new Set();
  for (const [by, sector, seed, size = 'assault'] of [['hegemony', 5, 1], ['compact', 8, 2], ['hegemony', 12, 3], ['compact', 14, 4], ['hegemony', 12, 5, 'siege'], ['compact', 12, 6, 'raid']]) {
    const sim = baseSim({ by, side: by === 'compact' ? 'hegemony' : 'compact', sector, seed, size, base: BASE_STATES.full }), f = sim.baseFight;
    fly(sim, 720, { until: () => f.over, each: () => {
      f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; // (it goes on till they have all come)
      if (sim.time > 240) slay(sim)();
      if (Math.round(sim.time / DT) % 1500 === 0) for (const e of f.fliers) kill(sim, e); // room for more of them
      assert.ok(f.fliers.length <= FLIERS_MOST && f.vehicles.length <= VEHICLES_MOST);
      for (const e of f.fliers) { seen.add(e.role); assert.ok(e.side === by && !e.ace, `${e.role} of ${e.side}`); }
    } });
    assert.deepEqual([f.over, f.landings.length], ['won', drops(sector, size)]);
  }
  assert.ok(seen.size >= 8, [...seen].join());
});

/** The attack of `size` over `sector` to its end, every foe slain once it has stood `lives` s: when each dropship set out and where to, what the comms told and when, and when fliers came. */
function waved(size, sector, { base = BASE_STATES.full, lives = 40, seed = 3 } = {}) {
  const sim = baseSim({ size, sector, seed, base }), f = sim.baseFight, out = { sim, sent: [], told: [], fliers: [], most: 0, covers: [] }, met = new Set(), since = new Map();
  fly(sim, 900, { until: () => f.over, each: () => {
    f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax;
    for (const g of f.guns.guns) g.ship.dmg.hull = g.ship.dmg.hullMax; // (what stands in reach of a ground stays so)
    for (const k of f.landings.slice(out.sent.length)) out.sent.push({ t: sim.time, on: k.on.id });
    for (const e of [...f.fliers, ...f.landings.map((k) => k.ship), ...f.vehicles.map((v) => v.ship)]) if (e.alive) { if (!since.has(e)) since.set(e, sim.time); if (sim.time - since.get(e) > lives) kill(sim, e); }
    for (const e of f.fliers) if (!met.has(e)) { met.add(e); out.fliers.push(sim.time); }
    out.covers[f.wave] ??= new Map(LANDINGS.map(({ id }) => [id, coverOf(sim, id)])); // (as the wave's grounds are chosen: a Rocket carrier drives about)
    out.most = Math.max(out.most, f.landings.filter((k) => k.ship.alive).length);
  } }).filter((e) => e.type === 'waveNext').forEach((e) => out.told.push(e));
  return out;
}
/** How many of the guns of `sim`'s base stand within `far` of landing ground `id`. */
const coverOf = (sim, id, far = 380) => { const l = LANDINGS.find((o) => o.id === id); return sim.baseFight.guns.guns.filter(({ ship: { flight: { position: p } } }) => Math.hypot(p.x - l.x, p.z - l.z) < far).length; };
test('it comes in waves as its size says, the first at 20 s, the rest of a wave behind on the quietest grounds but where the next begins; the comms tell of the next as the breath begins, and no flier comes in it', () => {
  for (const [size, sector] of [['assault', 2], ['assault', 5], ['assault', 8], ['siege', 8], ['siege', 12]]) {
    const { sim, sent, told, fliers, most, covers } = waved(size, sector), waves = wavesOf(sector, size), { breath, next: soon } = SIZES[size], name = `${size} ${sector}`;
    assert.equal(sim.baseFight.over, 'won', name);
    assert.equal(sent.length, drops(sector, size));
    assert.ok(Math.abs(sent[0].t - 20) < 0.5, `${name}: the first at ${sent[0].t}`);
    assert.deepEqual(told.map((e) => e.n), waves.slice(1).map((_, w) => w + 2), name);
    assert.ok(most <= DROPS_MOST);
    let i = 0;
    waves.forEach((lots, w) => {
      const all = sent.slice(i, i + lots.length), first = i;
      i += lots.length;
      assert.equal(new Set(all.map((s) => s.on)).size, all.length, `${name}: two of a wave on one ground`);
      assert.ok(!LANDINGS.find((l) => l.id === all[0].on).far);
      for (const s of all.slice(1)) assert.ok(s.t - all[0].t >= soon - 0.1, `${name}: ${s.t - all[0].t} s after its first`);
      const next = sent[i]?.on, most = Math.max(...all.slice(1).map((s) => covers[w].get(s.on))), left = LANDINGS.filter((l) => l.id !== next && !all.some((s) => s.on === l.id));
      assert.ok(all.every((s) => s.on !== next), `${name}: wave ${w + 2} begins where wave ${w + 1} came`);
      if (next && sim.baseFight.broken.every((at) => !/^[iwos]\d/.test(at))) for (const l of left) assert.ok(covers[w].get(l.id) >= most, `${name}: ${l.id} was quieter`);
      if (w === 0) return;
      assert.notEqual(all[0].on, sent[first - wavesOf(sector, size)[w - 1].length].on, `${name}: wave ${w + 1} from the side of the last`);
      assert.deepEqual(told[w - 1].from, all.map((s) => s.on), 'told, by a Radar station at III, where');
      assert.ok(fliers.every((t) => t >= all[0].t || t < all[0].t - breath + 1), `${name}: fliers in the breath before wave ${w + 1}`);
    });
  }
});

test('a raid: tanks and flak tanks alone, on two near grounds, 10 s apart, and fliers all the while', () => {
  const { sim, sent, fliers, told } = waved('raid', 12), kinds = new Set(sim.baseFight.landings.flatMap((k) => k.squad.map((v) => v.kind)));
  assert.equal(sim.baseFight.over, 'won');
  assert.deepEqual([...kinds].sort(), ['flaktank', 'tank']);
  assert.ok(new Set(sent.map((s) => s.on)).size === 2 && sent.every((s) => !LANDINGS.find((l) => l.id === s.on).far));
  assert.ok(Math.abs(sent[2].t - sent[1].t - SIZES.raid.next) < 0.5);
  assert.equal(told.length, 1);
  assert.ok(fliers.some((t) => t > sent[1].t - SIZES.raid.breath - 0.1 && t < sent[1].t), 'in the breath too'); // (its raids at the base come as it begins)
});

test('the comms: which wave comes, and where to only where a Radar station at II told of it', () => {
  assert.equal(messageFor({ type: 'waveNext', n: 2, from: null }, {}).news.text, 'SECOND WAVE');
  assert.equal(messageFor({ type: 'waveNext', n: 5, from: ['north', 'north-east'] }, {}).news.text, 'FIFTH WAVE · NORTH AND NORTH-EAST');
  assert.equal(waved('assault', 5, { base: BASE_STATES.fight }).told[0].from, null);
});

test('won with the last of them gone: the sector clears, the gate opens, and what you destroyed pays the other half', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight, pay = 10 * battlePay(8);
  const events = fly(sim, 400, { until: () => sim.gate, each: slay(sim) }), [clear] = typed(events, 'sectorClear');
  assert.equal(f.over, 'won');
  assert.equal(clear.boss, Math.round(pay / 2));
  assert.equal(clear.held, f.broken.length);
  assert.ok(sim.cleared && sim.phase === 'gate');
  const force = sim.score - clear.boss - clear.bonus - typed(events, 'kill').reduce((n, e) => n + e.points, 0);
  assert.ok(Math.abs(force - pay / 2) <= 5 * drops(8), `${force} of ${pay / 2}`);
  assert.ok(events.every((e) => e.type !== 'towerDown'));
});

test('a raid pays 0.6 of an assault, a siege 1.8, as shared between the win and the force', () => {
  const paid = (size) => { const sim = baseSim({ sector: 8, size }), events = fly(sim, 900, { until: () => sim.gate, each: slay(sim) }), [clear] = typed(events, 'sectorClear'); return { win: clear.boss, force: sim.score - clear.boss - clear.bonus - typed(events, 'kill').reduce((n, e) => n + e.points, 0) }; };
  for (const [size, share] of [['raid', 0.6], ['siege', 1.8]]) {
    const { win, force } = paid(size), half = 5 * Math.round(battlePay(8) * share);
    assert.equal(attackPay(8, size), Math.round(battlePay(8) * share));
    assert.equal(win, half);
    assert.ok(Math.abs(force - half) <= 5 * drops(8, size), `${size}: ${force} of ${half}`);
  }
});

test("what the base's own guns destroy counts for the win and pays nothing", () => {
  const sim = baseSim({ sector: 5, base: BASE_STATES.full }), events = fly(sim, 420, { until: () => sim.baseFight.over, each: slay(sim, { owner: 'enemy', side: 'compact', source: sim.baseFight.guns.guns[0].ship.id }) });
  assert.equal(sim.baseFight.over, 'won');
  const earned = typed(events, 'kill').reduce((n, e) => n + e.points, 0);
  fly(sim, 0.1);
  assert.ok(sim.score - earned - typed(events, 'sectorClear').reduce((n, e) => n + e.boss + e.bonus, 0) < 10 * battlePay(5) * 0.6);
});

test('the tower down: it breaks up for three seconds in which nothing hurts you, then the run is over', () => {
  const sim = baseSim({ invincible: false }), f = sim.baseFight;
  fly(sim, 1);
  assert.equal(bossBar(sim).hull, 1);
  f.stands.tower.dmg.hull = 0.4 * f.stands.tower.dmg.hullMax;
  assert.deepEqual(typed(fly(sim, 0.2), 'towerWarn').map((e) => e.share), [0.5]);
  f.stands.tower.dmg.hull = 0;
  f.stands.tower.dmg.dead = true;
  f.stands.tower.alive = false;
  const events = fly(sim, 0.1);
  assert.equal(typed(events, 'towerDown').length, 1);
  const shots = () => sim.projectiles.spawn({ pos: sim.player.flight.position.clone().setY(850), vel: new Vector3(0, -600, 0), damage: 1e4, owner: 'enemy', side: 'hegemony', life: 1, radius: 1 });
  const rest = fly(sim, 4, { each: () => { if (f.down < 1) shots(); } }), at = rest.findIndex((e) => e.type === 'baseFell');
  assert.ok(sim.player.alive, 'nothing hurts you');
  assert.ok(at > 0 && typed(rest, 'baseFell').length === 1);
  assert.ok(typed(rest, 'baseBlast').length > 8);
  const { fell, base } = f.settle();
  assert.ok(fell && base.fell === 'hegemony' && keysOf(base).every((k) => thingAt(base, k).broken));
});

test('a dropship whose squad is gone comes in over the town and fires on the tower, wherever you are', () => {
  const sim = baseSim({ sector: 5, base: baseWith({}, { free: false }) }), f = sim.baseFight;
  fly(sim, 90, { until: () => f.vehicles.length > 0 && f.landings[0].phase === 'landed' });
  const [{ ship, squad }] = f.landings, off = () => Math.hypot(ship.flight.position.x, ship.flight.position.z);
  fly(sim, 5);
  assert.ok(!ship.presses && off() > 200, 'it fights over its squad while that lives');
  for (const v of squad) kill(sim, v.ship);
  const whole = f.stands.tower.dmg.hull;
  const alone = () => { for (const e of f.fliers) e.alive = false; };
  fly(sim, 25, { each: alone });
  assert.ok(off() < 260, `it is ${off()} from the tower`);
  assert.ok(ship.ai.quarry === f.stands.tower && f.stands.tower.dmg.hull < whole);
});

test('shot down with the tower under half it falls; at half or more it stands, and what is left of them breaks some more', () => {
  const sim = baseSim({ sector: 8, base: baseWith({ i1: 'mortar', i2: 'flak', w3: 'flak', o1: 'popup' }) }), f = sim.baseFight, before = keysOf(BASE_STATES.fight);
  fly(sim, 1);
  const left = f.settle();
  assert.ok(!left.fell && left.broken >= 1 && before.length > left.broken, `${left.broken}`);
  assert.deepEqual(f.settle(), left, 'the same however often it is asked');
  f.stands.tower.dmg.hull = 0.49 * f.stands.tower.dmg.hullMax;
  assert.ok(f.settle().fell);
});

test('the formula: the design\'s table, a strong base may lose nothing, never more than half, a gun gone with its section one of the count', () => {
  for (const [force, guard, broken] of [[6, 6, 2.4], [10, 29, 1.9], [14, 29, 3.4], [16, 29, 4.3], [10, 99, 0.6], [14, 99, 1.2], [16, 99, 1.6]]) assert.ok(Math.abs(breaks(force, guard) - broken) < 0.06, `${force} ${guard}: ${breaks(force, guard)}`);
  assert.equal(breaks(0, 0), 0);
  const base = baseWith({ w1: 'flak', w2: 'flak', w3: 'flak' }), all = keysOf(base).filter((k) => k !== 'tower').length;
  for (let s = 0; s < 200; s++) {
    const keys = drawBroken(base, 3, createRng(s));
    assert.equal(keys.length, 3);
    for (const n of [1, 2, 3]) if (keys.includes(`wall${n}`)) assert.ok(keys.includes(`w${n}`), keys.join());
    assert.ok(drawBroken(base, 99, createRng(s)).length <= Math.ceil(all / 2));
  }
  assert.ok(guardOf(BASE_STATES.full) > 1.9 * guardOf(BASE_STATES.fight));
  assert.ok(guardOf(fall(BASE_STATES.fight, 'compact')) === 0);
});

test('on the screen: what is left at the top, and the run-over words', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight;
  fly(sim, 1);
  assert.equal(phaseLabel(sim), `DEFEND CAIRN · ${drops(8)} DROPSHIPS`);
  f.stands.tower.dmg.hull = 1;
  const { summary } = endRun(createRun(1, [], undefined, 'compact'), sim, { ...startingProgress(1), side: 'compact' }), m = summaryModel(summary);
  assert.equal(m.hero.big, 'Cairn has fallen');
  assert.match(m.hero.under.flat().join(' '), /The Hegemony ransacked it .* half the usual price\. They will not be back for 6 sectors\./);
  assert.equal(m.base.fell, true);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(summary))).base, summary.base);
});

test('a hit on the tower is worth little while you fight whoever fired it, more from one you have not hit, and the most from one at the tower you have left alone', () => {
  const { fought, unfought, after, alone } = ON_TOWER, at = (ship) => towerFire(ship, 100);
  assert.deepEqual([at(undefined), at({}), at({ spottedAt: 101 - after }), at({ atTower: 99 - after }), at({ atTower: 101 - after }), at({ atTower: 10, spottedAt: 101 - after }), at({ atTower: 10, spottedAt: 20 })], [unfought, unfought, fought, alone, fought, fought, alone]);
  const sim = baseSim({ quiet: true }), { tower } = sim.baseFight.stands, [tank] = sim.baseFight.driven.setDown('east', LANDINGS[0]), lost = (since) => {
    const had = tower.dmg.hull, from = tower.flight.position.clone().add(new Vector3(200, 100, 0));
    tank.ship.atTower = sim.time - since;
    sim.projectiles.spawn({ pos: from, vel: new Vector3(-600, 0, 0), damage: 10, owner: 'enemy', source: tank.ship.id, side: 'hegemony', life: 1, radius: 1 });
    fly(sim, 0.5);
    return had - tower.dmg.hull;
  };
  tank.ship.stun = Infinity;
  const soft = lost(1), hard = lost(after + 1);
  assert.ok(soft > 0 && Math.abs(hard / soft - alone / fought) < 1e-6, `${soft}, ${hard}`);
});

test('a raid drops its shells on your base and no more than its load, a shell on what it is after, till it is hit', () => {
  const sim = baseSim({ sector: 8, base: BASE_STATES.fight }), f = sim.baseFight, raiders = new Set(), after = new Set();
  let events = fly(sim, 60, { until: () => raiders.size > 0, each: () => { for (const e of f.fliers) if (e.raid) raiders.add(e); } });
  const [first] = raiders;
  fly(sim, DT);
  assert.ok(RAIDS.roles.includes(first.role) && first.raids.alive);
  events = fly(sim, 45, { each: () => {
    for (const e of f.fliers) if (e.raid) { raiders.add(e); if (e.ai.quarry === e.raids && e.raids) after.add(e.raids); }
    for (const v of f.vehicles) v.ship.alive = false;
  } });
  const shells = typed(events, 'flakMark').filter((e) => [...raiders].some((r) => r.id === e.id));
  assert.ok(shells.length > 3 && after.size > 1, `${shells.length} shells at ${after.size} things`);
  for (const m of shells) assert.ok(m.pos.length() < 420, 'on the base');
  const each = (r) => shells.filter((m) => m.id === r.id).length;
  for (const r of raiders) assert.ok(each(r) <= RAIDS.load(8) / RAIDS.groups(8), `${each(r)} from one`);
});

test('a raider you hit turns on you, and then goes on', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight, going = () => f.fliers.find((e) => e.alive && e.raids && e.ai.quarry === e.raids);
  fly(sim, 60, { until: going });
  const e = going(), at = e.raids;
  sim.player.flight.position.copy(e.flight.position).add(new Vector3(0, 60, 0));
  e.spottedAt = sim.time;
  assert.equal(pickQuarry(e, sim), sim.player);
  e.spottedAt = sim.time - 5;
  assert.equal(pickQuarry(e, sim), at);
});

test('the comms say once that your guns fire at what you hit, as the first of them turns to it', () => {
  const sim = baseSim({ sector: 8, base: BASE_STATES.full }), f = sim.baseFight;
  const before = fly(sim, 30, { until: () => f.guns.guns.some((g) => g.ship.ai.quarry === f.landings[0]?.ship) });
  assert.equal(typed(before, 'gunsLay').length, 0);
  const { ship } = f.landings[0], after = fly(sim, 6, { each: () => { ship.spottedAt = sim.time; } });
  assert.equal(typed(after, 'gunsLay').length, 1);
  assert.equal(messageFor(after.find((e) => e.type === 'gunsLay'), sim).news.text, 'YOUR GUNS FIRE AT WHAT YOU HIT');
});

test('a tank left alone at the tower is told of, and stands out on the radar, well before its hits count three times', () => {
  const sim = baseSim({ quiet: true }), [tank] = sim.baseFight.driven.setDown('east', LANDINGS[0]), { ship } = tank, blips = createBlips();
  const pulsing = () => blips.slice(0, radarBlips(sim, { position: new Vector3(0, 500, 0), quaternion: sim.player.flight.quaternion }, [], blips)).filter((b) => b.warned).length;
  ship.stun = Infinity;
  ship.dmg.hull = ship.dmg.hullMax = 1e9;
  ship.atTower = sim.time;
  assert.equal(typed(fly(sim, 9), 'towerLeft').length, 0);
  assert.equal(pulsing(), 0);
  const [said] = typed(fly(sim, 2), 'towerLeft');
  assert.ok(leftAtTower(ship, sim.time) && towerFire(ship, sim.time + 12) === ON_TOWER.fought, 'there is time to come back');
  assert.equal(messageFor(said, sim).news.text, 'TANK AT THE TOWER · DRIVE IT OFF');
  assert.equal(pulsing(), 1);
  assert.equal(typed(fly(sim, 5), 'towerLeft').length, 0, 'said once');
  ship.spottedAt = sim.time;
  fly(sim, 1);
  assert.equal(pulsing(), 0);
  assert.equal(typed(fly(sim, 12), 'towerLeft').length, 1, 'and again when it is left again');
});

test('the HUD rings what your guns lay on, in your side\'s colour, for as long as they do', async () => {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  Object.assign(globalThis.window, { innerWidth: 1280, innerHeight: 720 });
  const { createHud } = await import('../src/ui/hud.js'), { SIDE_MARKS } = await import('../src/ui/sidemarks.js');
  const sim = baseSim({ quiet: true }), [tank] = sim.baseFight.driven.setDown('east', LANDINGS[0]), root = document.createElement('div'), hud = createHud(root), camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  camera.position.copy(tank.ship.flight.position).add(new Vector3(0, 80, 200));
  camera.lookAt(tank.ship.flight.position);
  camera.updateMatrixWorld(true);
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const rings = () => {
    hud.update(sim, view, camera, 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [] });
    return root.querySelectorAll('.scan-mark').filter((e) => e.style.display !== 'none').map((e) => [e.classList.contains('spotted'), e.style.color]);
  };
  assert.deepEqual(rings(), []);
  tank.ship.spottedAt = sim.time;
  assert.deepEqual(rings(), [[true, SIDE_MARKS.ally.css]]);
  tank.ship.spottedAt = sim.time - SPOTTED_FOR - 0.1;
  assert.deepEqual(rings(), []);
});

test('a shot on the tower is worth the same whether whoever fired it still lives or you have shot it down', () => {
  const sim = baseSim({ quiet: true }), { tower } = sim.baseFight.stands, [tank] = sim.baseFight.driven.setDown('east', LANDINGS[0]);
  const lost = () => {
    const had = tower.dmg.hull;
    sim.projectiles.spawn({ pos: tower.flight.position.clone().add(new Vector3(200, 100, 0)), vel: new Vector3(-600, 0, 0), damage: 10, owner: 'enemy', source: tank.ship.id, side: 'hegemony', life: 1, radius: 1 });
    fly(sim, 0.5);
    return had - tower.dmg.hull;
  };
  tank.ship.stun = Infinity;
  tank.ship.dmg.hull = tank.ship.dmg.hullMax = 1e4;
  sim.projectiles.spawn({ pos: tank.ship.flight.position.clone().setY(tank.ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1, life: 1, radius: 1, owner: 'player' });
  fly(sim, 0.1);
  const alive = lost();
  kill(sim, tank.ship);
  fly(sim, 0.2);
  assert.ok(!tank.ship.alive && alive > 0);
  assert.ok(Math.abs(lost() - alive) < 1e-6);
});

test('once it is won nothing of your base breaks any more, and no raider goes for it', () => {
  const sim = baseSim({ sector: 8 }), f = sim.baseFight, wall = sim.standing.find((s) => s.stand.at === 'wall3'), gun = f.guns.guns[0].ship;
  fly(sim, 400, { until: () => f.over, each: slay(sim) });
  assert.equal(f.over, 'won');
  const broken = [...f.broken];
  for (const e of [wall, f.stands.tower, gun]) {
    e.dmg.hull = 1;
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'enemy', side: 'hegemony', life: 1, radius: 1, source: -1 });
    wall.struck({ owner: 'enemy', side: 'hegemony', damage: 1e5, damageKind: null, source: -1 });
  }
  fly(sim, 1);
  assert.ok(wall.alive && f.stands.tower.alive && gun.alive);
  assert.deepEqual(f.broken, broken);
  assert.ok(f.fliers.every((e) => !e.raids));
});

test('a frigate sent at your base comes near enough to drop its shells, as the others do, and drops them all', () => {
  let came = 0;
  for (let seed = 1; came < 2 && seed < 40; seed++) {
    const sim = baseSim({ sector: 8, seed, base: BASE_STATES.fight }), f = sim.baseFight, frigates = new Set();
    fly(sim, 6, { each: () => { for (const e of f.fliers) if (e.raid && e.role === 'frigate') { frigates.add(e); e.dmg.hull = e.dmg.hullMax = 1e6; } } });
    if (!frigates.size) continue;
    came++;
    fly(sim, 110, { until: () => [...frigates].every((e) => !e.raid), each: () => { f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; } });
    for (const e of frigates) assert.equal(e.raid, null, `seed ${seed}: ${e.raid?.left} shells still aboard after 110 s`);
  }
  assert.equal(came, 2);
});

test('the raiders of one group drop its load between them, and no shell more', () => {
  for (const sector of [8, 12]) {
    const sim = baseSim({ sector, base: BASE_STATES.fight }), f = sim.baseFight, raiders = new Map(), dropped = new Map();
    const events = fly(sim, 220, { each: () => {
      for (const e of f.fliers) if (e.raid) raiders.set(e, e.raid.job);
      for (const e of [...f.fliers, ...f.vehicles.map((v) => v.ship), f.stands.tower]) e.dmg.hull = e.dmg.hullMax;
      for (const e of raiders.keys()) if (e.alive) { // (one hit of a base's gun takes more than a raider's whole hull)
        if (e.raid) e.dmg.hull = 1e5; // none is shot down with shells left…
        else kill(sim, e);            // …and with its last dropped it makes room for the next
      }
    } });
    for (const [e, job] of raiders) dropped.set(job, (dropped.get(job) ?? 0) + typed(events, 'flakMark').filter((m) => m.id === e.id).length);
    const most = RAIDS.load(sector) / RAIDS.groups(sector), left = (job) => [...raiders].reduce((n, [e, of]) => n + (of === job && e.raid ? Math.max(0, e.raid.left) : 0), 0);
    for (const [job, n] of dropped) assert.equal(n + left(job), most, `sector ${sector}, group ${job}: ${n} dropped, ${left(job)} left`);
    const spent = [...dropped.values()].filter((n) => n === most).length;
    assert.ok(spent >= 3, `sector ${sector}: ${spent} groups dropped all their ${most}`);
  }
});

test('a defence added for a measure stands where the shop would let it: on the wall only over a section', () => {
  for (const id of Object.keys(DEFENCES)) {
    const more = withMore(BASES.walled, id, 3), added = Object.keys(more.spots).filter((at) => !BASES.walled.spots[at]);
    assert.equal(added.length, 3);
    assert.equal(baseSim({ base: more, quiet: true }).baseFight.guns.guns.length, 5, `${id}: all of them stand`);
  }
  assert.throws(() => withMore(BASES.start, 'generator', 9), /no room/);
  assert.deepEqual(Object.keys(withMore(BASES.start, 'fieldgun', 3).spots).filter((at) => at.startsWith('w')), []);
});

test('raiders go for the trade port as for a building; its top level broken, never again, in no wave, and no vehicle ever does', () => {
  const base = { ...BASE_STATES.fight, lots: {}, port: { level: 3 } }, going = new Set(), after = [];
  let hit = 0;
  for (let seed = 1; seed <= 3 && !hit; seed++) {
    const sim = baseSim({ sector: 8, seed, base }), f = sim.baseFight, port = () => sim.standing.find((s) => s.stand.at === 'port');
    assert.ok(port(), 'it stands');
    fly(sim, 260, { until: () => f.fliers.some((e) => e.raids && e.raids === port()), each: () => { f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; for (const v of f.vehicles) if (v.ship.ai.quarry?.stand?.at === 'port') going.add(v.ship.role); } });
    if (!f.fliers.some((e) => e.raids && e.raids === port())) continue;
    hit = seed;
    const e = port();
    e.dmg.hull = 1;
    e.dmg.shield = 0;
    e.struck({ owner: 'enemy', side: 'hegemony', damage: 1e5, damageKind: null, source: -1 });
    const events = fly(sim, 200, { each: () => { f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; for (const r of f.fliers) if (r.alive && r.raids?.stand?.at === 'port' && r.raids !== e) after.push(r.role); } });
    assert.deepEqual(typed(events, 'baseBroken').filter((b) => b.at === 'port').map(({ thing, level }) => [thing, level]), [['port', 3]], 'once');
    assert.equal(port(), undefined, 'nothing left to go for');
    const left = f.stands.solid.filter((s) => s.stand.at === 'port');
    assert.deepEqual(left.map((s) => s.stand.hull), [0], 'what is left of it is still solid');
    assert.ok(f.fliers.every((r) => r.raids !== e || !r.alive));
    assert.match(messageFor({ type: 'baseBroken', at: 'port', thing: 'port', level: 3, all: [] }, sim)?.news?.text ?? '', /^PORT HIT · PAYS 25 TILL FIXED$/);
  }
  assert.ok(hit, 'no raider went for it');
  assert.deepEqual([...going, ...after], []);
});

test('one raid in four goes for the trade port itself, all of its group, past nearer buildings; the others as without it, and none for one with nothing left to lose', () => {
  assert.equal(RAIDS.port, 0.25);
  const lots = { l1: { id: 'homes', level: 2 }, l5: { id: 'workshop', level: 1 } }, share = { sent: 0, port: 0 };
  /** What each raid of the first wave goes for, by group, and all who flew, in order. */
  const wave = (seed, port) => {
    const sim = baseSim({ sector: 8, seed, base: { ...BASE_STATES.fight, lots, port } }), f = sim.baseFight, groups = new Map(), roles = new Map();
    fly(sim, 6, { each: () => { for (const e of f.fliers) { roles.set(e, e.role); if (e.raids) groups.set(e.raid.job, (groups.get(e.raid.job) ?? new Set()).add(e.raids.stand?.at ?? 'gun')); } } });
    return { groups, came: [...roles.values()] };
  };
  for (let seed = 1; seed <= 14; seed++) {
    const { groups, came } = wave(seed, { level: 3 }), bare = wave(seed, null);
    assert.deepEqual(came, bare.came, `seed ${seed}: the port brings no flier`);
    for (const [job, at] of groups) {
      share.sent++;
      if (at.has('port')) { share.port++; assert.deepEqual([...at], ['port'], `seed ${seed}: the whole group`); } else assert.deepEqual(at, bare.groups.get(job), `seed ${seed}: as without it`);
    }
    if (seed <= 3) assert.deepEqual([...wave(seed, { level: 3, broken: true }).groups], [...bare.groups], `seed ${seed}: broken already`);
  }
  assert.ok(share.sent >= 20 && share.port >= share.sent * 0.1 && share.port <= share.sent * 0.45, `${share.port} of ${share.sent}`);
});
